'use client';

import { useState } from 'react';
import {
  BagRule,
  DEFAULT_BAG_RULE,
  DEFAULT_TEAMS,
  ScorepadGame,
  computeScoreboard,
  teamLabel,
} from '@/lib/spades/scorepad';

function ago(ts: number): string {
  const mins = Math.round((Date.now() - ts) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs} hour${hrs === 1 ? '' : 's'} ago`;
  const days = Math.round(hrs / 24);
  return `${days} day${days === 1 ? '' : 's'} ago`;
}

/** Games in progress, so an evening interrupted can be picked up later. */
export function GamePicker({
  games,
  onResume,
  onNew,
  onDelete,
}: {
  games: ScorepadGame[];
  onResume: (id: string) => void;
  onNew: () => void;
  onDelete: (id: string) => void;
}) {
  const [confirming, setConfirming] = useState<string | null>(null);

  return (
    <div className="space-y-4">
      <button
        type="button"
        onClick={onNew}
        className="w-full rounded-xl bg-[color:var(--accent)] px-4 py-3 text-base font-semibold text-black transition hover:brightness-110"
      >
        Start a new game
      </button>

      {games.length > 0 && (
        <div className="rounded-2xl bg-white/5 ring-1 ring-white/10">
          <h2 className="border-b border-white/10 px-4 py-3 text-sm font-semibold">
            Pick up where you left off
          </h2>
          <ul className="divide-y divide-white/5">
            {games.map((g) => {
              const board = computeScoreboard(g);
              const done = board.winner !== null;
              return (
                <li key={g.id} className="px-3 py-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onResume(g.id)}
                      className="min-w-0 flex-1 rounded-lg px-1 py-1 text-left transition hover:bg-white/5"
                    >
                      <p className="truncate text-sm font-medium">
                        {teamLabel(g, 0)} <span className="text-[color:var(--muted)]">vs</span>{' '}
                        {teamLabel(g, 1)}
                      </p>
                      <p className="text-xs text-[color:var(--muted)] tabular-nums">
                        {board.totals[0]} – {board.totals[1]} · {g.hands.length} hand
                        {g.hands.length === 1 ? '' : 's'} · {ago(g.updatedAt)}
                        {done && ' · finished'}
                      </p>
                    </button>
                    {confirming === g.id ? (
                      <span className="flex shrink-0 gap-1">
                        <button
                          type="button"
                          onClick={() => setConfirming(null)}
                          className="rounded-lg bg-white/10 px-2 py-1 text-xs"
                        >
                          Keep
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onDelete(g.id);
                            setConfirming(null);
                          }}
                          className="rounded-lg bg-rose-400/20 px-2 py-1 text-xs text-rose-200"
                        >
                          Delete
                        </button>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirming(g.id)}
                        aria-label="Delete this game"
                        className="shrink-0 rounded-lg px-2 py-1 text-xs text-[color:var(--muted)] hover:bg-white/10"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

/** Who is playing and to what. Guests just type over a name. */
export function RosterSetup({
  onStart,
  onCancel,
}: {
  onStart: (
    teams: [[string, string], [string, string]],
    target: number,
    bagRule: BagRule
  ) => void;
  onCancel: () => void;
}) {
  const [teams, setTeams] = useState<[[string, string], [string, string]]>([
    [...DEFAULT_TEAMS[0]],
    [...DEFAULT_TEAMS[1]],
  ]);
  const [target, setTarget] = useState(500);
  const [bagRule, setBagRule] = useState<BagRule>(DEFAULT_BAG_RULE);

  const setName = (team: 0 | 1, slot: 0 | 1, value: string) => {
    const next: [[string, string], [string, string]] = [[...teams[0]], [...teams[1]]];
    next[team][slot] = value;
    setTeams(next);
  };

  const named = teams.every((t) => t.every((n) => n.trim().length > 0));

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-[#132520] p-4 ring-1 ring-white/10">
        <h2 className="text-base font-semibold">Who is playing?</h2>
        <p className="mt-1 text-xs text-[color:var(--muted)]">
          The usual four are filled in. Type over a name when somebody else sits down.
        </p>

        {([0, 1] as const).map((team) => (
          <div key={team} className="mt-3">
            <p
              className={`text-[11px] font-medium uppercase tracking-wide ${
                team === 0 ? 'text-emerald-200' : 'text-rose-200'
              }`}
            >
              Team {team + 1}
            </p>
            <div className="mt-1.5 grid grid-cols-2 gap-2">
              {([0, 1] as const).map((slot) => (
                <input
                  key={slot}
                  value={teams[team][slot]}
                  onChange={(e) => setName(team, slot, e.target.value)}
                  maxLength={14}
                  aria-label={`Team ${team + 1} player ${slot + 1}`}
                  className="min-w-0 rounded-lg bg-black/25 px-2.5 py-2 text-sm outline-none ring-1 ring-white/10 focus:ring-[color:var(--accent)]"
                />
              ))}
            </div>
          </div>
        ))}

        <div className="mt-4">
          <p className="text-sm font-medium">Bags</p>
          <p className="text-xs text-[color:var(--muted)]">
            Either way the tenth bag costs 100.
          </p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {(
              [
                ['tally', 'Counted only', 'Hands stay round; bags sit in their own column'],
                ['point', 'Worth +1 each', 'The textbook rule; a bag lands in the last digit'],
              ] as const
            ).map(([value, label, hint]) => (
              <button
                key={value}
                type="button"
                onClick={() => setBagRule(value)}
                title={hint}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  bagRule === value
                    ? 'bg-[color:var(--accent)] text-black'
                    : 'bg-white/10 hover:bg-white/20'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4">
          <p className="text-sm font-medium">Game to</p>
          <div className="mt-1.5 flex gap-1.5">
            {[200, 350, 500].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setTarget(n)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  target === n
                    ? 'bg-[color:var(--accent)] text-black'
                    : 'bg-white/10 hover:bg-white/20'
                }`}
              >
                {n}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-xl bg-white/10 px-4 py-3 text-sm font-medium transition hover:bg-white/20"
        >
          Back
        </button>
        <button
          type="button"
          disabled={!named}
          onClick={() => onStart(teams, target, bagRule)}
          className="flex-1 rounded-xl bg-[color:var(--accent)] px-4 py-3 text-base font-semibold text-black transition hover:brightness-110 disabled:opacity-40"
        >
          Start scoring
        </button>
      </div>
    </div>
  );
}
