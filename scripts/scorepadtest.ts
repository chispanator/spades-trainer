/**
 * The scorepad's arithmetic, checked against hands worked out by hand.
 *   npx tsx scripts/scorepadtest.ts
 *
 * Seats are 0 and 2 for team one, 1 and 3 for team two, so a bids/tricks array
 * reads [Mom, Maike, Dad, Wyatt] with the default roster.
 */
import {
  BagRule,
  DEFAULT_TEAMS,
  ScorepadGame,
  computeScoreboard,
  handProblems,
  newGame,
} from '../lib/spades/scorepad';

let failures = 0;
function check(ok: boolean, label: string, detail = '') {
  if (!ok) failures++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? '  — ' + detail : ''}`);
}

function gameWith(
  hands: { bids: number[]; tricks: number[]; blind?: boolean[] }[],
  bagRule: BagRule = 'point'
): ScorepadGame {
  const g = newGame(DEFAULT_TEAMS, 500, bagRule);
  g.hands = hands;
  return g;
}

/** One hand, team 0's line. */
function line0(bids: number[], tricks: number[]) {
  return computeScoreboard(gameWith([{ bids, tricks }])).lines[0].teams[0];
}

console.log('--- the ordinary cases ---');
{
  // Mom 4 + Dad 3 = 7, and they take exactly 7.
  const l = line0([4, 3, 3, 3], [4, 3, 3, 3]);
  check(l.handScore === 70 && l.bagsEarned === 0, 'made 7 on the nose = 70', String(l.handScore));
  check(l.contractPoints === 70, 'all of it is contract points');
}
{
  // Same bid, two extra tricks.
  const l = line0([4, 3, 3, 3], [5, 2, 4, 2]);
  check(l.handScore === 72 && l.bagsEarned === 2, 'made 7 with 2 bags = 72', String(l.handScore));
  check(l.contractPoints === 70, 'contract still shows as 70, bags shown apart');
}
{
  // Set: bid 7, took 5.
  const l = line0([4, 3, 3, 3], [3, 4, 2, 4]);
  check(l.handScore === -70 && !l.made, 'set on 7 = -70', String(l.handScore));
  check(l.bagsEarned === 0, 'a set earns no bags');
}

console.log('\n--- nil, which is the point of tracking bids per player ---');
{
  // Mom nil and makes it; Dad bids 4 and takes 5.
  const l = line0([0, 3, 4, 3], [0, 3, 5, 5]);
  check(l.nilPoints === 100, 'made nil is +100', String(l.nilPoints));
  check(l.contractPoints === 40, "partner's 4 still scores 40");
  check(l.bagsEarned === 1, 'the extra trick is a bag');
  check(l.handScore === 141, 'made nil plus 4 with a bag = 141', String(l.handScore));
  check(l.nils.length === 1 && l.nils[0].name === 'Mom' && l.nils[0].made, 'named the nil bidder');
}
{
  // Mom goes nil and takes 2; Dad bids 4 and takes 4.
  const l = line0([0, 3, 4, 3], [2, 3, 4, 4]);
  check(l.nilPoints === -100, 'busted nil is -100');
  check(l.took === 6, "a busted nil's tricks count toward the contract", String(l.took));
  check(l.handScore === -58, 'busted nil, partner makes 4, 2 bags = -58', String(l.handScore));
  check(l.nils[0].made === false, 'recorded as busted');
}
{
  // Both partners nil, both make it.
  const l = line0([0, 5, 0, 4], [0, 5, 0, 8]);
  check(l.handScore === 200, 'two made nils = 200', String(l.handScore));
  check(l.nils.length === 2, 'both nils listed');
}

console.log('\n--- bags, and the bill at ten ---');
{
  // Four hands of 3 bags each: the tenth bag lands in the fourth hand.
  const hand = { bids: [2, 3, 2, 3], tricks: [4, 2, 4, 3] }; // team0 bid 4, took 8 => 4 bags
  const board = computeScoreboard(gameWith([hand, hand, hand]));
  const l = board.lines.map((x) => x.teams[0]);
  check(l[0].runningBags === 4 && l[1].runningBags === 8, 'bags accumulate', `${l[0].runningBags}, ${l[1].runningBags}`);
  check(l[2].penaltyPoints === -100, 'the tenth bag costs 100', String(l[2].penaltyPoints));
  check(l[2].runningBags === 2, 'and the counter rolls over, not resets', String(l[2].runningBags));
  check(board.bags[0] === 2, 'scoreboard carries the rolled-over bags');
}

console.log('\n--- the decomposition the scoresheet shows ---');
{
  const cases: [number[], number[]][] = [
    [[4, 3, 3, 3], [4, 3, 3, 3]],
    [[0, 3, 4, 3], [2, 3, 4, 4]],
    [[2, 3, 2, 3], [4, 2, 4, 3]],
    [[0, 5, 0, 4], [0, 5, 0, 8]],
  ];
  let ok = true;
  for (const [bids, tricks] of cases) {
    for (const team of [0, 1] as const) {
      const l = computeScoreboard(gameWith([{ bids, tricks }])).lines[0].teams[team];
      const sum = l.contractPoints + l.nilPoints + l.bagsEarned + l.penaltyPoints;
      if (sum !== l.handScore) {
        ok = false;
        console.log(`   mismatch: ${sum} vs ${l.handScore} for ${bids} / ${tricks}`);
      }
    }
  }
  check(ok, 'contract + nil + bags + penalty always equals the hand score');
}

console.log('\n--- correcting a hand entered earlier ---');
{
  const g = gameWith([
    { bids: [4, 3, 3, 3], tricks: [4, 3, 3, 3] },
    { bids: [4, 3, 3, 3], tricks: [4, 3, 3, 3] },
  ]);
  const before = computeScoreboard(g).totals[0];
  // The first hand was really a set.
  g.hands[0] = { bids: [4, 3, 3, 3], tricks: [2, 4, 2, 5] };
  const after = computeScoreboard(g).totals[0];
  check(before === 140, 'two made hands = 140', String(before));
  check(after === 0, 'fixing the first hand to a set repairs the running total', String(after));
}

console.log('\n--- what the entry form refuses ---');
{
  check(handProblems({ bids: [1, 1, 1, 1], tricks: [3, 3, 3, 4] }).length === 0, '13 tricks is fine');
  check(handProblems({ bids: [1, 1, 1, 1], tricks: [3, 3, 3, 3] }).length === 1, '12 tricks is flagged');
  check(handProblems({ bids: [1, 1, 1, 1], tricks: [4, 4, 4, 4] }).length === 1, '16 tricks is flagged');
}

console.log('\n--- winning ---');
{
  const made = { bids: [7, 3, 6, 3], tricks: [7, 3, 6, 3] }; // team0 +130 a hand
  const g = gameWith([made, made, made, made]);
  const board = computeScoreboard(g);
  check(board.totals[0] === 520, 'team one reaches 520', String(board.totals[0]));
  check(board.winner === 0, 'and is declared the winner');
  check(computeScoreboard(gameWith([made])).winner === null, 'nobody wins before the target');
}

console.log('\n--- bags counted only, which keeps hands round ---');
{
  // The hand that started this: a busted nil, partner makes 4, one overtrick.
  const bids = [0, 3, 4, 3];
  const tricks = [1, 3, 4, 5];
  const asPoints = computeScoreboard(gameWith([{ bids, tricks }], 'point')).lines[0].teams[0];
  const asTally = computeScoreboard(gameWith([{ bids, tricks }], 'tally')).lines[0].teams[0];

  check(asPoints.handScore === -59, 'textbook rule gives the awkward -59', String(asPoints.handScore));
  check(asTally.handScore === -60, 'counted-only gives a round -60', String(asTally.handScore));
  check(asTally.bagsEarned === 1, 'the bag is still earned');
  check(asTally.bagPoints === 0, 'it just scores nothing');
  check(asPoints.bagsEarned === asTally.bagsEarned, 'both rules count the same bags');
}
{
  // Made 7 with two overtricks.
  const bids = [4, 3, 3, 3];
  const tricks = [5, 2, 4, 2];
  const tally = computeScoreboard(gameWith([{ bids, tricks }], 'tally')).lines[0].teams[0];
  check(tally.handScore === 70, 'made 7 with 2 bags scores a round 70', String(tally.handScore));
  check(tally.bagsEarned === 2, 'and both bags are on the books');
}
{
  // Ten bags still costs a hundred, and the score stays round.
  const hand = { bids: [2, 3, 2, 3], tricks: [4, 2, 4, 3] }; // 4 bags a hand
  const board = computeScoreboard(gameWith([hand, hand, hand], 'tally'));
  const l = board.lines.map((x) => x.teams[0]);
  check(l[2].penaltyPoints === -100, 'the tenth bag still costs 100 under the tally rule');
  check(l[2].handScore === -60, 'that hand is 40 for the contract less 100', String(l[2].handScore));
  check(board.bags[0] === 2, 'and the counter rolls over');
  check(
    board.totals[0] % 10 === 0,
    'running total has no bag dust on the end',
    String(board.totals[0])
  );
}

console.log('\n--- blind nil, which is worth double either way ---');
{
  const bids = [0, 3, 4, 3];
  const sighted = { bids, tricks: [0, 3, 5, 5] };
  const blindMade = { ...sighted, blind: [true, false, false, false] };

  const a = computeScoreboard(gameWith([sighted], 'tally')).lines[0].teams[0];
  const b = computeScoreboard(gameWith([blindMade], 'tally')).lines[0].teams[0];
  check(a.nilPoints === 100, 'an ordinary made nil is 100', String(a.nilPoints));
  check(b.nilPoints === 200, 'called blind it is 200', String(b.nilPoints));
  check(b.handScore - a.handScore === 100, 'which is the only difference', String(b.handScore - a.handScore));
  check(b.nils[0].blind === true, 'and the sheet knows it was blind');
  check(a.nils[0].blind === false, 'while the ordinary one is not');
}
{
  // Busted blind nil: -200, and its tricks still feed the partner's contract.
  const hand = { bids: [0, 3, 4, 3], tricks: [1, 3, 4, 5], blind: [true, false, false, false] };
  const l = computeScoreboard(gameWith([hand], 'tally')).lines[0].teams[0];
  check(l.nilPoints === -200, 'a busted blind nil is -200', String(l.nilPoints));
  check(l.took === 5, "its trick still counts toward the partner's contract", String(l.took));
  check(l.contractPoints === 40, 'so the 4 is still made');
  check(l.handScore === -160, 'leaving -160 under the tally rule', String(l.handScore));
  check(l.nils[0].made === false && l.nils[0].blind, 'recorded as a busted blind nil');
}
{
  // The flag only means anything on a nil bid.
  const hand = { bids: [4, 3, 3, 3], tricks: [4, 3, 3, 3], blind: [true, false, false, false] };
  const l = computeScoreboard(gameWith([hand], 'tally')).lines[0].teams[0];
  check(l.nilPoints === 0 && l.handScore === 70, 'a blind flag on a bid of 4 changes nothing', String(l.handScore));
}
{
  // Hands saved before blind nil existed carry no flag at all.
  const l = computeScoreboard(gameWith([{ bids: [0, 3, 4, 3], tricks: [0, 3, 5, 5] }], 'tally'))
    .lines[0].teams[0];
  check(l.nilPoints === 100, 'a hand with no blind field scores as an ordinary nil');
}

console.log(failures === 0 ? '\nALL CHECKS PASSED' : `\n${failures} CHECK(S) FAILED`);
process.exit(failures === 0 ? 0 : 1);
