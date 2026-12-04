"use client";

import { useState, type KeyboardEvent, type ReactElement } from "react";
import { cellKey, shipCells } from "@/server/game/rules";
import {
  BOARD_SIZE,
  SHIP_NAMES,
  type Cell,
  type ShipPlacement,
} from "@/server/models/game";
import { cn } from "@/utils/cn";

const AXIS = Array.from({ length: BOARD_SIZE }, (_, index) => index);

type BoardInteraction = {
  selected: ShipPlacement["type"] | null;
  preview: ShipPlacement | null;
  invalidPreview: boolean;
  disabled: boolean;
  onPreview: (cell: Cell | null) => void;
  onPlace: (cell: Cell) => void;
};

type FleetBoardProps = {
  ships: ShipPlacement[];
  interaction?: BoardInteraction;
};

export function FleetBoard({
  ships,
  interaction,
}: FleetBoardProps): ReactElement {
  const [focused, setFocused] = useState(0);
  const selected = interaction?.selected ?? null;
  const preview = interaction?.preview ?? null;
  const invalidPreview = interaction?.invalidPreview ?? false;
  const occupied = new Map(
    ships.flatMap((ship) =>
      shipCells(ship).map((cell) => [cellKey(cell), ship.type] as const),
    ),
  );
  const previewCells = new Set(preview ? shipCells(preview).map(cellKey) : []);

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
      onMouseLeave={() => interaction?.onPreview(null)}
    >
      <caption className="sr-only">
        Your fleet. Rows A to J, columns 1 to 10.{" "}
        {interaction
          ? "Use arrow keys to move and Enter or Space to place the selected ship."
          : "Saved ship positions."}
      </caption>
      <thead>
        <tr>
          <td className="w-6" />
          {AXIS.map((col) => (
            <th
              key={col}
              scope="col"
              className="pb-2 font-mono text-xs font-normal text-slate-500"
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
              className="pr-2 font-mono text-xs font-normal text-slate-500"
            >
              {String.fromCharCode(65 + row)}
            </th>
            {AXIS.map((col) => {
              const key = cellKey({ row, col });
              const ship = occupied.get(key);
              const isPreview = previewCells.has(key);
              const index = row * BOARD_SIZE + col;
              let label = `${String.fromCharCode(65 + row)}${col + 1}, ${ship ? SHIP_NAMES[ship] : "water"}`;
              let marker = ship ? "●" : "";
              if (isPreview) {
                label += `, ${invalidPreview ? "invalid" : "valid"} placement preview`;
                marker = invalidPreview ? "×" : "+";
              }
              const contents = <span aria-hidden="true">{marker}</span>;
              const cellClassName = cn(
                "flex aspect-square w-full items-center justify-center border border-sky-200 bg-sky-50 text-xs sm:text-sm",
                ship && "border-sky-800 bg-sky-700 text-white",
                ship === selected && "bg-sky-900",
                isPreview && "border-teal-600 bg-teal-100 text-teal-900",
                isPreview &&
                  invalidPreview &&
                  "border-rose-600 bg-rose-100 text-rose-800",
              );
              return (
                <td
                  key={col}
                  className="p-0"
                  aria-label={interaction ? undefined : label}
                >
                  {interaction ? (
                    <button
                      type="button"
                      data-cell={index}
                      aria-label={label}
                      disabled={interaction.disabled}
                      tabIndex={focused === index ? 0 : -1}
                      onMouseEnter={() => interaction.onPreview({ row, col })}
                      onFocus={() => {
                        setFocused(index);
                        interaction.onPreview({ row, col });
                      }}
                      onBlur={() => interaction.onPreview(null)}
                      onKeyDown={(event) => moveFocus(event, row, col)}
                      onClick={() => interaction.onPlace({ row, col })}
                      className={cn(
                        cellClassName,
                        "cursor-crosshair outline-none focus-visible:relative focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-sky-950 focus-visible:ring-offset-1 disabled:cursor-wait",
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
