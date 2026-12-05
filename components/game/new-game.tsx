"use client";

import { useState, type ReactElement, type SubmitEvent } from "react";
import { useCreateGame } from "@/components/game/use-create-game";
import { Button } from "@/components/ui/button";
import { SCORING } from "@/server/game/rules";
import type { Difficulty } from "@/server/models/game";

const DIFFICULTIES = [
  { value: "easy", description: "Fires at random" },
  { value: "hard", description: "Targets squares near hits" },
] as const;

export function NewGame(): ReactElement {
  const [difficulty, setDifficulty] = useState<Difficulty>("easy");
  const { mutation: createGame, isCreating } = useCreateGame();

  function handleSubmit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (!isCreating) createGame.mutate({ difficulty });
  }

  return (
    <section
      aria-labelledby="new-game"
      className="bg-card space-y-5 p-5 sm:p-8"
    >
      <h2 id="new-game" className="text-2xl font-semibold">
        New game
      </h2>
      <form
        onSubmit={handleSubmit}
        className="space-y-4"
        aria-busy={isCreating}
      >
        <fieldset disabled={isCreating} className="space-y-3">
          <legend className="text-sm font-medium">Difficulty</legend>
          <div className="grid gap-3 min-[360px]:grid-cols-2">
            {DIFFICULTIES.map(({ value, description }) => (
              <label
                key={value}
                className="has-checked:border-ring has-checked:bg-accent has-focus-visible:outline-ring grid cursor-pointer grid-cols-[auto_1fr] items-center gap-x-2 gap-y-1 rounded-md border p-3 has-focus-visible:outline-2 has-focus-visible:outline-offset-2"
              >
                <input
                  type="radio"
                  name="difficulty"
                  value={value}
                  checked={difficulty === value}
                  onChange={() => setDifficulty(value)}
                  className="accent-primary"
                />
                <span className="font-semibold capitalize">{value}</span>
                <span className="text-muted-foreground col-span-2 text-sm leading-snug">
                  {description}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <p className="text-muted-foreground text-sm">
          A win earns {SCORING.efficiencyPerUntriedCell} extra points per
          untried square.
        </p>
        {createGame.error && (
          <p role="alert" className="text-destructive text-sm">
            Couldn’t start a game. Try Arrange fleet again.
          </p>
        )}
        <Button
          type="submit"
          disabled={isCreating}
          className="w-full sm:w-auto"
        >
          {isCreating ? "Creating game…" : "Arrange fleet"}
        </Button>
      </form>
    </section>
  );
}
