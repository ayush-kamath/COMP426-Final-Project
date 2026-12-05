"use client";

import { useRef, useState, type ReactElement } from "react";
import { Battle } from "@/components/game/battle";
import { FleetEditor } from "@/components/game/fleet-editor";
import { ForfeitGame } from "@/components/game/forfeit-game";
import { useCreateGame } from "@/components/game/use-create-game";
import { RetryNotice } from "@/components/ui/retry-notice";
import {
  BOARD_SIZE,
  type Cell,
  type ShipPlacement,
} from "@/server/models/game";
import { api, type RouterOutputs } from "@/utils/trpc/api";

type GameSessionProps = {
  initialGame: RouterOutputs["games"]["getGame"];
};

export function GameSession({ initialGame }: GameSessionProps): ReactElement {
  const utils = api.useUtils();
  const actionInFlight = useRef(false);
  const [confirmingForfeit, setConfirmingForfeit] = useState(false);
  const input = { gameId: initialGame.gameId };
  const viewingHistory =
    initialGame.status === "completed" || initialGame.status === "forfeited";
  const {
    data: currentGame,
    isError,
    isFetching,
    refetch,
  } = api.games.getGame.useQuery(input, {
    initialData: initialGame,
    enabled: !viewingHistory,
    refetchOnMount: "always",
    retry: false,
  });
  const game = viewingHistory ? initialGame : currentGame;

  async function refreshAfterAction(): Promise<void> {
    // Re-read even after an error: the server may have committed a lost response.
    const { data } = await refetch();
    void utils.games.getGames.invalidate();
    if (data?.status === "completed" || data?.status === "forfeited") {
      void utils.profiles.getAuthedUserProfile.invalidate();
      void utils.leaderboard.getLeaderboard.invalidate();
    }
  }

  const mutationOptions = {
    onMutate: () => utils.games.getGame.cancel(input),
    onSettled: refreshAfterAction,
  };
  const save = api.games.setShips.useMutation(mutationOptions);
  const attack = api.games.setAttack.useMutation(mutationOptions);
  const forfeit = api.games.forfeitGame.useMutation({
    ...mutationOptions,
    onSuccess: () => setConfirmingForfeit(false),
  });
  const { mutation: replay, isCreating: replaying } = useCreateGame();
  const settingUp = game.status === "setup";
  const fighting = game.status === "active";
  const unfinished = settingUp || fighting;
  let title = "Battle at sea";
  if (viewingHistory) title = "Game History";
  else if (settingUp) title = "Arrange your fleet";

  const busy =
    save.isPending || attack.isPending || forfeit.isPending || replaying;
  const disabled = busy || isError || isFetching;
  const gameplayDisabled = disabled || (unfinished && confirmingForfeit);

  async function runAction(action: () => Promise<unknown>): Promise<void> {
    if (actionInFlight.current || disabled) return;
    actionInFlight.current = true;
    save.reset();
    attack.reset();
    forfeit.reset();
    replay.reset();
    try {
      await action();
    } catch {
      // Mutation errors are displayed below; never repeat a turn automatically.
    } finally {
      actionInFlight.current = false;
    }
  }

  function confirmFleet(ships: ShipPlacement[]): void {
    if (settingUp && !confirmingForfeit) {
      void runAction(() => save.mutateAsync({ ...input, ships }));
    }
  }

  function attackCell(cell: Cell): void {
    if (
      !fighting ||
      confirmingForfeit ||
      game.playerAttacks.some(
        (previous) => previous.row === cell.row && previous.col === cell.col,
      )
    )
      return;
    void runAction(() => attack.mutateAsync({ ...input, ...cell }));
  }

  function forfeitGame(): void {
    if (unfinished) {
      void runAction(() => forfeit.mutateAsync(input));
    }
  }

  function playAgain(): void {
    void runAction(() => replay.mutateAsync({ difficulty: game.difficulty }));
  }

  return (
    <div className="space-y-6">
      <header className="console-panel flex flex-wrap items-start justify-between gap-4 px-5 py-5 sm:px-8 sm:py-6">
        <div className="min-w-0 flex-1 basis-80 space-y-2">
          <h1 className="text-3xl leading-tight font-bold sm:text-4xl">
            {title}
          </h1>
          {settingUp && (
            <p className="text-muted-foreground text-sm">
              Select a ship and choose its starting square.
            </p>
          )}
          <p className="text-muted-foreground flex flex-wrap gap-x-3 font-mono text-xs uppercase">
            <span>{game.difficulty} opponent</span>
            {!viewingHistory && (
              <span>
                {BOARD_SIZE} × {BOARD_SIZE}
              </span>
            )}
          </p>
        </div>
        {unfinished && (
          <ForfeitGame
            confirming={confirmingForfeit}
            disabled={disabled}
            pending={forfeit.isPending}
            onConfirmationChange={setConfirmingForfeit}
            onConfirm={forfeitGame}
          />
        )}
      </header>
      {!viewingHistory && isError && (
        <RetryNotice
          message="Couldn’t refresh the game."
          isRetrying={busy || isFetching}
          onRetry={() => void refetch()}
          retryLabel="Refresh game"
        />
      )}
      {attack.error && (
        <p role="alert" className="text-destructive text-sm">
          Couldn’t confirm your shot. Check the board before firing again.
        </p>
      )}
      {forfeit.error && unfinished && (
        <p role="alert" className="text-destructive text-sm">
          Couldn’t forfeit the game. Try again.
        </p>
      )}
      {replay.error && (
        <p role="alert" className="text-destructive text-sm">
          Couldn’t start a new game. Try Play again.
        </p>
      )}
      {settingUp ? (
        <FleetEditor
          initialShips={game.playerShips}
          isSaving={save.isPending}
          confirmationDisabled={gameplayDisabled}
          saveFailed={Boolean(save.error)}
          onConfirm={confirmFleet}
        />
      ) : (
        <Battle
          game={game}
          viewingHistory={viewingHistory}
          disabled={gameplayDisabled}
          checkingState={!viewingHistory && isFetching}
          resolvingTurn={attack.isPending}
          forfeiting={forfeit.isPending}
          replaying={replaying}
          onAttack={attackCell}
          onReplay={playAgain}
        />
      )}
    </div>
  );
}
