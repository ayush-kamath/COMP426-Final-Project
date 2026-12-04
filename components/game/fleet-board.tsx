"use client";

import { useState, type KeyboardEvent, type ReactElement } from "react";
import { cellKey, shipCells, sunkShips } from "@/server/game/rules";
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
  label?: string;
  interaction?: BoardInteraction;
};

export function FleetBoard({
  ships,
  attacks = [],
  label = "Your fleet",
  interaction,
}: FleetBoardProps): ReactElement {
  const [focused, setFocused] = useState(0);
  const placement = interaction?.mode === "placement" ? interaction : undefined;
  const targeting = interaction?.mode === "attack" ? interaction : undefined;
  const preview = placement?.preview;
  const invalidPreview = placement?.invalidPreview ?? false;
  const occupied = new Map(
    ships.flatMap((ship) =>
      shipCells(ship).map((cell) => [cellKey(cell), ship.type] as const),
    ),
  );
  const previewCells = new Set(preview ? shipCells(preview).map(cellKey) : []);
  const attacked = new Map(attacks.map((attack) => [cellKey(attack), attack]));
  const destroyedCells = new Set(
    sunkShips(ships, attacks).flatMap(shipCells).map(cellKey),
  );
  const latestAttack = attacks.at(-1);
  const latestAttackKey = latestAttack && cellKey(latestAttack);

  let instructions = "Ship positions and recorded attacks.";
  if (placement) {
    instructions =
      "Use arrow keys to move and Enter or Space to place the selected ship.";
  } else if (targeting) {
    instructions =
      "Use arrow keys to move and Enter or Space to attack an untried square.";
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
              const cell = { row, col };
              const key = cellKey(cell);
              const ship = occupied.get(key);
              const attack = attacked.get(key);
              const destroyed = destroyedCells.has(key) || attack?.sunk;
              const isPreview = previewCells.has(key);
              const attackDisabled =
                targeting && (targeting.disabled || Boolean(attack));
              const index = row * BOARD_SIZE + col;
              let label = `${String.fromCharCode(65 + row)}${col + 1}, ${ship ? SHIP_NAMES[ship] : "water"}`;
              let marker = ship ? "●" : "";
              if (isPreview) {
                label += `, ${invalidPreview ? "invalid" : "valid"} placement preview`;
                marker = invalidPreview ? "×" : "+";
              }
              if (attack) {
                label += `, ${attack.result}${destroyed ? ", ship sunk" : ""}`;
                if (attack.result === "miss") marker = "·";
                else marker = destroyed ? "◆" : "×";
              } else if (targeting) {
                label += ", untried";
              }
              const contents = <span aria-hidden="true">{marker}</span>;
              const cellClassName = cn(
                "flex aspect-square w-full items-center justify-center border border-sky-200 bg-sky-50 text-xs sm:text-sm",
                ship && "border-sky-800 bg-sky-700 text-white",
                ship && ship === placement?.selected && "bg-sky-900",
                isPreview && "border-teal-600 bg-teal-100 text-teal-900",
                isPreview &&
                  invalidPreview &&
                  "border-rose-600 bg-rose-100 text-rose-800",
                attack?.result === "miss" &&
                  "border-slate-300 bg-slate-100 text-xl font-bold text-slate-600",
                attack?.result === "hit" &&
                  "border-rose-500 bg-rose-100 font-bold text-rose-900",
                destroyed && "border-rose-900 bg-rose-800 text-white",
                key === latestAttackKey && "ring-2 ring-inset ring-slate-900",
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
                      disabled={placement?.disabled}
                      aria-disabled={attackDisabled}
                      tabIndex={focused === index ? 0 : -1}
                      onMouseEnter={() => placement?.onPreview(cell)}
                      onFocus={() => {
                        setFocused(index);
                        placement?.onPreview(cell);
                      }}
                      onBlur={() => placement?.onPreview(null)}
                      onKeyDown={(event) => moveFocus(event, row, col)}
                      onClick={() => {
                        if (!interaction.disabled && !attackDisabled) {
                          interaction.onSelect(cell);
                        }
                      }}
                      className={cn(
                        cellClassName,
                        "cursor-crosshair outline-none focus-visible:relative focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-sky-950 focus-visible:ring-offset-1 disabled:cursor-wait",
                        targeting && "aria-disabled:cursor-default",
                        targeting &&
                          !attack &&
                          (targeting.disabled
                            ? "opacity-60"
                            : "hover:bg-sky-200"),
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
