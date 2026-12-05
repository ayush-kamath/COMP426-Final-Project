"use client";

import { useRef, useState, type ReactElement } from "react";
import { Battle } from "@/components/game/battle";
import { FleetEditor } from "@/components/game/fleet-editor";
import { ForfeitGame } from "@/components/game/forfeit-game";
import { useCreateGame } from "@/components/game/use-create-game";
import { Button } from "@/components/ui/button";
import type { Cell, ShipPlacement } from "@/server/models/game";
import { api, type RouterOutputs } from "@/utils/trpc/api";

type GameSessionProps = {
  initialGame: RouterOutputs["games"]["getGame"];
};

export function GameSession({ initialGame }: GameSessionProps): ReactElement {
  const utils = api.useUtils();
  const actionInFlight = useRef(false);
  const [confirmingForfeit, setConfirmingForfeit] = useState(false);
  const input = { gameId: initialGame.gameId };
  const {
    data: game,
    isError,
    isFetching,
    refetch,
  } = api.games.getGame.useQuery(input, {
    initialData: initialGame,
    refetchOnMount: "always",
    retry: false,
  });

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
  const unfinished = settingUp || game.status === "active";
  const busy =
    save.isPending || attack.isPending || forfeit.isPending || replaying;
  const disabled = busy || isError || isFetching;
  const gameplayDisabled = disabled || (unfinished && confirmingForfeit);
  const battleError = attack.error ?? forfeit.error;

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
      game.status !== "active" ||
      confirmingForfeit ||
      game.playerAttacks.some(
        (previous) => previous.row === cell.row && previous.col === cell.col,
      )
    )
      return;
    void runAction(() => attack.mutateAsync({ ...input, ...cell }));
  }

  function forfeitGame(): void {
    if (game.status === "setup" || game.status === "active") {
      void runAction(() => forfeit.mutateAsync(input));
    }
  }

  function playAgain(): void {
    void runAction(() => replay.mutateAsync({ difficulty: game.difficulty }));
  }

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <p className="font-mono text-xs tracking-widest text-sky-800 uppercase">
          {game.difficulty} opponent · 10 × 10 waters
        </p>
        <h1 className="text-3xl font-semibold tracking-tight">
          {settingUp ? "Arrange your fleet" : "Battle at sea"}
        </h1>
        <p className="text-muted-foreground max-w-xl text-sm">
          {settingUp
            ? "Choose a ship and its direction, then select its starting square. Ships can touch, but cannot overlap."
            : "Fire into enemy waters. Your opponent replies after each shot. Every resolved turn is saved."}
        </p>
      </header>
      {isError && (
        <div className="flex flex-wrap items-center gap-3 rounded-md border border-rose-300 p-4">
          <p role="alert" className="text-destructive text-sm">
            Could not check the latest game state. Refresh before taking another
            action.
          </p>
          <Button
            variant="outline"
            size="sm"
            disabled={busy || isFetching}
            onClick={() => void refetch()}
          >
            {isFetching ? "Refreshing…" : "Refresh game"}
          </Button>
        </div>
      )}
      {battleError && (
        <p role="alert" className="text-destructive text-sm">
          {battleError.message} The latest game state is checked before you can
          try again.
        </p>
      )}
      {replay.error && (
        <p role="alert" className="text-destructive text-sm">
          Could not create your next game. {replay.error.message} Please try
          again.
        </p>
      )}
      {unfinished && (
        <ForfeitGame
          confirming={confirmingForfeit}
          disabled={disabled}
          pending={forfeit.isPending}
          onConfirmationChange={setConfirmingForfeit}
          onConfirm={forfeitGame}
        />
      )}
      {settingUp ? (
        <FleetEditor
          initialShips={game.playerShips}
          isSaving={save.isPending}
          confirmationDisabled={gameplayDisabled}
          saveError={save.error?.message}
          onConfirm={confirmFleet}
        />
      ) : (
        <Battle
          game={game}
          disabled={gameplayDisabled}
          checkingState={isFetching}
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
