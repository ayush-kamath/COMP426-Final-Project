"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useState,
  useTransition,
  type ReactElement,
  type SubmitEvent,
} from "react";
import { Button } from "@/components/ui/button";
import type { Difficulty } from "@/server/models/game";
import { api } from "@/utils/trpc/api";

const DIFFICULTIES = [
  { value: "easy", description: "A relaxed opponent that fires at random." },
  { value: "hard", description: "An opponent that follows up on its hits." },
] as const;

function UnfinishedGames(): ReactElement {
  const games = api.games.getGames.useQuery();

  if (games.isPending) {
    return (
      <p role="status" className="text-muted-foreground text-sm">
        Loading games…
      </p>
    );
  }
  if (games.isError) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <p role="alert" className="text-destructive text-sm">
          Could not load your games.
        </p>
        <Button
          variant="outline"
          size="sm"
          onClick={() => void games.refetch()}
        >
          Try again
        </Button>
      </div>
    );
  }

  const unfinished = games.data.games.filter(
    (game) => game.status === "setup" || game.status === "active",
  );
  if (unfinished.length === 0) {
    return (
      <p className="text-muted-foreground text-sm">
        Your next game starts with a fleet of five ships.
      </p>
    );
  }

  return (
    <ul className="divide-y rounded-md border">
      {unfinished.map((game) => {
        const needsSetup = game.status === "setup";
        return (
          <li
            key={game.gameId}
            className="flex items-center justify-between gap-4 p-4"
          >
            <div>
              <p className="font-medium capitalize">
                {game.difficulty} opponent
              </p>
              <p className="text-muted-foreground text-sm">
                {needsSetup ? "Fleet not confirmed" : "Battle in progress"}
              </p>
            </div>
            <Button asChild variant="outline" size="sm">
              <Link href={`/games/${game.gameId}`}>
                {needsSetup ? "Arrange fleet" : "Resume battle"}
              </Link>
            </Button>
          </li>
        );
      })}
    </ul>
  );
}

export function NewGame(): ReactElement {
  const router = useRouter();
  const utils = api.useUtils();
  const [difficulty, setDifficulty] = useState<Difficulty>("easy");
  const [navigating, startTransition] = useTransition();
  const createGame = api.games.createGame.useMutation({
    onSuccess(game) {
      void utils.games.getGames.invalidate();
      startTransition(() => router.push(`/games/${game.gameId}`));
    },
  });
  const busy = createGame.isPending || navigating;

  function handleSubmit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (!busy) createGame.mutate({ difficulty });
  }

  return (
    <div className="space-y-8">
      <section
        aria-labelledby="new-game"
        className="space-y-5 rounded-lg border p-5"
      >
        <div>
          <h2 id="new-game" className="text-xl font-semibold">
            New game
          </h2>
          <p className="text-muted-foreground mt-1 text-sm">
            Choose your opponent, then arrange your fleet.
          </p>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4" aria-busy={busy}>
          <fieldset disabled={busy} className="space-y-3">
            <legend className="text-sm font-medium">Difficulty</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              {DIFFICULTIES.map(({ value, description }) => (
                <label
                  key={value}
                  className="flex cursor-pointer items-start gap-3 rounded-md border p-4 has-checked:border-sky-700 has-checked:bg-sky-50 has-focus-visible:ring-2 has-focus-visible:ring-sky-700"
                >
                  <input
                    type="radio"
                    name="difficulty"
                    value={value}
                    checked={difficulty === value}
                    onChange={() => setDifficulty(value)}
                    className="mt-1 accent-sky-700"
                  />
                  <span>
                    <span className="block font-semibold capitalize">
                      {value}
                    </span>
                    <span className="text-muted-foreground mt-1 block text-sm">
                      {description}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          {createGame.error && (
            <p role="alert" className="text-destructive text-sm">
              Could not create your game. {createGame.error.message} Please try
              again.
            </p>
          )}
          <Button type="submit" disabled={busy}>
            {busy ? "Creating game…" : "Arrange fleet"}
          </Button>
        </form>
      </section>
      <section aria-labelledby="unfinished-games" className="space-y-3">
        <h2 id="unfinished-games" className="text-lg font-semibold">
          Your unfinished games
        </h2>
        <UnfinishedGames />
      </section>
    </div>
  );
}
