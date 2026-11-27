'use client';

import Link from 'next/link';
import { useState } from 'react';

const MODES = [
  { key: 'trainer', href: '/', label: 'Spadework', short: 'Trainer', blurb: 'Drill alone, get graded' },
  { key: 'table', href: '/table', label: 'Round the Table', short: 'Table', blurb: 'One phone, no cards' },
  { key: 'scorepad', href: '/scorepad', label: 'Scorepad', short: 'Scorepad', blurb: 'Real cards, keep score' },
] as const;

type ModeKey = (typeof MODES)[number]['key'];

/**
 * Moves between the three apps, none of which would be found otherwise.
 *
 * `guard` is the sentence to show before leaving a game in progress: nothing is
 * stored on a server, so walking away really does end the hand.
 */
export function ModeSwitch({
  current,
  guard = null,
  size = 'full',
}: {
  current: ModeKey;
  guard?: string | null;
  size?: 'full' | 'compact';
}) {
  const [confirming, setConfirming] = useState<string | null>(null);
  const others = MODES.filter((m) => m.key !== current);

  if (confirming) {
    return (
      <div className="panel-rise rounded-2xl bg-[#132520] p-3 ring-1 ring-amber-400/30">
        <p className="text-sm text-amber-200">{guard}</p>
        <div className="mt-2 flex gap-2">
          <button
            type="button"
            onClick={() => setConfirming(null)}
            className="flex-1 rounded-xl bg-white/10 px-3 py-2 text-sm font-medium transition hover:bg-white/20"
          >
            Stay here
          </button>
          <Link
            href={confirming}
            className="flex-1 rounded-xl bg-[color:var(--accent)] px-3 py-2 text-center text-sm font-semibold text-black transition hover:brightness-110"
          >
            Leave
          </Link>
        </div>
      </div>
    );
  }

  if (size === 'compact') {
    const className =
      'inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1.5 text-xs font-medium transition hover:bg-white/20';
    return (
      <span className="flex flex-wrap items-center gap-1.5">
        {others.map((m) =>
          guard ? (
            <button
              key={m.key}
              type="button"
              onClick={() => setConfirming(m.href)}
              className={className}
            >
              <span aria-hidden>⇄</span> {m.short}
            </button>
          ) : (
            <Link key={m.key} href={m.href} className={className}>
              <span aria-hidden>⇄</span> {m.short}
            </Link>
          )
        )}
      </span>
    );
  }

  return (
    <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-white/5 p-2 ring-1 ring-white/10">
      {MODES.map((m) => {
        const isCurrent = m.key === current;
        const inner = (
          <>
            <span className="text-xs font-semibold leading-tight">{m.label}</span>
            <span className="text-[10px] leading-tight text-[color:var(--muted)]">{m.blurb}</span>
          </>
        );
        const className = `flex flex-col items-center gap-0.5 rounded-xl px-3 py-2.5 text-center transition ${
          isCurrent
            ? 'bg-[color:var(--accent)] text-black'
            : 'bg-white/5 hover:bg-white/15'
        }`;
        if (isCurrent) {
          return (
            <span key={m.key} className={className} aria-current="page">
              <span className="text-xs font-semibold leading-tight">{m.label}</span>
              <span className="text-[10px] leading-tight text-black/60">{m.blurb}</span>
            </span>
          );
        }
        return guard ? (
          <button
            key={m.key}
            type="button"
            onClick={() => setConfirming(m.href)}
            className={className}
          >
            {inner}
          </button>
        ) : (
          <Link key={m.key} href={m.href} className={className}>
            {inner}
          </Link>
        );
      })}
    </div>
  );
}
