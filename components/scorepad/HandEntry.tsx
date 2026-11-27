'use client';

import { useState } from 'react';
import { Seat } from '@/lib/spades/cards';
import { TEAM_SEATS } from '@/lib/spades/rules';
import {
  NIL,
  ScorepadGame,
  ScorepadHand,
  emptyHand,
  handProblems,
  seatName,
  scoreTeamLine,
  seatsInPlayOrder,
  teamLabel,
} from '@/lib/spades/scorepad';

function Stepper({
  value,
  min,
  max,
  label,
  display,
  onChange,
}: {
  value: number;
  min: number;
  max: number;
  label: string;
  display?: (v: number) => string;
  onChange: (v: number) => void;
}) {
  const clamp = (v: number) => Math.max(min, Math.min(max, v));
  return (
    <span className="flex items-center gap-1">
      <button
        type="button"
        aria-label={`${label} down`}
        onClick={() => onChange(clamp(value - 1))}
        className="h-9 w-9 rounded-lg bg-white/10 text-base font-semibold transition hover:bg-white/20 active:scale-95"
      >
        −
      </button>
      <span className="w-10 text-center text-sm font-semibold tabular-nums">
        {display ? display(value) : value}
      </span>
      <button
        type="button"
        aria-label={`${label} up`}
        onClick={() => onChange(clamp(value + 1))}
        className="h-9 w-9 rounded-lg bg-white/10 text-base font-semibold transition hover:bg-white/20 active:scale-95"
      >
        +
      </button>
    </span>
  );
}

/**
 * Records one hand: every player's bid and every player's tricks.
 *
 * Tricks are taken per player rather than per team because that is the only
 * way to settle a nil - the team total cannot tell you whether the nil bidder
 * was the one who took the trick.
 */
export function HandEntry({
  game,
  initial,
  handNumber,
  onSave,
  onDelete,
  onCancel,
}: {
  game: ScorepadGame;
  initial?: ScorepadHand;
  handNumber: number;
  onSave: (hand: ScorepadHand) => void;
  onDelete?: () => void;
  onCancel: () => void;
}) {
  const [hand, setHand] = useState<ScorepadHand>(() =>
    initial
      ? {
          bids: [...initial.bids],
          // Copied explicitly: dropping it here would quietly turn a saved
          // blind nil back into an ordinary one, a hundred points adrift.
          blind: [...(initial.blind ?? [false, false, false, false])],
          tricks: [...initial.tricks],
        }
      : emptyHand()
  );

  const blind = hand.blind ?? [false, false, false, false];

  const set = (key: 'bids' | 'tricks', seat: Seat, v: number) => {
    const next: ScorepadHand = {
      bids: [...hand.bids],
      tricks: [...hand.tricks],
      blind: [...blind],
    };
    next[key][seat] = v;
    // A bid that is no longer nil cannot be a blind one.
    if (key === 'bids' && v !== NIL) next.blind![seat] = false;
    setHand(next);
  };

  const toggleBlind = (seat: Seat) => {
    const nextBlind = [...blind];
    nextBlind[seat] = !nextBlind[seat];
    setHand({ bids: [...hand.bids], tricks: [...hand.tricks], blind: nextBlind });
  };

  const taken = hand.tricks.reduce((n, t) => n + t, 0);
  const problems = handProblems(hand);
  const ok = problems.length === 0;

  // Show what it will score before it is committed, so a mis-tap is obvious.
  const preview = ([0, 1] as const).map((t) => scoreTeamLine(game, hand, t, 0));

  return (
    <div className="panel-rise rounded-2xl bg-[#132520] p-4 ring-1 ring-white/10">
      <div className="flex items-baseline justify-between">
        <h2 className="text-base font-semibold">Hand {handNumber}</h2>
        <span
          className={`text-xs tabular-nums ${
            taken === 13 ? 'text-emerald-300' : 'text-[color:var(--muted)]'
          }`}
        >
          {taken} of 13 tricks
        </span>
      </div>

      <div className="mt-3 space-y-3">
        {([0, 1] as const).map((team) => (
          <div key={team} className="rounded-xl bg-white/5 p-2">
            <p
              className={`px-1 text-[11px] font-medium uppercase tracking-wide ${
                team === 0 ? 'text-emerald-200' : 'text-rose-200'
              }`}
            >
              {teamLabel(game, team)}
            </p>
            {seatsInPlayOrder()
              .filter((s) => TEAM_SEATS[team].includes(s))
              .map((seat) => (
                <div key={seat} className="mt-1.5 rounded-lg bg-black/20 p-2">
                  <p className="mb-1 truncate text-sm font-medium">{seatName(game, seat)}</p>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] text-[color:var(--muted)]">bid</span>
                    <Stepper
                      value={hand.bids[seat]}
                      min={0}
                      max={13}
                      label={`${seatName(game, seat)} bid`}
                      display={(v) => (v === NIL ? 'Nil' : String(v))}
                      onChange={(v) => set('bids', seat, v)}
                    />
                    <span className="text-[11px] text-[color:var(--muted)]">took</span>
                    <Stepper
                      value={hand.tricks[seat]}
                      min={0}
                      max={13}
                      label={`${seatName(game, seat)} tricks`}
                      onChange={(v) => set('tricks', seat, v)}
                    />
                  </div>
                  {hand.bids[seat] === NIL && (
                    <button
                      type="button"
                      onClick={() => toggleBlind(seat)}
                      aria-pressed={blind[seat]}
                      className={`mt-1.5 w-full rounded-lg px-2 py-1.5 text-xs font-medium transition ${
                        blind[seat]
                          ? 'bg-[color:var(--accent)] text-black'
                          : 'bg-white/10 hover:bg-white/20'
                      }`}
                    >
                      {blind[seat] ? 'Blind nil — 200 either way' : 'Called it blind?'}
                    </button>
                  )}
                </div>
              ))}
          </div>
        ))}
      </div>

      {problems.length > 0 ? (
        <ul className="mt-3 space-y-1">
          {problems.map((p) => (
            <li key={p} className="text-xs text-amber-300">
              {p}
            </li>
          ))}
        </ul>
      ) : (
        <div className="mt-3 grid grid-cols-2 gap-2 text-center">
          {([0, 1] as const).map((t) => (
            <div key={t} className="rounded-lg bg-white/5 p-2">
              <p className="truncate text-[11px] text-[color:var(--muted)]">{teamLabel(game, t)}</p>
              <p
                className={`text-lg font-semibold tabular-nums ${
                  preview[t].handScore >= 0 ? 'text-[color:var(--foreground)]' : 'text-rose-300'
                }`}
              >
                {preview[t].handScore >= 0 ? '+' : ''}
                {preview[t].handScore}
              </p>
              <p className="text-[10px] text-[color:var(--muted)]">
                {preview[t].bagsEarned} bag{preview[t].bagsEarned === 1 ? '' : 's'}
                {preview[t].nils.map((n) => (
                  <span key={n.name} className={n.made ? ' text-emerald-300' : ' text-rose-300'}>
                    {' '}
                    · {n.name} {n.blind ? 'blind nil' : 'nil'} {n.made ? 'made' : 'bust'}
                  </span>
                ))}
              </p>
            </div>
          ))}
          <p className="col-span-2 text-[10px] text-[color:var(--muted)]">
            Before this hand&apos;s bags are carried over.
          </p>
        </div>
      )}

      <div className="mt-4 flex gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-xl bg-white/10 px-4 py-3 text-sm font-medium transition hover:bg-white/20"
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={!ok}
          onClick={() => onSave(hand)}
          className="flex-1 rounded-xl bg-[color:var(--accent)] px-4 py-3 text-base font-semibold text-black transition hover:brightness-110 disabled:opacity-40"
        >
          Save hand
        </button>
      </div>
      {onDelete && (
        <button
          type="button"
          onClick={onDelete}
          className="mt-2 w-full text-center text-xs text-rose-300 underline underline-offset-2 hover:text-rose-200"
        >
          Delete this hand
        </button>
      )}
    </div>
  );
}
