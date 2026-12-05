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
import { cn } from "@/utils/cn";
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

type RecentTurnsProps = Pick<GameState, "playerAttacks" | "computerAttacks">;

function RecentTurns({
  playerAttacks,
  computerAttacks,
}: RecentTurnsProps): ReactElement | null {
  if (playerAttacks.length === 0) return null;

  const firstRecentTurn = Math.max(0, playerAttacks.length - 5);
  const recentTurns = playerAttacks
    .slice(firstRecentTurn)
    .map((player, offset) => {
      const index = firstRecentTurn + offset;
      return { number: index + 1, player, computer: computerAttacks[index] };
    })
    .reverse();

  return (
    <section aria-labelledby="turn-history-heading" className="space-y-3">
      <h2 id="turn-history-heading" className="font-semibold">
        Recent turns
      </h2>
      <ol className="bg-card divide-y rounded-md border">
        {recentTurns.map(({ number, player, computer }) => (
          <li
            key={number}
            className="grid gap-1 px-4 py-3 text-sm sm:grid-cols-[5rem_1fr_1fr]"
          >
            <span className="font-mono text-xs font-medium">Turn {number}</span>
            <span>You {attackDescription(player)}</span>
            {computer && (
              <span className="text-muted-foreground">
                Computer {attackDescription(computer)}
              </span>
            )}
          </li>
        ))}
      </ol>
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
  const { status, playerAttacks, computerAttacks, playerShips } = game;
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
      <div className={cn("bg-card rounded-lg border", !finished && "divide-y")}>
        <p
          role="status"
          aria-live="polite"
          aria-atomic="true"
          className={finished ? "sr-only" : "px-4 py-3 text-sm"}
        >
          {instruction}
        </p>
        <dl className="grid grid-cols-3 divide-x text-center">
          {stats.map(({ label, value }) => (
            <div key={label} className="px-2 py-3 sm:p-4">
              <dt className="text-muted-foreground text-xs sm:text-sm">
                {label}
              </dt>
              <dd className="mt-1 font-mono text-xl font-semibold">{value}</dd>
            </div>
          ))}
        </dl>
      </div>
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
      <div className="space-y-3">
        {!viewingHistory && (
          <p className="text-muted-foreground flex items-center gap-1 px-3 text-xs sm:px-5">
            <span aria-hidden="true" className="border-ring size-2 border" />
            Latest shot
          </p>
        )}
        <div className="grid gap-6 md:grid-cols-2">
          <section
            aria-labelledby="enemy-heading"
            className="bg-card min-w-0 space-y-4 rounded-lg border p-3 sm:p-5"
            aria-busy={resolvingTurn || checkingState}
          >
            <h2 id="enemy-heading" className="font-semibold">
              Enemy waters
            </h2>
            <FleetBoard
              ships={[]}
              label="Enemy waters"
              attacks={playerAttacks}
              highlightLatestShot={!viewingHistory}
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
              highlightLatestShot={!viewingHistory}
            />
          </section>
        </div>
      </div>
      {!viewingHistory && (
        <RecentTurns
          playerAttacks={playerAttacks}
          computerAttacks={computerAttacks}
        />
      )}
    </div>
  );
}
