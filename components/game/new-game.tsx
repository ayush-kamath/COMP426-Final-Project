"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AccountGate } from "@/components/auth/account-gate";
import { Button } from "@/components/ui/button";
import { Notice, Panel } from "@/components/ui/panel";
import { DifficultySelect } from "@/components/game/difficulty-select";
import type { Difficulty } from "@/server/models/game";
import { api } from "@/utils/trpc/api";

export function NewGame() {
  return (
    <AccountGate>
      <NewGameForm />
    </AccountGate>
  );
}

function NewGameForm() {
  const [difficulty, setDifficulty] = useState<Difficulty>("easy");
  const router = useRouter();
  const utils = api.useUtils();
  const create = api.games.createGame.useMutation({
    onSuccess: async ({ gameId }) => {
      await utils.games.getGames.invalidate();
      router.push(`/games/${gameId}`);
    },
  });
  return (
    <Panel
      title="New game"
      description="Choose your opponent, then place your fleet."
    >
      <div className="stack">
        <DifficultySelect
          value={difficulty}
          onChange={setDifficulty}
          disabled={create.isPending}
        />
        {create.error && <Notice error>{create.error.message}</Notice>}
        <Button
          onClick={() => create.mutate({ difficulty })}
          disabled={create.isPending}
        >
          {create.isPending ? "Creating game…" : "Set up fleet"}
        </Button>
      </div>
    </Panel>
  );
}
