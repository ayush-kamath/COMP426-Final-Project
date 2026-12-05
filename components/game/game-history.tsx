"use client";

import Link from "next/link";
import type { ReactElement } from "react";
import { Button } from "@/components/ui/button";
import { RetryNotice } from "@/components/ui/retry-notice";
import { api, type RouterOutputs } from "@/utils/trpc/api";

type SavedGame = RouterOutputs["games"]["getGames"]["games"][number];
const dateFormat = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "America/New_York",
});

function SavedGameList({ games }: { games: SavedGame[] }): ReactElement {
  return (
    <ul className="divide-y rounded-md border">
      {games.map((game) => {
        const unfinished = game.status === "setup" || game.status === "active";
        const result =
          game.status === "setup"
            ? "Fleet not confirmed"
            : game.status === "active"
              ? "Battle in progress"
              : game.status === "forfeited"
                ? "Forfeited"
                : game.winner === "player"
                  ? "You won"
                  : "Computer won";
        return (
          <li
            key={game.gameId}
            className="flex flex-wrap items-center justify-between gap-4 p-4"
          >
            <div className="min-w-0 space-y-1">
              <p className="font-medium capitalize">
                {game.difficulty} opponent
              </p>
              <p className="text-muted-foreground text-sm">
                {result} · {game.totalGuesses}{" "}
                {game.totalGuesses === 1 ? "guess" : "guesses"}
                {!unfinished &&
                  ` · ${game.pointsEarned > 0 ? "+" : ""}${game.pointsEarned} points`}
              </p>
              <p className="text-muted-foreground text-sm">
                {unfinished ? "Started" : "Finished"}{" "}
                <time
                  dateTime={(game.finishedAt ?? game.createdAt).toISOString()}
                >
                  {dateFormat.format(game.finishedAt ?? game.createdAt)}
                </time>
              </p>
            </div>
            <Button asChild variant="outline" size="sm">
              <Link href={`/games/${game.gameId}`}>
                {game.status === "setup"
                  ? "Arrange fleet"
                  : game.status === "active"
                    ? "Resume battle"
                    : "View game"}
              </Link>
            </Button>
          </li>
        );
      })}
    </ul>
  );
}

export function GameHistory({ viewerId }: { viewerId: string }): ReactElement {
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
              ? "Could not refresh your games. Showing the last loaded games."
              : "Could not load your games."
          }
          isRetrying={history.isFetching}
          onRetry={() => void history.refetch()}
        />
      )}
      {(history.data || !history.isError) && (
        <>
          <section aria-labelledby="unfinished-games" className="space-y-3">
            <h2 id="unfinished-games" className="text-lg font-semibold">
              Your unfinished games
            </h2>
            {unfinished.length ? (
              <SavedGameList games={unfinished} />
            ) : (
              <p className="text-muted-foreground text-sm">
                No unfinished games. Start a new game above.
              </p>
            )}
          </section>
          <section aria-labelledby="past-games" className="space-y-3">
            <h2 id="past-games" className="text-lg font-semibold">
              Past games
            </h2>
            {past.length ? (
              <SavedGameList games={past} />
            ) : (
              <p className="text-muted-foreground text-sm">
                Your completed and forfeited games will appear here.
              </p>
            )}
          </section>
        </>
      )}
    </div>
  );
}
