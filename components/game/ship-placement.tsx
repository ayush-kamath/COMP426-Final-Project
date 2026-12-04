"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/panel";
import { BoardLegend, GameBoard } from "@/components/game/game-board";
import {
  BOARD_SIZE,
  SHIP_LENGTHS,
  ShipTypeSchema,
  type Cell,
  type ShipPlacement,
} from "@/server/models/game";
import { cellKey, generateFleet, shipCells } from "@/server/game/rules";

export function ShipPlacementForm({
  onSubmit,
  pending,
  error,
}: {
  onSubmit: (ships: ShipPlacement[]) => void;
  pending: boolean;
  error?: string;
}) {
  const [ships, setShips] = useState<ShipPlacement[]>([]);
  const [selected, setSelected] = useState<ShipPlacement["type"]>("carrier");
  const [orientation, setOrientation] =
    useState<ShipPlacement["orientation"]>("horizontal");
  const [hover, setHover] = useState<Cell | null>(null);
  const [placementMessage, setPlacementMessage] = useState("");

  function canPlace(ship: ShipPlacement) {
    const occupied = new Set(
      ships
        .filter((placed) => placed.type !== ship.type)
        .flatMap(shipCells)
        .map(cellKey),
    );
    return shipCells(ship).every(
      (cell) =>
        cell.row >= 0 &&
        cell.row < BOARD_SIZE &&
        cell.col >= 0 &&
        cell.col < BOARD_SIZE &&
        !occupied.has(cellKey(cell)),
    );
  }
  function place(cell: Cell, type = selected) {
    const ship = { ...cell, type, orientation };
    if (!canPlace(ship)) {
      setPlacementMessage(
        "That ship would overlap another ship or extend beyond the board.",
      );
      return;
    }
    const next = [...ships.filter((placed) => placed.type !== type), ship];
    setShips(next);
    setSelected(
      ShipTypeSchema.options.find(
        (candidate) => !next.some((placed) => placed.type === candidate),
      ) ?? type,
    );
    setHover(null);
    setPlacementMessage(
      `${type.charAt(0).toUpperCase() + type.slice(1)} placed at ${String.fromCharCode(65 + cell.row)}${cell.col + 1}.`,
    );
  }
  const candidate = hover ? { ...hover, type: selected, orientation } : null;

  return (
    <div className="placement-layout">
      <div className="stack">
        <p className="text-muted-foreground">
          Select a ship and a starting cell, or drag a ship onto the board. Use
          arrow keys to move between cells.
        </p>
        <div className="ship-list" aria-label="Your ships">
          {ShipTypeSchema.options.map((type) => (
            <button
              type="button"
              key={type}
              className="ship-choice"
              aria-pressed={selected === type}
              disabled={pending}
              draggable={!pending}
              onClick={() => setSelected(type)}
              onDragStart={(event) => {
                setSelected(type);
                event.dataTransfer.setData(
                  "application/x-battleship-ship",
                  type,
                );
                event.dataTransfer.effectAllowed = "move";
              }}
            >
              <span className="ship-name">
                {type}
                <small>
                  {SHIP_LENGTHS[type]} cells
                  {ships.some((ship) => ship.type === type) ? " · placed" : ""}
                </small>
              </span>
              <span className="ship-preview" aria-hidden="true">
                {Array.from({ length: SHIP_LENGTHS[type] }, (_, i) => (
                  <span key={i} />
                ))}
              </span>
            </button>
          ))}
        </div>
        <Button
          type="button"
          variant="outline"
          disabled={pending}
          onClick={() =>
            setOrientation(
              orientation === "horizontal" ? "vertical" : "horizontal",
            )
          }
        >
          Rotate · {orientation}
        </Button>
        <div className="actions">
          <Button
            type="button"
            variant="secondary"
            disabled={pending}
            onClick={() => {
              setShips(generateFleet());
              setHover(null);
              setPlacementMessage("All five ships have been placed.");
            }}
          >
            Random placement
          </Button>
          <Button
            type="button"
            variant="ghost"
            disabled={pending || ships.length === 0}
            onClick={() => {
              setShips([]);
              setSelected("carrier");
              setPlacementMessage("Board cleared.");
            }}
          >
            Clear board
          </Button>
        </div>
        <p className="text-muted-foreground" role="status">
          {placementMessage || `${ships.length} of 5 ships placed.`}
        </p>
      </div>
      <div className="stack">
        <GameBoard
          label="Place your ships"
          ships={ships}
          disabled={pending}
          onCellSelect={(cell) => place(cell)}
          onPreview={setHover}
          onCellDrop={(cell, type) => {
            const parsed = ShipTypeSchema.safeParse(type);
            if (parsed.success) place(cell, parsed.data);
          }}
          preview={candidate ? shipCells(candidate) : []}
          previewValid={candidate ? canPlace(candidate) : true}
        />
        <BoardLegend />
        {error && <Notice error>{error}</Notice>}
        <Button
          type="button"
          disabled={pending || ships.length !== 5}
          onClick={() => onSubmit(ships)}
        >
          {pending ? "Starting game…" : `Start game (${ships.length}/5 ships)`}
        </Button>
      </div>
    </div>
  );
}
