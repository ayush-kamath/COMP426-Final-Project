"use client";

import type { ReactElement } from "react";
import { Button } from "@/components/ui/button";
import { SCORING } from "@/server/game/rules";

type ForfeitGameProps = {
  confirming: boolean;
  disabled: boolean;
  pending: boolean;
  onConfirmationChange: (confirming: boolean) => void;
  onConfirm: () => void;
};

export function ForfeitGame({
  confirming,
  disabled,
  pending,
  onConfirmationChange,
  onConfirm,
}: ForfeitGameProps): ReactElement {
  return (
    <section
      aria-label="Forfeit game"
      className={
        confirming
          ? "bg-background w-full max-w-sm space-y-3 rounded-md border p-4"
          : undefined
      }
    >
      {confirming ? (
        <>
          <div className="space-y-1 text-sm">
            <p className="font-semibold">Forfeit this game?</p>
            <p>
              You’ll lose up to {SCORING.forfeitPenalty} points. Your total
              score will not go below 0.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button
              type="button"
              variant="destructive"
              disabled={disabled}
              onClick={onConfirm}
            >
              {pending ? "Forfeiting…" : "Confirm forfeit"}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={disabled}
              onClick={() => onConfirmationChange(false)}
            >
              Keep playing
            </Button>
          </div>
        </>
      ) : (
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled}
          onClick={() => onConfirmationChange(true)}
        >
          Forfeit game
        </Button>
      )}
    </section>
  );
}
