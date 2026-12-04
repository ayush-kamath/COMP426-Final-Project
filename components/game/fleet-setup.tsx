"use client";

import Link from "next/link";
import type { ReactElement } from "react";
import { FleetBoard } from "@/components/game/fleet-board";
import { FleetEditor } from "@/components/game/fleet-editor";
import { Button } from "@/components/ui/button";
import { SHIP_LENGTHS, type ShipPlacement } from "@/server/models/game";
import { api, type RouterOutputs } from "@/utils/trpc/api";

type FleetSetupProps = {
  initialGame: RouterOutputs["games"]["getGame"];
};

type SavedFleetProps = {
  ships: ShipPlacement[];
};

function SavedFleet({ ships }: SavedFleetProps): ReactElement {
  const occupiedSquares = ships.reduce(
    (total, ship) => total + SHIP_LENGTHS[ship.type],
    0,
  );

  return (
    <section
      className="space-y-5 rounded-lg border p-4 sm:p-6"
      aria-label="Saved fleet"
    >
      <p role="status" className="font-medium text-teal-800">
        All five ships are deployed.
      </p>
      <FleetBoard ships={ships} />
      <p className="text-muted-foreground text-center text-sm">
        {ships.length} ships · {occupiedSquares} occupied squares
      </p>
      <Button asChild variant="outline">
        <Link href="/">Back to home</Link>
      </Button>
    </section>
  );
}

export function FleetSetup({ initialGame }: FleetSetupProps): ReactElement {
  const utils = api.useUtils();
  const input = { gameId: initialGame.gameId };
  const game = api.games.getGame.useQuery(input, {
    initialData: initialGame,
    retry: false,
  });
  const save = api.games.setShips.useMutation({
    onSuccess(_, variables) {
      utils.games.getGame.setData(input, (current) => {
        if (!current) return current;
        return { ...current, status: "active", playerShips: variables.ships };
      });
      void utils.games.getGames.invalidate();
    },
    async onError() {
      // A lost response can follow a successful save. Recover before allowing a retry.
      await game.refetch();
    },
  });
  const readOnly = game.data.status !== "setup";

  function confirmFleet(ships: ShipPlacement[]): void {
    save.mutate({ ...input, ships });
  }

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <p className="font-mono text-xs tracking-widest text-sky-800 uppercase">
          {game.data.difficulty} opponent · 10 × 10 waters
        </p>
        <h1 className="text-3xl font-semibold tracking-tight">
          {readOnly ? "Fleet deployed" : "Arrange your fleet"}
        </h1>
        <p className="text-muted-foreground max-w-xl text-sm">
          {readOnly
            ? "Your ships are saved for this game. You can return to this fleet from your home page."
            : "Choose a ship and its direction, then select its starting square. Ships can touch, but cannot overlap."}
        </p>
      </header>
      {readOnly ? (
        <SavedFleet ships={game.data.playerShips} />
      ) : (
        <FleetEditor
          initialShips={initialGame.playerShips}
          isSaving={save.isPending}
          confirmationDisabled={game.isError}
          saveError={save.error?.message}
          onConfirm={confirmFleet}
        />
      )}
      {game.isError && (
        <div className="flex flex-wrap items-center gap-3">
          <p role="alert" className="text-destructive text-sm">
            Could not check the latest game state. Refresh it before confirming.
          </p>
          <Button
            variant="outline"
            size="sm"
            disabled={game.isFetching}
            onClick={() => void game.refetch()}
          >
            Refresh game
          </Button>
        </div>
      )}
    </div>
  );
}
