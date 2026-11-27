import { Seat } from './cards';
import { TEAM_SEATS, scoreTeamHand } from './rules';

/**
 * Scorekeeping for a game played with real cards. Nothing here simulates
 * anything - it only records what happened at the table and adds it up.
 *
 * It deliberately runs on the same `scoreTeamHand` as the playable games, so a
 * hand scored on the sofa with a physical deck comes out identical to the same
 * hand scored inside the app, bag penalty and busted-nil rule included.
 */

/** Seats are kept in the engine's layout: team 0 is 0 and 2, team 1 is 1 and 3. */
export const TEAM_SEAT_SLOTS: [Seat, Seat][] = [
  [0, 2],
  [1, 3],
];

/** The usual four. Guests simply type over a name. */
export const DEFAULT_TEAMS: [[string, string], [string, string]] = [
  ['Mom', 'Dad'],
  ['Maike', 'Wyatt'],
];

export const NIL = 0;

export interface ScorepadHand {
  /** By seat. 0 means nil. */
  bids: number[];
  /** By seat. Must total 13. */
  tricks: number[];
  /**
   * By seat: the nil was called blind, before the player looked at their hand.
   * Only meaningful where the bid is nil. Absent on hands saved before blind
   * nil existed, which is the same as nobody having called one.
   */
  blind?: boolean[];
}

/** A nil called blind is worth double, either way it goes. */
export const BLIND_NIL_BONUS = 100;

export function isBlindNil(hand: ScorepadHand, seat: Seat): boolean {
  return hand.bids[seat] === NIL && Boolean(hand.blind?.[seat]);
}

/**
 * How a bag is paid for. Both are really played.
 *
 * `point` is the textbook rule: each bag is +1 on the score, and the tenth
 * costs 100. It has the side effect that a round hand comes out as -59 or 72,
 * where the bag is swallowed by the last digit and a score reads as though it
 * were carrying nine of them.
 *
 * `tally` keeps the hand score round and the bags in their own column, where
 * they can be seen accumulating. The hundred still lands on the tenth.
 */
export type BagRule = 'point' | 'tally';

export interface ScorepadGame {
  id: string;
  createdAt: number;
  updatedAt: number;
  /** [[team0 player a, team0 player b], [team1 ...]] */
  teams: [[string, string], [string, string]];
  targetScore: number;
  /** Absent on games saved before the rule was an option. */
  bagRule?: BagRule;
  hands: ScorepadHand[];
}

export const DEFAULT_BAG_RULE: BagRule = 'tally';

export function bagRuleOf(game: ScorepadGame): BagRule {
  return game.bagRule ?? DEFAULT_BAG_RULE;
}

export function emptyHand(): ScorepadHand {
  return { bids: [1, 1, 1, 1], tricks: [0, 0, 0, 0], blind: [false, false, false, false] };
}

export function newGame(
  teams: [[string, string], [string, string]],
  targetScore: number,
  bagRule: BagRule = DEFAULT_BAG_RULE
): ScorepadGame {
  const now = Date.now();
  return {
    id: `g${now.toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`,
    createdAt: now,
    updatedAt: now,
    teams,
    targetScore,
    bagRule,
    hands: [],
  };
}

/** Which player sits in which seat, so bids and tricks line up with the engine. */
export function seatName(game: ScorepadGame, seat: Seat): string {
  for (let team = 0; team < 2; team++) {
    const slots = TEAM_SEAT_SLOTS[team];
    const i = slots.indexOf(seat);
    if (i >= 0) return game.teams[team][i];
  }
  return `Seat ${seat}`;
}

export function teamLabel(game: ScorepadGame, team: 0 | 1): string {
  return `${game.teams[team][0]} & ${game.teams[team][1]}`;
}

export function seatsInPlayOrder(): Seat[] {
  return [0, 1, 2, 3];
}

// ------------------------------------------------------------- the maths --

export interface TeamHandLine {
  /** Combined contract. A nil contributes nothing to it. */
  bid: number;
  /** Combined tricks actually taken. */
  took: number;
  /** Points from the contract alone: +10 a trick, or -10 a trick when set. */
  contractPoints: number;
  /** Points from nils: +100 each made, -100 each busted. */
  nilPoints: number;
  /** Bags won this hand, always counted toward the ten. */
  bagsEarned: number;
  /** What those bags added to the score: +1 each, or nothing under `tally`. */
  bagPoints: number;
  /** -100 for each time the tenth bag came round. */
  penaltyPoints: number;
  /** Everything above, added up. */
  handScore: number;
  made: boolean;
  nils: { name: string; made: boolean; blind: boolean }[];
  runningScore: number;
  /** Bags on the books after this hand, having rolled over at ten. */
  runningBags: number;
}

export interface HandLine {
  /** 1-based, as it reads on a paper sheet. */
  number: number;
  teams: [TeamHandLine, TeamHandLine];
}

export interface Scoreboard {
  lines: HandLine[];
  totals: [number, number];
  bags: [number, number];
  /** Null until somebody passes the target with no tie. */
  winner: 0 | 1 | null;
}

/**
 * One team's line for one hand. Separated out so the entry form can preview a
 * hand with exactly the arithmetic the sheet will use.
 */
export function scoreTeamLine(
  game: ScorepadGame,
  hand: ScorepadHand,
  team: 0 | 1,
  bagsBefore: number
): Omit<TeamHandLine, 'runningScore' | 'runningBags'> & { bagsAfter: number } {
  const s = scoreTeamHand(TEAM_SEATS[team], hand.bids, hand.tricks, bagsBefore);

  const baseNilPoints = s.nilResults.reduce((n, r) => n + (r.made ? 100 : -100), 0);
  const penaltyPoints = -100 * s.bagPenalties;
  // Whatever is left once nils, bags and penalties are accounted for is the
  // contract itself - shown on its own so a set is obvious at a glance.
  const contractPoints = s.score - baseNilPoints - s.bagsEarned - penaltyPoints;

  /*
   * The shared engine scores every nil at 100 because the games it drives do
   * not offer a blind one. Doubling it here keeps that engine untouched, and a
   * busted blind nil still feeds its tricks to the partner's contract exactly
   * as an ordinary one does.
   */
  const blindExtra = s.nilResults.reduce(
    (n, r) =>
      isBlindNil(hand, r.seat) ? n + (r.made ? BLIND_NIL_BONUS : -BLIND_NIL_BONUS) : n,
    0
  );
  const nilPoints = baseNilPoints + blindExtra;

  // Under the tally rule the bag earns no point, so the hand stays a round
  // number and the bag shows up only in its own column.
  const bagPoints = bagRuleOf(game) === 'point' ? s.bagsEarned : 0;
  const handScore = contractPoints + nilPoints + bagPoints + penaltyPoints;

  return {
    bid: s.contract,
    took: s.tricks,
    contractPoints,
    nilPoints,
    bagsEarned: s.bagsEarned,
    bagPoints,
    penaltyPoints,
    handScore,
    made: s.madeContract,
    nils: s.nilResults.map((r) => ({
      name: seatName(game, r.seat),
      made: r.made,
      blind: isBlindNil(hand, r.seat),
    })),
    bagsAfter: s.bagsAfter,
  };
}

/**
 * Recomputed from the hands every time rather than accumulated, so correcting
 * a hand entered three rounds ago fixes the running totals and the bag
 * rollovers behind it instead of leaving them wrong.
 */
export function computeScoreboard(game: ScorepadGame): Scoreboard {
  const totals: [number, number] = [0, 0];
  const bags: [number, number] = [0, 0];
  const lines: HandLine[] = [];

  for (let h = 0; h < game.hands.length; h++) {
    const hand = game.hands[h];
    const teamLines: TeamHandLine[] = [];

    for (const team of [0, 1] as const) {
      const { bagsAfter, ...line } = scoreTeamLine(game, hand, team, bags[team]);
      totals[team] += line.handScore;
      bags[team] = bagsAfter;
      teamLines.push({ ...line, runningScore: totals[team], runningBags: bags[team] });
    }

    lines.push({ number: h + 1, teams: [teamLines[0], teamLines[1]] });
  }

  let winner: 0 | 1 | null = null;
  const [a, b] = totals;
  if ((a >= game.targetScore || b >= game.targetScore) && a !== b) {
    winner = a > b ? 0 : 1;
  }

  return { lines, totals, bags, winner };
}

/** What stops a hand being saved. Empty means it is good to record. */
export function handProblems(hand: ScorepadHand): string[] {
  const problems: string[] = [];
  const total = hand.tricks.reduce((n, t) => n + t, 0);
  if (total !== 13) {
    problems.push(
      total < 13
        ? `Only ${total} of the 13 tricks are accounted for.`
        : `That is ${total} tricks; a hand only has 13.`
    );
  }
  for (let s = 0; s < 4; s++) {
    if (hand.bids[s] === NIL && hand.tricks[s] > 0) {
      // Allowed - a busted nil is a real result - so this is not a problem,
      // just worth no warning either. Left here as a reminder of the rule.
      continue;
    }
  }
  return problems;
}

// ------------------------------------------------------------ persistence --

const STORAGE_KEY = 'spades-scorepad-v1';

function readAll(): ScorepadGame[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((g) => g && Array.isArray(g.hands) && Array.isArray(g.teams));
  } catch {
    return [];
  }
}

/** Most recently touched first, so "carry on" means the obvious thing. */
export function loadGames(): ScorepadGame[] {
  return readAll().sort((a, b) => b.updatedAt - a.updatedAt);
}

export function saveGame(game: ScorepadGame): void {
  try {
    const all = readAll().filter((g) => g.id !== game.id);
    all.push({ ...game, updatedAt: Date.now() });
    // A family will not miss a game from twenty sittings ago.
    const trimmed = all.sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 20);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // Storage unavailable: the game still works, it just will not come back.
  }
}

export function deleteGame(id: string): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(readAll().filter((g) => g.id !== id)));
  } catch {
    // nothing to do
  }
}

export function describeGame(game: ScorepadGame): string {
  const { totals } = computeScoreboard(game);
  return `${teamLabel(game, 0)} ${totals[0]} · ${teamLabel(game, 1)} ${totals[1]}`;
}
