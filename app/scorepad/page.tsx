'use client';

import { useCallback, useMemo, useState } from 'react';
import { ModeSwitch } from '@/components/ModeSwitch';
import { HandEntry } from '@/components/scorepad/HandEntry';
import { ScoreSheet } from '@/components/scorepad/ScoreSheet';
import { GamePicker, RosterSetup } from '@/components/scorepad/Setup';
import {
  BagRule,
  ScorepadGame,
  ScorepadHand,
  computeScoreboard,
  deleteGame,
  loadGames,
  newGame,
  saveGame,
  teamLabel,
} from '@/lib/spades/scorepad';

type Screen = 'landing' | 'picker' | 'setup' | 'scoring';

export default function ScorepadPage() {
  const [screen, setScreen] = useState<Screen>('landing');
  const [games, setGames] = useState<ScorepadGame[]>([]);
  const [game, setGame] = useState<ScorepadGame | null>(null);
  /** null = not entering; -1 = a new hand; >=0 = correcting that hand. */
  const [editing, setEditing] = useState<number | null>(null);

  const board = useMemo(() => (game ? computeScoreboard(game) : null), [game]);

  /*
   * Storage is only ever touched from a click. Reading it while rendering
   * would mean the server and the browser disagreed about what exists.
   */
  const openPicker = useCallback(() => {
    setGames(loadGames());
    setScreen('picker');
  }, []);

  const persist = useCallback((g: ScorepadGame) => {
    setGame(g);
    saveGame(g);
  }, []);

  const start = useCallback(
    (teams: [[string, string], [string, string]], target: number, bagRule: BagRule) => {
      const g = newGame(teams, target, bagRule);
      persist(g);
      setEditing(null);
      setScreen('scoring');
    },
    [persist]
  );

  const resume = useCallback(
    (id: string) => {
      const g = games.find((x) => x.id === id);
      if (!g) return;
      setGame(g);
      setEditing(null);
      setScreen('scoring');
    },
    [games]
  );

  const saveHand = useCallback(
    (hand: ScorepadHand) => {
      if (!game || editing === null) return;
      const hands = [...game.hands];
      if (editing < 0) hands.push(hand);
      else hands[editing] = hand;
      persist({ ...game, hands });
      setEditing(null);
    },
    [game, editing, persist]
  );

  const removeHand = useCallback(() => {
    if (!game || editing === null || editing < 0) return;
    persist({ ...game, hands: game.hands.filter((_, i) => i !== editing) });
    setEditing(null);
  }, [game, editing, persist]);

  // ------------------------------------------------------------ screens --

  if (screen === 'landing') {
    return (
      <main className="mx-auto grid min-h-dvh w-full max-w-md place-items-center px-4 py-10">
        <div className="w-full">
          <h1 className="text-3xl font-semibold tracking-tight">Scorepad</h1>
          <p className="mt-2 text-sm text-[color:var(--foreground)]/80">
            For spades played with real cards. Record each player&apos;s bid and the tricks they
            took, and it keeps the running score — with bags counted in their own column, where
            you can see them coming.
          </p>
          <ul className="mt-4 space-y-1.5 text-sm text-[color:var(--muted)]">
            <li>· Mom, Dad, Maike and Wyatt are filled in; guests type over a name.</li>
            <li>· Every player&apos;s bid is recorded, so a nil is settled properly.</li>
            <li>· Games are kept, so an evening cut short can be finished later.</li>
          </ul>
          <button
            type="button"
            onClick={openPicker}
            className="mt-6 w-full rounded-xl bg-[color:var(--accent)] px-4 py-3 text-base font-semibold text-black transition hover:brightness-110"
          >
            Open the scorepad
          </button>
          <div className="mt-6">
            <p className="mb-2 text-center text-xs text-[color:var(--muted)]">Three ways to play</p>
            <ModeSwitch current="scorepad" />
          </div>
        </div>
      </main>
    );
  }

  if (screen === 'picker') {
    return (
      <main className="mx-auto w-full max-w-md px-4 py-6">
        <h1 className="mb-4 text-xl font-semibold tracking-tight">Scorepad</h1>
        <GamePicker
          games={games}
          onNew={() => setScreen('setup')}
          onResume={resume}
          onDelete={(id) => {
            deleteGame(id);
            setGames(loadGames());
          }}
        />
        <div className="mt-6">
          <ModeSwitch current="scorepad" size="compact" />
        </div>
      </main>
    );
  }

  if (screen === 'setup') {
    return (
      <main className="mx-auto w-full max-w-md px-4 py-6">
        <h1 className="mb-4 text-xl font-semibold tracking-tight">New game</h1>
        <RosterSetup onStart={start} onCancel={openPicker} />
      </main>
    );
  }

  if (!game || !board) return null;

  const winner = board.winner;

  return (
    <main className="mx-auto w-full max-w-md px-3 py-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-base font-semibold tracking-tight">Scorepad</h1>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={openPicker}
            className="rounded-full bg-white/10 px-3 py-1.5 text-xs font-medium transition hover:bg-white/20"
          >
            Games
          </button>
          <ModeSwitch current="scorepad" size="compact" />
        </div>
      </div>

      {winner !== null && (
        <div className="mb-3 rounded-2xl bg-emerald-400/10 p-3 text-center ring-1 ring-emerald-400/25">
          <p className="text-sm font-semibold text-emerald-200">
            {teamLabel(game, winner)} win, {board.totals[winner]} to{' '}
            {board.totals[winner === 0 ? 1 : 0]}.
          </p>
          <p className="mt-0.5 text-xs text-[color:var(--muted)]">
            Keep adding hands if you are playing on.
          </p>
        </div>
      )}

      <ScoreSheet game={game} board={board} onEditHand={(i) => setEditing(i)} />

      <div className="mt-3">
        {editing !== null ? (
          <HandEntry
            game={game}
            handNumber={editing < 0 ? game.hands.length + 1 : editing + 1}
            initial={editing >= 0 ? game.hands[editing] : undefined}
            onSave={saveHand}
            onDelete={editing >= 0 ? removeHand : undefined}
            onCancel={() => setEditing(null)}
          />
        ) : (
          <button
            type="button"
            onClick={() => setEditing(-1)}
            className="w-full rounded-xl bg-[color:var(--accent)] px-4 py-3 text-base font-semibold text-black transition hover:brightness-110"
          >
            Record hand {game.hands.length + 1}
          </button>
        )}
      </div>
    </main>
  );
}
