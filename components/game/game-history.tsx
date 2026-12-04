"use client";

import Link from "next/link";
import { useState } from "react";
import { AccountGate } from "@/components/auth/account-gate";
import { Button } from "@/components/ui/button";
import { GameStatus } from "@/components/ui/game-status";
import { EmptyState, Notice, Panel } from "@/components/ui/panel";
import { api } from "@/utils/trpc/api";

export function GameHistory() {
  return (
    <AccountGate>
      <HistoryList />
    </AccountGate>
  );
}

function HistoryList() {
  const [filter, setFilter] = useState<"all" | "unfinished">("all");
  const history = api.games.getGames.useQuery(undefined, { retry: false });
  const visibleGames =
    history.data?.games.filter(
      (game) =>
        filter === "all" || game.status === "setup" || game.status === "active",
    ) ?? [];
  return (
    <Panel title="Your games">
      <div className="stack">
        <div className="actions" role="group" aria-label="Filter games">
          <Button
            variant={filter === "all" ? "default" : "outline"}
            aria-pressed={filter === "all"}
            onClick={() => setFilter("all")}
          >
            All games
          </Button>
          <Button
            variant={filter === "unfinished" ? "default" : "outline"}
            aria-pressed={filter === "unfinished"}
            onClick={() => setFilter("unfinished")}
          >
            Unfinished
          </Button>
        </div>
        {history.isPending ? (
          <Notice>Loading games…</Notice>
        ) : history.error ? (
          <div className="stack">
            <Notice error>We couldn’t load your games.</Notice>
            <Button variant="outline" onClick={() => void history.refetch()}>
              Try again
            </Button>
          </div>
        ) : visibleGames.length === 0 ? (
          <EmptyState>
            <p>
              {filter === "unfinished"
                ? "You have no unfinished games."
                : "You haven’t played a game yet."}
            </p>
            <Link href="/">Start a new game</Link>
          </EmptyState>
        ) : (
          <ul className="game-list">
            {visibleGames.map((game) => (
              <li key={game.gameId}>
                <div className="stack-sm">
                  <div className="actions">
                    <strong className="capitalize">
                      {game.difficulty} computer
                    </strong>
                    <GameStatus status={game.status} />
                  </div>
                  <p className="text-muted-foreground">
                    {game.winner
                      ? game.status === "forfeited"
                        ? "Forfeited"
                        : game.winner === "player"
                          ? "You won"
                          : "Computer won"
                      : "Ready to continue"}{" "}
                    · {game.pointsEarned} points
                  </p>
                </div>
                <Button variant="outline" asChild>
                  <Link href={`/games/${game.gameId}`}>
                    {game.status === "setup" || game.status === "active"
                      ? "Continue"
                      : "View game"}
                  </Link>
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Panel>
  );
}
