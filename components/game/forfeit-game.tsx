"use client";

import type { ReactElement } from "react";
import { Button } from "@/components/ui/button";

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
            <p>This ends the game and awards 0 points.</p>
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
