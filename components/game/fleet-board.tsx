"use client";

import Image from "next/image";
import { useState, type KeyboardEvent, type ReactElement } from "react";
import { SHIP_SPRITES } from "@/components/game/ship-sprites";
import { cellKey, cellLabel, shipCells, sunkShips } from "@/server/game/rules";
import {
  BOARD_SIZE,
  SHIP_NAMES,
  type Attack,
  type Cell,
  type ShipPlacement,
} from "@/server/models/game";
import { cn } from "@/utils/cn";

const AXIS = Array.from({ length: BOARD_SIZE }, (_, index) => index);

type BoardInteraction = {
  disabled: boolean;
  onSelect: (cell: Cell) => void;
} & (
  | {
      mode: "placement";
      selected: ShipPlacement["type"] | null;
      preview: ShipPlacement | null;
      invalidPreview: boolean;
      onPreview: (cell: Cell | null) => void;
    }
  | { mode: "attack" }
);

type FleetBoardProps = {
  ships: ShipPlacement[];
  attacks?: Attack[];
  highlightLatestShot?: boolean;
  label?: string;
  interaction?: BoardInteraction;
};

function shipSegments(ship: ShipPlacement) {
  return shipCells(ship).map(
    (cell, index) =>
      [cellKey(cell), { ship, image: SHIP_SPRITES[ship.type][index] }] as const,
  );
}

export function FleetBoard({
  ships,
  attacks = [],
  highlightLatestShot = true,
  label = "Your fleet",
  interaction,
}: FleetBoardProps): ReactElement {
  const [focused, setFocused] = useState(0);
  const placement = interaction?.mode === "placement" ? interaction : undefined;
  const targeting = interaction?.mode === "attack" ? interaction : undefined;
  const preview = placement?.preview;
  const invalidPreview = placement?.invalidPreview ?? false;
  const occupied = new Map(ships.flatMap(shipSegments));
  const previewSegments = new Map(preview ? shipSegments(preview) : []);
  const attacked = new Map(attacks.map((attack) => [cellKey(attack), attack]));
  const destroyedCells = new Set(
    sunkShips(ships, attacks).flatMap(shipCells).map(cellKey),
  );
  const latestAttack = highlightLatestShot ? attacks.at(-1) : undefined;
  const latestAttackKey = latestAttack && cellKey(latestAttack);
  const fleetVisible = placement !== undefined || ships.length > 0;

  let instructions = "";
  if (placement) {
    instructions =
      "Move with the arrow keys. Press Space to rotate and Enter to place the ship.";
  } else if (targeting) {
    instructions = "Move with the arrow keys. Press Enter or Space to fire.";
  }

  function moveFocus(
    event: KeyboardEvent<HTMLButtonElement>,
    row: number,
    col: number,
  ): void {
    let nextRow = row;
    let nextCol = col;
    switch (event.key) {
      case "ArrowUp":
        nextRow = Math.max(0, row - 1);
        break;
      case "ArrowDown":
        nextRow = Math.min(BOARD_SIZE - 1, row + 1);
        break;
      case "ArrowLeft":
        nextCol = Math.max(0, col - 1);
        break;
      case "ArrowRight":
        nextCol = Math.min(BOARD_SIZE - 1, col + 1);
        break;
      case "Home":
        nextCol = 0;
        break;
      case "End":
        nextCol = BOARD_SIZE - 1;
        break;
      default:
        return;
    }
    event.preventDefault();
    event.currentTarget
      .closest("table")
      ?.querySelector<HTMLButtonElement>(
        `[data-cell="${nextRow * BOARD_SIZE + nextCol}"]`,
      )
      ?.focus();
  }

  return (
    <table
      className="mx-auto w-full max-w-[30rem] table-fixed border-separate border-spacing-0 text-center"
      onMouseLeave={() => placement?.onPreview(null)}
    >
      <caption className="sr-only">
        {label}. Rows A to J, columns 1 to 10. {instructions}
      </caption>
      <thead>
        <tr>
          <td className="w-6" />
          {AXIS.map((col) => (
            <th
              key={col}
              scope="col"
              className="text-muted-foreground pb-2 font-mono text-xs font-normal"
            >
              {col + 1}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {AXIS.map((row) => (
          <tr key={row}>
            <th
              scope="row"
              className="text-muted-foreground pr-2 font-mono text-xs font-normal"
            >
              {String.fromCharCode(65 + row)}
            </th>
            {AXIS.map((col) => {
              const cell = { row, col };
              const key = cellKey(cell);
              const placedSegment = occupied.get(key);
              const ship = placedSegment?.ship.type;
              const previewSegment = previewSegments.get(key);
              const isPreview = previewSegment !== undefined;
              const segment = invalidPreview
                ? placedSegment
                : (previewSegment ?? placedSegment);
              const attack = attacked.get(key);
              const destroyed = destroyedCells.has(key) || attack?.sunk;
              const canSelect =
                !interaction?.disabled && !(targeting && attack);
              const index = row * BOARD_SIZE + col;
              const description = [cellLabel(cell)];
              if (ship) description.push(SHIP_NAMES[ship]);
              else if (fleetVisible) description.push("water");
              if (isPreview) {
                description.push(
                  invalidPreview ? "cannot place here" : "can place here",
                );
              }
              if (attack) {
                description.push(destroyed ? "ship sunk" : attack.result);
              } else if (targeting) {
                description.push("untried");
              }
              if (key === latestAttackKey) description.push("latest shot");
              const label = description.join(", ");
              const contents = (
                <>
                  {segment && (
                    <Image
                      src={segment.image}
                      alt=""
                      fill
                      sizes="3rem"
                      draggable={false}
                      className={cn(
                        "pointer-events-none select-none",
                        // Overlap rotated slices slightly to cover subpixel seams.
                        segment.ship.orientation === "vertical" &&
                          "scale-x-105 rotate-90",
                        segment === previewSegment && "opacity-55",
                      )}
                    />
                  )}
                  {attack?.result === "hit" && (
                    <span
                      aria-hidden="true"
                      className="relative text-xl/none font-bold text-red-400 [-webkit-text-stroke:0.5px_var(--color-red-800)] sm:text-2xl/none"
                    >
                      ×
                    </span>
                  )}
                  {attack?.result === "miss" && (
                    <span
                      aria-hidden="true"
                      className="text-muted-foreground relative text-[9px]/none font-medium whitespace-nowrap sm:text-xs/none"
                    >
                      miss
                    </span>
                  )}
                  {isPreview && invalidPreview && !attack && (
                    <span
                      aria-hidden="true"
                      className={cn(
                        "relative",
                        segment &&
                          "bg-card text-destructive grid size-2/3 place-items-center rounded-sm font-bold",
                      )}
                    >
                      ×
                    </span>
                  )}
                </>
              );
              const cellClassName = cn(
                "absolute inset-0 flex w-full items-center justify-center border-border bg-background text-xs before:pointer-events-none before:absolute before:inset-0 before:border before:border-inherit sm:text-sm",
                ship &&
                  ship === placement?.selected &&
                  "border-input bg-secondary",
                isPreview && "border-input bg-accent",
                isPreview &&
                  invalidPreview &&
                  "border-destructive/65 bg-destructive/10 text-destructive",
                key === latestAttackKey &&
                  "after:pointer-events-none after:absolute after:inset-0 after:ring-2 after:ring-ring after:ring-inset",
              );
              return (
                <td
                  key={col}
                  className="relative p-0 before:block before:aspect-square"
                  aria-label={interaction ? undefined : label}
                >
                  {interaction ? (
                    <button
                      type="button"
                      data-cell={index}
                      aria-label={label}
                      disabled={placement?.disabled}
                      aria-disabled={targeting && !canSelect}
                      tabIndex={focused === index ? 0 : -1}
                      onMouseEnter={() => placement?.onPreview(cell)}
                      onFocus={() => {
                        setFocused(index);
                        placement?.onPreview(cell);
                      }}
                      onBlur={() => placement?.onPreview(null)}
                      onKeyDown={(event) => moveFocus(event, row, col)}
                      onClick={() => {
                        if (canSelect) interaction.onSelect(cell);
                      }}
                      className={cn(
                        cellClassName,
                        "focus-visible:ring-ring cursor-crosshair outline-none focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-offset-1 disabled:cursor-wait",
                        targeting && "aria-disabled:cursor-default",
                        targeting &&
                          !attack &&
                          (targeting.disabled
                            ? "opacity-60"
                            : "hover:bg-accent"),
                      )}
                    >
                      {contents}
                    </button>
                  ) : (
                    <span className={cellClassName}>{contents}</span>
                  )}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
