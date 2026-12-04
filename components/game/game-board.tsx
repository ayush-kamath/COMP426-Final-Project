"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import {
  BOARD_SIZE,
  type Attack,
  type Cell,
  type ShipPlacement,
} from "@/server/models/game";
import { cellKey, shipCells } from "@/server/game/rules";
import { cn } from "@/utils/cn";

type GameBoardProps = {
  label: string;
  ships?: ShipPlacement[];
  attacks?: Attack[];
  disabled?: boolean;
  onCellSelect?: (cell: Cell) => void;
  onCellDrop?: (cell: Cell, shipType: string) => void;
  onPreview?: (cell: Cell | null) => void;
  preview?: Cell[];
  previewValid?: boolean;
};

export function GameBoard({
  label,
  ships = [],
  attacks = [],
  disabled = false,
  onCellSelect,
  onCellDrop,
  onPreview,
  preview = [],
  previewValid = true,
}: GameBoardProps) {
  const [focusIndex, setFocusIndex] = useState(0);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const occupied = new Map(
    ships.flatMap((ship) =>
      shipCells(ship).map((cell) => [cellKey(cell), ship.type] as const),
    ),
  );
  const previousAttacks = new Map(
    attacks.map((attack) => [cellKey(attack), attack]),
  );
  const previewCells = new Set(preview.map(cellKey));
  const interactive = !!onCellSelect;

  function moveFocus(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const row = Math.floor(index / BOARD_SIZE);
    const col = index % BOARD_SIZE;
    const destinations: Record<string, number> = {
      ArrowRight: row * BOARD_SIZE + Math.min(9, col + 1),
      ArrowLeft: row * BOARD_SIZE + Math.max(0, col - 1),
      ArrowDown: Math.min(9, row + 1) * BOARD_SIZE + col,
      ArrowUp: Math.max(0, row - 1) * BOARD_SIZE + col,
      Home: row * BOARD_SIZE,
      End: row * BOARD_SIZE + 9,
    };
    const next = destinations[event.key];
    if (next === undefined) return;
    event.preventDefault();
    setFocusIndex(next);
    buttons.current[next]?.focus();
  }

  return (
    <div className="board-wrapper" onPointerLeave={() => onPreview?.(null)}>
      <div className="game-board" role="group" aria-label={label}>
        <span aria-hidden="true" />
        {Array.from({ length: BOARD_SIZE }, (_, col) => (
          <span
            className="board-label"
            key={`column-${col}`}
            aria-hidden="true"
          >
            {col + 1}
          </span>
        ))}
        {Array.from({ length: BOARD_SIZE }, (_, row) => (
          <div className="board-row" key={row}>
            <span className="board-label" aria-hidden="true">
              {String.fromCharCode(65 + row)}
            </span>
            {Array.from({ length: BOARD_SIZE }, (_, col) => {
              const cell = { row, col };
              const key = cellKey(cell);
              const ship = occupied.get(key);
              const attack = previousAttacks.get(key);
              const index = row * BOARD_SIZE + col;
              const cellLabel = `${String.fromCharCode(65 + row)}${col + 1}, ${attack ? (attack.sunk ? "hit, ship sunk" : attack.result) : (ship ?? "water")}`;
              const className = cn(
                "board-cell",
                ship && "cell-ship",
                attack && `cell-${attack.result}`,
                attack?.sunk && "cell-sunk",
                previewCells.has(key) &&
                  (previewValid ? "cell-preview" : "cell-invalid"),
              );
              const marker =
                attack?.result === "hit"
                  ? "×"
                  : attack?.result === "miss"
                    ? "•"
                    : undefined;
              if (!interactive)
                return (
                  <span
                    key={key}
                    className={className}
                    aria-label={cellLabel}
                    role="img"
                  >
                    {marker}
                  </span>
                );
              return (
                <button
                  key={key}
                  type="button"
                  className={className}
                  ref={(button) => {
                    buttons.current[index] = button;
                  }}
                  aria-label={cellLabel}
                  aria-disabled={disabled || (!onCellDrop && !!attack)}
                  tabIndex={focusIndex === index ? 0 : -1}
                  onFocus={() => {
                    setFocusIndex(index);
                    onPreview?.(cell);
                  }}
                  onKeyDown={(event) => moveFocus(event, index)}
                  onClick={() => {
                    if (!disabled && (onCellDrop || !attack))
                      onCellSelect(cell);
                  }}
                  onPointerEnter={() => onPreview?.(cell)}
                  onDragOver={(event) => {
                    if (onCellDrop && !disabled) {
                      event.preventDefault();
                      event.dataTransfer.dropEffect = "move";
                      onPreview?.(cell);
                    }
                  }}
                  onDrop={(event) => {
                    if (onCellDrop && !disabled) {
                      event.preventDefault();
                      onCellDrop(
                        cell,
                        event.dataTransfer.getData(
                          "application/x-battleship-ship",
                        ),
                      );
                    }
                  }}
                >
                  {marker}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

export function BoardLegend() {
  return (
    <ul className="board-legend" aria-label="Board symbols">
      <li>
        <span className="legend-ship" aria-hidden="true" />
        Ship
      </li>
      <li>
        <span className="legend-hit" aria-hidden="true">
          ×
        </span>
        Hit
      </li>
      <li>
        <span className="legend-miss" aria-hidden="true">
          •
        </span>
        Miss
      </li>
    </ul>
  );
}
