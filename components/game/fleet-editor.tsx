"use client";

import { useState, type ReactElement } from "react";
import { FleetBoard } from "@/components/game/fleet-board";
import { Button } from "@/components/ui/button";
import {
  fleetPositionError,
  generateFleet,
  placementError,
} from "@/server/game/rules";
import {
  SHIP_LENGTHS,
  SHIP_NAMES,
  ShipTypeSchema,
  type Cell,
  type ShipPlacement,
} from "@/server/models/game";
import { cn } from "@/utils/cn";

const SHIP_ORDER = [...ShipTypeSchema.options].sort(
  (first, second) => SHIP_LENGTHS[second] - SHIP_LENGTHS[first],
);

type FleetEditorProps = {
  initialShips: ShipPlacement[];
  isSaving: boolean;
  confirmationDisabled: boolean;
  saveError?: string;
  onConfirm: (ships: ShipPlacement[]) => void;
};

export function FleetEditor({
  initialShips,
  isSaving,
  confirmationDisabled,
  saveError,
  onConfirm,
}: FleetEditorProps): ReactElement {
  const [ships, setShips] = useState(initialShips);
  const [selected, setSelected] = useState<ShipPlacement["type"] | null>(
    "carrier",
  );
  const [orientation, setOrientation] =
    useState<ShipPlacement["orientation"]>("horizontal");
  const [cursor, setCursor] = useState<Cell | null>(null);
  const [message, setMessage] = useState(
    "Select a starting square for your Carrier.",
  );
  const [error, setError] = useState<string | null>(null);
  const otherShips = ships.filter((ship) => ship.type !== selected);
  const preview =
    selected && cursor ? { type: selected, ...cursor, orientation } : null;
  const previewError = preview
    ? fleetPositionError([...otherShips, preview])
    : undefined;
  const fleetIsComplete = !placementError(ships);
  const occupiedSquares = ships.reduce(
    (total, ship) => total + SHIP_LENGTHS[ship.type],
    0,
  );

  function selectShip(type: ShipPlacement["type"]): void {
    setSelected(type);
    setCursor(null);
    setError(null);
    const existing = ships.find((ship) => ship.type === type);
    if (existing) setOrientation(existing.orientation);
    setMessage(
      `Select a starting square ${existing ? "to move" : "for"} your ${SHIP_NAMES[type]}.`,
    );
  }

  function placeShip(cell: Cell): void {
    if (!selected || isSaving) return;
    const nextShips = [...otherShips, { type: selected, ...cell, orientation }];
    const problem = fleetPositionError(nextShips);
    if (problem) {
      setError(problem);
      return;
    }
    setShips(nextShips);
    setError(null);
    setCursor(null);
    const nextType =
      SHIP_ORDER.find(
        (type) => !nextShips.some((ship) => ship.type === type),
      ) ?? null;
    setSelected(nextType);
    let instruction =
      "All five ships are placed. Confirm your fleet when ready.";
    if (nextType)
      instruction = `Select a starting square for your ${SHIP_NAMES[nextType]}.`;
    setMessage(`${SHIP_NAMES[selected]} placed. ${instruction}`);
  }

  function randomizeFleet(): void {
    setShips(generateFleet());
    setSelected(null);
    setCursor(null);
    setError(null);
    setMessage(
      "All five ships randomly placed. Select any ship to adjust it, or confirm your fleet.",
    );
  }

  function resetFleet(): void {
    setShips([]);
    setSelected("carrier");
    setOrientation("horizontal");
    setCursor(null);
    setError(null);
    setMessage("Fleet reset. Select a starting square for your Carrier.");
  }

  function rotateShip(): void {
    setOrientation((current) =>
      current === "horizontal" ? "vertical" : "horizontal",
    );
    setError(null);
  }

  function confirmFleet(): void {
    setError(null);
    onConfirm(ships);
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[17rem_minmax(0,1fr)]">
      <section
        aria-labelledby="fleet-heading"
        className="space-y-4"
        aria-busy={isSaving}
      >
        <div className="flex items-baseline justify-between">
          <h2 id="fleet-heading" className="font-semibold">
            Your ships
          </h2>
          <span className="text-muted-foreground text-sm">
            {ships.length} / 5 placed
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2 lg:grid-cols-1">
          {SHIP_ORDER.map((type) => {
            const placed = ships.find((ship) => ship.type === type);
            let position = "Unplaced";
            if (placed) {
              const direction = placed.orientation === "horizontal" ? "→" : "↓";
              position = `${String.fromCharCode(65 + placed.row)}${placed.col + 1} · ${direction}`;
            }
            return (
              <button
                key={type}
                type="button"
                aria-pressed={selected === type}
                disabled={isSaving}
                onClick={() => selectShip(type)}
                className={cn(
                  "flex items-center justify-between gap-3 rounded-md border p-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-sky-700 disabled:opacity-50",
                  selected === type && "border-sky-700 bg-sky-50",
                )}
              >
                <span>
                  <span className="block text-sm font-semibold">
                    {SHIP_NAMES[type]}
                  </span>
                  <span className="text-muted-foreground text-xs">
                    {SHIP_LENGTHS[type]}{" "}
                    {SHIP_LENGTHS[type] === 1 ? "square" : "squares"}
                  </span>
                </span>
                <span
                  className={cn(
                    "text-xs",
                    placed ? "text-teal-800" : "text-slate-500",
                  )}
                >
                  {position}
                </span>
              </button>
            );
          })}
        </div>
        <p className="text-muted-foreground text-xs">
          Select a placed ship to move it. Your fleet is saved when you confirm.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={isSaving}
            onClick={randomizeFleet}
          >
            Randomize
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={isSaving || ships.length === 0}
            onClick={resetFleet}
          >
            Reset
          </Button>
        </div>
      </section>
      <section
        aria-labelledby="board-heading"
        className="space-y-4 rounded-lg border p-3 sm:p-5"
        aria-busy={isSaving}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="board-heading" className="font-semibold">
              Your waters
            </h2>
            <p className="text-muted-foreground text-sm">
              {selected
                ? `${SHIP_NAMES[selected]} · ${orientation}`
                : "Fleet ready to confirm"}
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isSaving || !selected}
            onClick={rotateShip}
          >
            Rotate {orientation === "horizontal" ? "↓" : "→"}
          </Button>
        </div>
        <FleetBoard
          ships={ships}
          interaction={{
            mode: "placement",
            selected,
            preview,
            invalidPreview: !!previewError,
            disabled: isSaving,
            onPreview: setCursor,
            onSelect: placeShip,
          }}
        />
        <p
          className={cn(
            "min-h-10 text-sm",
            previewError ? "text-rose-800" : "text-muted-foreground",
          )}
          role="status"
        >
          {previewError ?? message}
        </p>
        {error && (
          <p role="alert" className="text-destructive text-sm">
            {error}
          </p>
        )}
        {saveError !== undefined && (
          <p role="alert" className="text-destructive text-sm">
            Could not confirm your fleet. {saveError} Your arrangement is still
            here; please try again.
          </p>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
          <p className="text-muted-foreground text-xs">
            {fleetIsComplete
              ? `5 ships · ${occupiedSquares} occupied squares · ready`
              : "Place all five ships to confirm."}
          </p>
          <Button
            type="button"
            disabled={isSaving || !fleetIsComplete || confirmationDisabled}
            onClick={confirmFleet}
          >
            {isSaving ? "Saving fleet…" : "Confirm fleet"}
          </Button>
        </div>
      </section>
    </div>
  );
}
