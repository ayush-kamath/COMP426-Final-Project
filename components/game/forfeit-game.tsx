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
      className="space-y-3 rounded-md border p-4"
    >
      {confirming ? (
        <>
          <p className="text-sm">
            Forfeit this game? It will end with 0 points awarded. You can also
            return home and resume later.
          </p>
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
          disabled={disabled}
          onClick={() => onConfirmationChange(true)}
        >
          Forfeit game
        </Button>
      )}
    </section>
  );
}
