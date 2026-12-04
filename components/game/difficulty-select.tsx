"use client";

import { useId } from "react";
import type { Difficulty } from "@/server/models/game";

export function DifficultySelect({
  value,
  onChange,
  disabled = false,
}: {
  value: Difficulty;
  onChange: (value: Difficulty) => void;
  disabled?: boolean;
}) {
  const name = useId();
  return (
    <fieldset className="difficulty-select" disabled={disabled}>
      <legend>Difficulty</legend>
      {(
        [
          {
            value: "easy",
            label: "Easy",
            description: "The computer guesses randomly.",
          },
          {
            value: "hard",
            label: "Hard",
            description: "The computer follows up on hits.",
          },
        ] as const
      ).map((option) => (
        <label key={option.value} className="difficulty-option">
          <input
            type="radio"
            name={name}
            value={option.value}
            checked={value === option.value}
            onChange={() => onChange(option.value)}
          />
          <span>
            <strong>{option.label}</strong>
            <small>{option.description}</small>
          </span>
        </label>
      ))}
    </fieldset>
  );
}
