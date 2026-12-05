"use client";

import Link from "next/link";
import type { ReactElement } from "react";
import { FleetBoard } from "@/components/game/fleet-board";
import { Button } from "@/components/ui/button";
import {
  calculateScore,
  cellKey,
  cellLabel,
  hitCellKeys,
  SCORING,
  shipCells,
  victoryBonus,
} from "@/server/game/rules";
import {
  SHIP_NAMES,
  ShipTypeSchema,
  type Attack,
  type Cell,
} from "@/server/models/game";
import type { RouterOutputs } from "@/utils/trpc/api";

type GameState = RouterOutputs["games"]["getGame"];

type BattleProps = {
  game: GameState;
  viewingHistory: boolean;
  disabled: boolean;
  checkingState: boolean;
  resolvingTurn: boolean;
  forfeiting: boolean;
  replaying: boolean;
  onAttack: (cell: Cell) => void;
  onReplay: () => void;
};

function attackDescription(attack: Attack): string {
  const square = cellLabel(attack);
  if (attack.sunk) return `sank a ship at ${square}`;
  return attack.result === "hit" ? `hit ${square}` : `missed at ${square}`;
}

type BattleResultProps = Pick<
  BattleProps,
  "game" | "viewingHistory" | "disabled" | "replaying" | "onReplay"
> & {
  playerHits: number;
  enemySunk: number;
};

function BattleResult({
  game,
  viewingHistory,
  disabled,
  replaying,
  onReplay,
  playerHits,
  enemySunk,
}: BattleResultProps): ReactElement {
  const forfeited = game.status === "forfeited";
  const won = game.winner === "player";
  let title = "Computer won";
  if (forfeited) title = "Game forfeited";
  else if (won) title = "You won";

  const winPoints = won ? victoryBonus(game.difficulty) : 0;
  const attackPoints = calculateScore(
    game.playerAttacks,
    game.difficulty,
    false,
  );
  // Use the awarded score for older games played under different scoring rules.
  const untriedSquarePoints = Math.max(
    0,
    game.pointsEarned - attackPoints - winPoints,
  );

  return (
    <section
      aria-labelledby="result-heading"
      className="bg-card space-y-4 rounded-lg border p-5"
    >
      <h2 id="result-heading" className="text-2xl font-semibold">
        {title}
      </h2>
      <p className="font-mono text-xl font-semibold">
        {game.pointsEarned > 0 ? "+" : ""}
        {game.pointsEarned} points
      </p>
      {!forfeited && (
        <ul
          className="text-muted-foreground flex flex-wrap gap-x-4 gap-y-1 text-sm"
          aria-label="Points breakdown"
        >
          <li>
            {playerHits} {playerHits === 1 ? "hit" : "hits"} × {SCORING.hit}
          </li>
          <li>
            {enemySunk} {enemySunk === 1 ? "sunk ship" : "sunk ships"} ×{" "}
            {SCORING.sunk}
          </li>
          {winPoints > 0 && <li>{winPoints} for winning</li>}
          {untriedSquarePoints > 0 && (
            <li>{untriedSquarePoints} from untried squares</li>
          )}
        </ul>
      )}
      {!viewingHistory && (
        <div className="flex flex-wrap gap-3">
          <Button disabled={disabled} onClick={onReplay}>
            {replaying ? "Creating game…" : `Play again (${game.difficulty})`}
          </Button>
          <Button asChild variant="outline">
            <Link href="/leaderboard">Leaderboard</Link>
          </Button>
        </div>
      )}
    </section>
  );
}

export function Battle({
  game,
  viewingHistory,
  disabled,
  checkingState,
  resolvingTurn,
  forfeiting,
  replaying,
  onAttack,
  onReplay,
}: BattleProps): ReactElement {
  const {
    status,
    playerAttacks,
    computerAttacks,
    playerShips,
    sunkComputerShips,
  } = game;
  const finished = status === "completed" || status === "forfeited";
  const playerHits = playerAttacks.filter(
    (attack) => attack.result === "hit",
  ).length;
  const enemySunk = playerAttacks.filter((attack) => attack.sunk).length;
  const computerHits = hitCellKeys(computerAttacks);
  const latestPlayer = playerAttacks.at(-1);
  const latestComputer = computerAttacks.at(-1);
  let instruction = "Your turn. Choose a square in enemy waters.";
  if (resolvingTurn) instruction = "Firing…";
  else if (forfeiting) instruction = "Ending the game…";
  else if (finished) instruction = "Game over.";
  else if (checkingState) instruction = "Checking the latest turn…";
  else if (latestPlayer) {
    const playerShot = `You ${attackDescription(latestPlayer)}.`;
    const computerReply = latestComputer
      ? `Computer ${attackDescription(latestComputer)}. `
      : "";
    instruction = `${playerShot} ${computerReply}Your turn.`;
  }

  const stats = [
    { label: "Shots fired", value: playerAttacks.length },
    { label: "Hits", value: playerHits },
    {
      label: "Enemy ships sunk",
      value: `${enemySunk} / ${ShipTypeSchema.options.length}`,
    },
  ];

  return (
    <div className="space-y-6">
      {finished && (
        <BattleResult
          game={game}
          viewingHistory={viewingHistory}
          disabled={disabled}
          replaying={replaying}
          onReplay={onReplay}
          playerHits={playerHits}
          enemySunk={enemySunk}
        />
      )}
      <dl className="bg-card grid grid-cols-3 divide-x rounded-lg border text-center">
        {stats.map(({ label, value }) => (
          <div key={label} className="px-2 py-3 sm:p-4">
            <dt className="text-muted-foreground text-xs sm:text-sm">
              {label}
            </dt>
            <dd className="mt-1 font-mono text-xl font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
      {playerShips.length > 0 && (
        <section
          aria-labelledby="fleet-status-heading"
          className="bg-card space-y-3 rounded-lg border p-3 sm:p-5"
        >
          <h2 id="fleet-status-heading" className="font-semibold">
            Your fleet
          </h2>
          <ul className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-5">
            {playerShips.map((ship) => {
              const cells = shipCells(ship);
              const hits = cells.filter((cell) =>
                computerHits.has(cellKey(cell)),
              ).length;
              return (
                <li key={ship.type} className="grid gap-1">
                  <span className="text-sm font-medium">
                    {SHIP_NAMES[ship.type]}
                  </span>
                  <span className="text-muted-foreground text-xs">
                    {hits === cells.length
                      ? "Sunk"
                      : `${cells.length - hits}/${cells.length} intact`}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      <p
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className={
          finished
            ? "sr-only"
            : "bg-card rounded-lg border px-4 py-3 text-center text-sm"
        }
      >
        <strong>Broadcast</strong>: {instruction}
      </p>
      <div className="grid gap-6 md:grid-cols-2">
        <section
          aria-labelledby="your-waters-heading"
          className="bg-card min-w-0 space-y-4 rounded-lg border p-3 sm:p-5"
        >
          <h2 id="your-waters-heading" className="font-semibold">
            Your waters
          </h2>
          <FleetBoard
            ships={playerShips}
            label="Your waters"
            attacks={computerAttacks}
          />
        </section>
        <section
          aria-labelledby="enemy-heading"
          className="bg-card min-w-0 space-y-4 rounded-lg border p-3 sm:p-5"
          aria-busy={resolvingTurn || checkingState}
        >
          <h2 id="enemy-heading" className="font-semibold">
            Enemy waters
          </h2>
          <FleetBoard
            ships={sunkComputerShips}
            label="Enemy waters"
            attacks={playerAttacks}
            showWaterLabels={false}
            interaction={
              finished
                ? undefined
                : {
                    mode: "attack",
                    disabled,
                    onSelect: onAttack,
                  }
            }
          />
        </section>
      </div>
    </div>
  );
}
