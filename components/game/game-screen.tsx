"use client";

import Link from "next/link";
import { useState } from "react";
import { AccountGate } from "@/components/auth/account-gate";
import { Button } from "@/components/ui/button";
import { GameStatus } from "@/components/ui/game-status";
import { Notice, PageHeading, Panel } from "@/components/ui/panel";
import { BoardLegend, GameBoard } from "@/components/game/game-board";
import { ShipPlacementForm } from "@/components/game/ship-placement";
import { api, type RouterOutputs } from "@/utils/trpc/api";

export function GameScreen({ gameId }: { gameId: string }) {
  return (
    <AccountGate>
      <GameContent gameId={gameId} />
    </AccountGate>
  );
}

function GameContent({ gameId }: { gameId: string }) {
  const utils = api.useUtils();
  const game = api.games.getGame.useQuery(
    { gameId },
    { retry: false, refetchOnWindowFocus: true, staleTime: 0 },
  );
  const [confirmation, setConfirmation] = useState(false);
  const [lastTurn, setLastTurn] = useState<
    RouterOutputs["games"]["setAttack"] | null
  >(null);
  const [syncing, setSyncing] = useState(false);
  async function refresh() {
    setSyncing(true);
    try {
      await Promise.all([
        utils.games.getGame.invalidate({ gameId }),
        utils.games.getGames.invalidate(),
        utils.profiles.getAuthedUserProfile.invalidate(),
        utils.leaderboard.getLeaderboard.invalidate(),
      ]);
    } finally {
      setSyncing(false);
    }
  }
  const setShips = api.games.setShips.useMutation({ onSuccess: refresh });
  const attack = api.games.setAttack.useMutation({
    onSuccess: async (turn) => {
      setLastTurn(turn);
      await refresh();
    },
    onError: () => utils.games.getGame.invalidate({ gameId }),
  });
  const forfeit = api.games.forfeitGame.useMutation({
    onSuccess: async () => {
      setConfirmation(false);
      await refresh();
    },
  });
  const busy =
    setShips.isPending || attack.isPending || forfeit.isPending || syncing;

  if (game.isPending) return <Notice>Loading game…</Notice>;
  if (game.error)
    return (
      <div className="stack">
        <PageHeading title="Game unavailable" />
        <Notice error>{game.error.message}</Notice>
        <Button variant="outline" onClick={() => void game.refetch()}>
          Try again
        </Button>
        <Link href="/history">Back to game history</Link>
      </div>
    );
  const state = game.data;
  const unfinished = state.status === "setup" || state.status === "active";
  return (
    <div className="stack-lg">
      <PageHeading
        title={state.status === "setup" ? "Place your fleet" : "Your game"}
        description={`${state.difficulty === "easy" ? "Easy" : "Hard"} computer · ${state.playerAttacks.length} ${state.playerAttacks.length === 1 ? "attack" : "attacks"}`}
        action={<GameStatus status={state.status} />}
      />
      {state.status === "setup" ? (
        <Panel title="Fleet setup">
          <ShipPlacementForm
            onSubmit={(ships) => setShips.mutate({ gameId, ships })}
            pending={busy}
            error={setShips.error?.message}
          />
        </Panel>
      ) : (
        <>
          {!unfinished && (
            <Notice>
              {state.status === "forfeited"
                ? "Game forfeited."
                : state.winner === "player"
                  ? "You won! All enemy ships are sunk."
                  : "The computer won this game."}{" "}
              {state.pointsEarned} points.
            </Notice>
          )}
          {state.status === "active" && (
            <p role="status">
              {busy
                ? "Resolving the turn…"
                : "Your turn. Select a cell on the opponent’s board."}
            </p>
          )}
          {lastTurn && (
            <Notice>
              Your attack{" "}
              {lastTurn.playerAttack.sunk
                ? "sank a ship"
                : lastTurn.playerAttack.result === "hit"
                  ? "was a hit"
                  : "was a miss"}
              .
              {lastTurn.computerAttack &&
                ` The computer ${lastTurn.computerAttack.sunk ? "sank one of your ships" : lastTurn.computerAttack.result === "hit" ? "hit your fleet" : "missed"}.`}
            </Notice>
          )}
          {attack.error && <Notice error>{attack.error.message}</Notice>}
          <div className="two-columns">
            <Panel
              title="Your fleet"
              description={`${state.computerAttacks.filter((move) => move.sunk).length} of 5 ships sunk`}
            >
              <GameBoard
                label="Your fleet"
                ships={state.playerShips}
                attacks={state.computerAttacks}
              />
              <BoardLegend />
            </Panel>
            <Panel
              title="Opponent’s waters"
              description={`${state.playerAttacks.filter((move) => move.sunk).length} of 5 ships sunk`}
            >
              <GameBoard
                label="Attack the computer"
                attacks={state.playerAttacks}
                disabled={busy || state.status !== "active"}
                onCellSelect={(cell) => {
                  if (!busy && state.status === "active")
                    attack.mutate({ gameId, ...cell });
                }}
              />
              <BoardLegend />
            </Panel>
          </div>
        </>
      )}
      {unfinished && (
        <div className="game-footer">
          <p className="text-muted-foreground">
            Your game is saved automatically. Return from History to continue.
          </p>
          {confirmation ? (
            <div className="stack">
              <p>Forfeit this game? You’ll lose up to 10 points.</p>
              <div className="actions">
                <Button
                  variant="destructive"
                  disabled={busy}
                  onClick={() => forfeit.mutate({ gameId })}
                >
                  {forfeit.isPending ? "Forfeiting…" : "Confirm forfeit"}
                </Button>
                <Button
                  variant="outline"
                  disabled={busy}
                  onClick={() => setConfirmation(false)}
                >
                  Keep playing
                </Button>
              </div>
            </div>
          ) : (
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => setConfirmation(true)}
            >
              Forfeit game
            </Button>
          )}
        </div>
      )}
      {forfeit.error && <Notice error>{forfeit.error.message}</Notice>}
      {!unfinished && (
        <Button asChild>
          <Link href="/">New game</Link>
        </Button>
      )}
    </div>
  );
}
