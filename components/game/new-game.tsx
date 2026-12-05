"use client";

import { useState, type ReactElement, type SubmitEvent } from "react";
import { useCreateGame } from "@/components/game/use-create-game";
import { Button } from "@/components/ui/button";
import { SCORING } from "@/server/game/rules";
import type { Difficulty } from "@/server/models/game";

const DIFFICULTIES = [
  { value: "easy", description: "A relaxed opponent that fires at random." },
  { value: "hard", description: "An opponent that follows up on its hits." },
] as const;

export function NewGame(): ReactElement {
  const [difficulty, setDifficulty] = useState<Difficulty>("easy");
  const { mutation: createGame, isCreating } = useCreateGame();

  function handleSubmit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (!isCreating) createGame.mutate({ difficulty });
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
        <form
          onSubmit={handleSubmit}
          className="space-y-4"
          aria-busy={isCreating}
        >
          <fieldset disabled={isCreating} className="space-y-3">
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
          <p className="text-muted-foreground text-sm">
            Winning adds {SCORING.efficiencyPerUntriedCell} points for each
            untried square. Every extra guess reduces that bonus by{" "}
            {SCORING.efficiencyPerUntriedCell} points.
          </p>
          {createGame.error && (
            <p role="alert" className="text-destructive text-sm">
              Could not create your game. {createGame.error.message} Please try
              again.
            </p>
          )}
          <Button type="submit" disabled={isCreating}>
            {isCreating ? "Creating game…" : "Arrange fleet"}
          </Button>
        </form>
      </section>
    </div>
  );
}
