"use client";

import Link from "next/link";
import type { ReactElement } from "react";
import { Button } from "@/components/ui/button";
import { RetryNotice } from "@/components/ui/retry-notice";
import { api, type RouterOutputs } from "@/utils/trpc/api";

type SavedGame = RouterOutputs["games"]["getGames"]["games"][number];
const dateTimeFormat = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "America/New_York",
  hour: "numeric",
  minute: "2-digit",
});

function gameLabels(game: SavedGame): { result: string; action: string } {
  switch (game.status) {
    case "setup":
      return { result: "Fleet setup", action: "Arrange fleet" };
    case "active":
      return { result: "Battle in progress", action: "Resume battle" };
    case "forfeited":
      return { result: "Forfeited", action: "View game" };
    case "completed":
      return {
        result: game.winner === "player" ? "You won" : "Computer won",
        action: "View game",
      };
  }
}

function SavedGameList({ games }: { games: SavedGame[] }): ReactElement {
  return (
    <ul className="bg-card divide-y rounded-md border">
      {games.map((game) => {
        const unfinished = game.status === "setup" || game.status === "active";
        const { result, action } = gameLabels(game);
        const date = game.finishedAt ?? game.createdAt;
        return (
          <li
            key={game.gameId}
            className="flex flex-wrap items-center justify-between gap-4 p-4"
          >
            <div className="min-w-0 space-y-1">
              <p className="font-medium capitalize">
                {game.difficulty} opponent
              </p>
              <p className="text-muted-foreground flex flex-wrap gap-x-3 text-sm">
                <span>{result}</span>
                <span>
                  {game.totalGuesses}{" "}
                  {game.totalGuesses === 1 ? "shot" : "shots"}
                </span>
                {!unfinished && (
                  <span>
                    {game.pointsEarned > 0 ? "+" : ""}
                    {game.pointsEarned} points
                  </span>
                )}
              </p>
              <p className="text-muted-foreground text-sm">
                {unfinished ? "Started" : "Finished"}{" "}
                <time dateTime={date.toISOString()}>
                  {dateTimeFormat.format(date)}
                </time>
              </p>
            </div>
            <Button asChild variant="outline" size="sm">
              <Link href={`/games/${game.gameId}`}>{action}</Link>
            </Button>
          </li>
        );
      })}
    </ul>
  );
}

export function GameHistory({
  viewerId,
}: {
  viewerId: string;
}): ReactElement | null {
  const history = api.games.getGames.useQuery(
    { viewerId },
    { staleTime: 0, retry: false },
  );
  if (history.isPending)
    return (
      <p role="status" className="text-muted-foreground text-sm">
        Loading your games…
      </p>
    );
  const games = history.data?.games ?? [];
  if (!history.isError && games.length === 0) return null;

  const unfinished = games.filter(
    (game) => game.status === "setup" || game.status === "active",
  );
  const past = games.filter(
    (game) => game.status === "completed" || game.status === "forfeited",
  );
  return (
    <div className="space-y-8">
      {history.isError && (
        <RetryNotice
          message={
            history.data
              ? "Couldn’t refresh your games."
              : "Couldn’t load your games."
          }
          isRetrying={history.isFetching}
          onRetry={() => void history.refetch()}
          retryLabel="Refresh games"
        />
      )}
      {games.length > 0 && (
        <div className="grid items-start gap-6 md:grid-cols-2">
          {unfinished.length > 0 && (
            <section aria-labelledby="unfinished-games" className="space-y-3">
              <h2 id="unfinished-games" className="text-lg font-semibold">
                Unfinished games
              </h2>
              <SavedGameList games={unfinished} />
            </section>
          )}
          {past.length > 0 && (
            <section aria-labelledby="past-games" className="space-y-3">
              <h2 id="past-games" className="text-lg font-semibold">
                Past games
              </h2>
              <SavedGameList games={past} />
            </section>
          )}
        </div>
      )}
    </div>
  );
}
