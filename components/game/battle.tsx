"use client";

import Link from "next/link";
import { useState, type ReactElement } from "react";
import { FleetBoard } from "@/components/game/fleet-board";
import { Button } from "@/components/ui/button";
import {
  calculateScore,
  cellKey,
  cellLabel,
  hitCellKeys,
  SCORING,
  shipCells,
} from "@/server/game/rules";
import { SHIP_NAMES, type Attack, type Cell } from "@/server/models/game";
import type { RouterOutputs } from "@/utils/trpc/api";

type GameState = RouterOutputs["games"]["getGame"];

type BattleProps = {
  game: GameState;
  disabled: boolean;
  checkingState: boolean;
  resolvingTurn: boolean;
  forfeiting: boolean;
  replaying: boolean;
  onAttack: (cell: Cell) => void;
  onForfeit: () => void;
  onReplay: () => void;
};

function attackDescription(attack: Attack): string {
  return `${cellLabel(attack)}: ${attack.sunk ? "hit and ship sunk" : attack.result}`;
}

type BattleResultProps = Pick<
  BattleProps,
  "game" | "disabled" | "replaying" | "onReplay"
> & {
  playerHits: number;
  enemySunk: number;
};

function BattleResult({
  game,
  disabled,
  replaying,
  onReplay,
  playerHits,
  enemySunk,
}: BattleResultProps): ReactElement {
  let title = "Computer wins";
  let description = "The computer sank all five of your ships.";
  let pointsBreakdown: string;
  if (game.status === "forfeited") {
    title = "Game forfeited";
    description = "You conceded this game to the computer.";
    pointsBreakdown = `Forfeiting deducts up to ${SCORING.forfeit} points from your total, which cannot fall below zero. Points from this game's attacks are not added.`;
  } else {
    if (game.winner === "player") {
      title = "You won!";
      description = `You sank all five enemy ships in ${game.playerAttacks.length} guesses.`;
    }
    const attackPoints = calculateScore(
      game.playerAttacks,
      game.difficulty,
      false,
    );
    const victoryBonus =
      game.winner === "player"
        ? game.difficulty === "hard"
          ? SCORING.hardWin
          : SCORING.easyWin
        : 0;
    // Read the awarded bonus from the stored score so historical results stay accurate.
    const efficiencyBonus = Math.max(
      0,
      game.pointsEarned - attackPoints - victoryBonus,
    );
    const efficiencyBreakdown =
      efficiencyBonus > 0 ? ` + ${efficiencyBonus} efficiency bonus` : "";
    pointsBreakdown = `${playerHits} hits × ${SCORING.hit} + ${enemySunk} ships sunk × ${SCORING.sunk} + ${victoryBonus} victory bonus${efficiencyBreakdown}.`;
  }

  return (
    <section
      aria-labelledby="result-heading"
      className="space-y-4 rounded-lg border bg-sky-50 p-5"
    >
      <div>
        <h2 id="result-heading" className="text-2xl font-semibold">
          {title}
        </h2>
        <p className="mt-1 text-sm text-slate-700">{description}</p>
      </div>
      <p className="text-xl font-semibold">
        {game.pointsEarned > 0 ? "+" : ""}
        {game.pointsEarned} points
      </p>
      <p className="text-sm text-slate-700">{pointsBreakdown}</p>
      <div className="flex flex-wrap gap-3">
        <Button disabled={disabled} onClick={onReplay}>
          {replaying ? "Creating game…" : `Play again · ${game.difficulty}`}
        </Button>
        <Button asChild variant="outline">
          <Link href="/">Back to home</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/leaderboard">Leaderboard</Link>
        </Button>
      </div>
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
      <ol className="divide-y rounded-md border">
        {recentTurns.map(({ number, player, computer }) => (
          <li
            key={number}
            className="grid gap-1 px-4 py-3 text-sm sm:grid-cols-[5rem_1fr_1fr]"
          >
            <span className="font-medium">Turn {number}</span>
            <span>You: {attackDescription(player)}</span>
            <span className="text-muted-foreground">
              {computer
                ? `Computer: ${attackDescription(computer)}`
                : "No computer reply — your shot won the game."}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function Battle({
  game,
  disabled,
  checkingState,
  resolvingTurn,
  forfeiting,
  replaying,
  onAttack,
  onForfeit,
  onReplay,
}: BattleProps): ReactElement {
  const [confirmingForfeit, setConfirmingForfeit] = useState(false);
  const { status, playerAttacks, computerAttacks, playerShips } = game;
  const finished = status === "completed" || status === "forfeited";
  const playerHits = playerAttacks.filter(
    (attack) => attack.result === "hit",
  ).length;
  const enemySunk = playerAttacks.filter((attack) => attack.sunk).length;
  const computerHits = hitCellKeys(computerAttacks);
  const latestPlayer = playerAttacks.at(-1);
  const latestComputer = computerAttacks.at(-1);
  let instruction = "Your turn. Select an untried square in enemy waters.";
  if (resolvingTurn)
    instruction = "Resolving your shot and the computer's reply…";
  else if (forfeiting) instruction = "Ending the game…";
  else if (finished) instruction = "Game over. Your result has been saved.";
  else if (checkingState) instruction = "Checking the latest saved turn…";
  else if (latestPlayer) {
    const playerShot = `You fired at ${attackDescription(latestPlayer)}.`;
    const computerReply = latestComputer
      ? `Computer fired at ${attackDescription(latestComputer)}. `
      : "";
    instruction = `${playerShot} ${computerReply}Your turn.`;
  }

  return (
    <div className="space-y-6">
      {finished && (
        <BattleResult
          game={game}
          disabled={disabled}
          replaying={replaying}
          onReplay={onReplay}
          playerHits={playerHits}
          enemySunk={enemySunk}
        />
      )}
      <p
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="rounded-md border px-4 py-3 text-sm"
      >
        {instruction}
      </p>
      <dl className="grid grid-cols-3 gap-3 rounded-lg border p-4 text-center">
        <div>
          <dt className="text-muted-foreground text-xs sm:text-sm">
            Shots fired
          </dt>
          <dd className="mt-1 text-xl font-semibold">{playerAttacks.length}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground text-xs sm:text-sm">Hits</dt>
          <dd className="mt-1 text-xl font-semibold">{playerHits}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground text-xs sm:text-sm">
            Enemy ships sunk
          </dt>
          <dd className="mt-1 text-xl font-semibold">{enemySunk} / 5</dd>
        </div>
      </dl>
      <div className="grid items-start gap-6 md:grid-cols-2">
        <section
          aria-labelledby="enemy-heading"
          className="min-w-0 space-y-4 rounded-lg border p-3 sm:p-5"
          aria-busy={resolvingTurn || checkingState}
        >
          <div>
            <h2 id="enemy-heading" className="font-semibold">
              Enemy waters
            </h2>
            <p className="text-muted-foreground text-sm">
              {finished
                ? "Your recorded attacks."
                : "Click a square to fire. Enemy ships stay hidden."}
            </p>
          </div>
          <FleetBoard
            ships={[]}
            label="Enemy waters"
            attacks={playerAttacks}
            interaction={
              finished
                ? undefined
                : {
                    mode: "attack",
                    disabled: disabled || confirmingForfeit,
                    onSelect: onAttack,
                  }
            }
          />
          <ul
            className="text-muted-foreground flex flex-wrap gap-x-4 gap-y-1 text-xs"
            aria-label="Attack markers"
          >
            <li>× Hit</li>
            <li>◆ Sinking shot</li>
            <li>· Miss</li>
          </ul>
          <p className="text-muted-foreground text-xs">
            The outlined square is the latest shot.
          </p>
        </section>
        <section
          aria-labelledby="your-waters-heading"
          className="min-w-0 space-y-4 rounded-lg border p-3 sm:p-5"
        >
          <div>
            <h2 id="your-waters-heading" className="font-semibold">
              Your waters
            </h2>
            <p className="text-muted-foreground text-sm">
              Your fleet and the computer&apos;s attacks.
            </p>
          </div>
          <FleetBoard
            ships={playerShips}
            label="Your waters"
            attacks={computerAttacks}
          />
          <ul
            className="flex flex-wrap gap-x-4 gap-y-2 text-xs"
            aria-label="Your fleet status"
          >
            {playerShips.map((ship) => {
              const cells = shipCells(ship);
              const hits = cells.filter((cell) =>
                computerHits.has(cellKey(cell)),
              ).length;
              return (
                <li key={ship.type}>
                  {SHIP_NAMES[ship.type]}:{" "}
                  {hits === cells.length
                    ? "sunk"
                    : `${cells.length - hits}/${cells.length} intact`}
                </li>
              );
            })}
          </ul>
        </section>
      </div>
      <RecentTurns
        playerAttacks={playerAttacks}
        computerAttacks={computerAttacks}
      />
      {!finished && (
        <section className="space-y-3 border-t pt-4" aria-label="Forfeit game">
          {confirmingForfeit ? (
            <>
              <p className="text-sm">
                Forfeit this game? You will lose up to {SCORING.forfeit} points.
                You can also return home and resume later.
              </p>
              <div className="flex flex-wrap gap-3">
                <Button
                  variant="destructive"
                  disabled={disabled}
                  onClick={onForfeit}
                >
                  {forfeiting ? "Forfeiting…" : "Confirm forfeit"}
                </Button>
                <Button
                  variant="outline"
                  disabled={disabled}
                  onClick={() => setConfirmingForfeit(false)}
                >
                  Keep playing
                </Button>
              </div>
            </>
          ) : (
            <Button
              variant="outline"
              disabled={disabled}
              onClick={() => setConfirmingForfeit(true)}
            >
              Forfeit game
            </Button>
          )}
        </section>
      )}
    </div>
  );
}
