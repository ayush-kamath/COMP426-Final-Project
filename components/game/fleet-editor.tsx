"use client";

import { useCallback, useEffect, useState, type ReactElement } from "react";
import { FleetBoard } from "@/components/game/fleet-board";
import { Button } from "@/components/ui/button";
import {
  cellLabel,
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
  saveFailed: boolean;
  onConfirm: (ships: ShipPlacement[]) => void;
};

export function FleetEditor({
  initialShips,
  isSaving,
  confirmationDisabled,
  saveFailed,
  onConfirm,
}: FleetEditorProps): ReactElement {
  const [ships, setShips] = useState(initialShips);
  const [selected, setSelected] = useState<ShipPlacement["type"] | null>(
    "carrier",
  );
  const [orientation, setOrientation] =
    useState<ShipPlacement["orientation"]>("horizontal");
  const [cursor, setCursor] = useState<Cell | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [error, setError] = useState<string | null>(null);
  const otherShips = ships.filter((ship) => ship.type !== selected);
  const preview =
    selected && cursor ? { type: selected, ...cursor, orientation } : null;
  const previewError = preview
    ? fleetPositionError([...otherShips, preview])
    : undefined;
  const fleetIsComplete = !placementError(ships);

  function previewPlacement(cell: Cell | null): void {
    setCursor(cell);
    if (cell) setError(null);
  }

  function selectShip(type: ShipPlacement["type"]): void {
    setSelected(type);
    setCursor(null);
    setError(null);
    const existing = ships.find((ship) => ship.type === type);
    if (existing) setOrientation(existing.orientation);
    setAnnouncement(`Selected ${SHIP_NAMES[type]}.`);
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
    setAnnouncement(`${SHIP_NAMES[selected]} placed.`);
  }

  function randomizeFleet(): void {
    setShips(generateFleet());
    setSelected(null);
    setCursor(null);
    setError(null);
    setAnnouncement("Fleet randomized.");
  }

  function resetFleet(): void {
    setShips([]);
    setSelected("carrier");
    setOrientation("horizontal");
    setCursor(null);
    setError(null);
    setAnnouncement("Fleet cleared.");
  }

  const rotateShip = useCallback((): void => {
    setOrientation((current) =>
      current === "horizontal" ? "vertical" : "horizontal",
    );
    setError(null);
  }, []);

  useEffect(() => {
    function handleSpace(event: KeyboardEvent): void {
      if (
        event.code !== "Space" ||
        event.defaultPrevented ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        isSaving ||
        !selected
      )
        return;
      const target = event.target;
      if (target instanceof HTMLElement) {
        if (
          target.isContentEditable ||
          target.closest("input, textarea, select")
        )
          return;
        const control = target.closest(
          "button, a, [role='button'], [role='link']",
        );
        if (
          control &&
          !control.matches(
            "[data-cell], [data-ship-choice][aria-pressed='true']",
          )
        )
          return;
      }
      // Space rotates instead of scrolling or activating a placement cell.
      event.preventDefault();
      if (!event.repeat) rotateShip();
    }
    window.addEventListener("keydown", handleSpace);
    return () => window.removeEventListener("keydown", handleSpace);
  }, [isSaving, selected, rotateShip]);

  function confirmFleet(): void {
    setError(null);
    onConfirm(ships);
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[19rem_minmax(0,1fr)]">
      <section
        aria-labelledby="fleet-heading"
        className="bg-card space-y-4 rounded-lg border p-3 sm:p-5"
        aria-busy={isSaving}
      >
        <div className="flex items-baseline justify-between">
          <h2 id="fleet-heading" className="font-semibold">
            Your ships
          </h2>
          <span className="text-muted-foreground text-sm">
            {ships.length} / {SHIP_ORDER.length} placed
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2 lg:grid-cols-1">
          {SHIP_ORDER.map((type) => {
            const placed = ships.find((ship) => ship.type === type);
            return (
              <button
                key={type}
                type="button"
                data-ship-choice
                aria-pressed={selected === type}
                disabled={isSaving}
                onClick={() => selectShip(type)}
                className={cn(
                  "focus-visible:outline-ring flex flex-wrap items-center justify-between gap-x-2 gap-y-1 rounded-md border p-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50",
                  selected === type && "border-ring bg-accent",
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
                {placed && (
                  <span className="text-muted-foreground font-mono text-xs">
                    {cellLabel(placed)} {placed.orientation}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <div className="grid grid-cols-[1.35fr_1fr] gap-2">
          <Button
            type="button"
            variant="outline"
            className="min-w-0 px-3 sm:px-3"
            disabled={isSaving}
            onClick={randomizeFleet}
          >
            Randomize fleet
          </Button>
          <Button
            type="button"
            variant="outline"
            className="min-w-0 px-3 sm:px-3"
            disabled={isSaving || ships.length === 0}
            onClick={resetFleet}
          >
            Clear fleet
          </Button>
        </div>
      </section>
      <section
        aria-labelledby="board-heading"
        className="bg-card space-y-4 rounded-lg border p-3 sm:p-5"
        aria-busy={isSaving}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="board-heading" className="font-semibold">
              Your waters
            </h2>
            {selected && (
              <p
                className="text-ship-selection motion-safe:animate-ship-selection flex flex-wrap gap-x-3 text-sm font-bold"
                aria-live="polite"
                aria-atomic="true"
              >
                <span>{SHIP_NAMES[selected]}</span>
                <span className="capitalize">{orientation}</span>
              </p>
            )}
            <p className="text-muted-foreground text-sm font-bold">
              Press Space to rotate the selected ship.
            </p>
          </div>
        </div>
        <FleetBoard
          ships={ships}
          interaction={{
            mode: "placement",
            selected,
            preview,
            invalidPreview: !!previewError,
            disabled: isSaving,
            onPreview: previewPlacement,
            onSelect: placeShip,
          }}
        />
        <p
          className={
            previewError && !error ? "text-destructive text-sm" : "sr-only"
          }
          role="status"
        >
          {error ? "" : (previewError ?? announcement)}
        </p>
        {error && (
          <p role="alert" className="text-destructive text-sm">
            {error}
          </p>
        )}
        {saveFailed && (
          <p role="alert" className="text-destructive text-sm">
            Couldn’t confirm your fleet. Your placements are here.
          </p>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
          {!fleetIsComplete && (
            <p className="text-muted-foreground text-xs">
              Place all {SHIP_ORDER.length} ships to confirm.
            </p>
          )}
          <Button
            type="button"
            className="ml-auto"
            disabled={isSaving || !fleetIsComplete || confirmationDisabled}
            onClick={confirmFleet}
          >
            {isSaving ? "Confirming fleet…" : "Confirm fleet"}
          </Button>
        </div>
      </section>
    </div>
  );
}
