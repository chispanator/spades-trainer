'use client';

import { Scoreboard, ScorepadGame, teamLabel } from '@/lib/spades/scorepad';

function Bags({ n }: { n: number }) {
  const hot = n >= 8;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-medium tabular-nums ${
        hot ? 'bg-amber-400/20 text-amber-200' : 'bg-white/10 text-[color:var(--muted)]'
      }`}
      title={hot ? 'Ten bags costs 100' : 'Bags on the books'}
    >
      {n} bag{n === 1 ? '' : 's'}
    </span>
  );
}

/**
 * The running sheet. Bags are kept in their own column rather than folded into
 * the score, because at a real table the bag count is the thing you watch -
 * a side can be winning on points and one careless hand from losing a hundred.
 */
export function ScoreSheet({
  game,
  board,
  onEditHand,
}: {
  game: ScorepadGame;
  board: Scoreboard;
  onEditHand: (index: number) => void;
}) {
  return (
    <div className="rounded-2xl bg-white/5 ring-1 ring-white/10">
      {/* Totals stay at the top; it is the number everyone asks for. */}
      <div className="grid grid-cols-[2rem_1fr_1fr] gap-2 border-b border-white/10 p-3">
        <div />
        {([0, 1] as const).map((t) => (
          <div key={t} className="text-center">
            <p
              className={`truncate text-xs font-medium ${
                t === 0 ? 'text-emerald-200' : 'text-rose-200'
              }`}
            >
              {teamLabel(game, t)}
            </p>
            <p className="text-2xl font-semibold tabular-nums">{board.totals[t]}</p>
            <Bags n={board.bags[t]} />
          </div>
        ))}
      </div>

      {board.lines.length === 0 ? (
        <p className="p-4 text-center text-sm text-[color:var(--muted)]">
          No hands yet. Deal, play it out, then record what happened.
        </p>
      ) : (
        <ul className="divide-y divide-white/5">
          {board.lines.map((line) => (
            <li key={line.number}>
              <button
                type="button"
                onClick={() => onEditHand(line.number - 1)}
                className="grid w-full grid-cols-[2rem_1fr_1fr] items-start gap-2 px-3 py-2 text-left transition hover:bg-white/5"
              >
                <span className="pt-1 text-xs tabular-nums text-[color:var(--muted)]">
                  {line.number}
                </span>
                {([0, 1] as const).map((t) => {
                  const l = line.teams[t];
                  return (
                    <span key={t} className="block text-center">
                      <span className="block text-[11px] text-[color:var(--muted)] tabular-nums">
                        bid {l.bid} · took {l.took}
                      </span>
                      <span
                        className={`block text-base font-semibold tabular-nums ${
                          l.handScore >= 0 ? 'text-[color:var(--foreground)]' : 'text-rose-300'
                        }`}
                      >
                        {l.handScore >= 0 ? '+' : ''}
                        {l.handScore}
                      </span>
                      <span className="mt-0.5 flex flex-wrap justify-center gap-1">
                        {l.bagsEarned > 0 && (
                          <span className="rounded bg-white/10 px-1 text-[10px] text-[color:var(--muted)]">
                            +{l.bagsEarned} bag{l.bagsEarned === 1 ? '' : 's'}
                          </span>
                        )}
                        {l.penaltyPoints < 0 && (
                          <span className="rounded bg-rose-400/20 px-1 text-[10px] text-rose-200">
                            ten bags −100
                          </span>
                        )}
                        {!l.made && l.bid > 0 && (
                          <span className="rounded bg-rose-400/20 px-1 text-[10px] text-rose-200">
                            set
                          </span>
                        )}
                        {l.nils.map((n) => (
                          <span
                            key={n.name}
                            className={`rounded px-1 text-[10px] ${
                              n.made
                                ? 'bg-emerald-400/20 text-emerald-200'
                                : 'bg-rose-400/20 text-rose-200'
                            }`}
                          >
                            {n.name} {n.blind ? 'blind nil' : 'nil'} {n.made ? 'made' : 'bust'}
                          </span>
                        ))}
                      </span>
                      <span className="mt-0.5 block text-[10px] tabular-nums text-[color:var(--muted)]">
                        {l.runningScore} · {l.runningBags} bag{l.runningBags === 1 ? '' : 's'}
                      </span>
                    </span>
                  );
                })}
              </button>
            </li>
          ))}
        </ul>
      )}

      {board.lines.length > 0 && (
        <p className="border-t border-white/10 px-3 py-2 text-center text-[11px] text-[color:var(--muted)]">
          Tap any hand to correct it. Everything after it re-adds itself.
        </p>
      )}
    </div>
  );
}
