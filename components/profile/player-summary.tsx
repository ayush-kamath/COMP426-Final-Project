"use client";

import type { ReactElement } from "react";
import { Button } from "@/components/ui/button";
import { api, type RouterOutputs } from "@/utils/trpc/api";

type PlayerSummaryProps = {
  initialProfile: RouterOutputs["profiles"]["getAuthedUserProfile"];
};

export function PlayerSummary({
  initialProfile,
}: PlayerSummaryProps): ReactElement {
  const profile = api.profiles.getAuthedUserProfile.useQuery(undefined, {
    initialData: initialProfile,
    refetchOnMount: "always",
    retry: false,
  });

  return (
    <section className="space-y-4" aria-labelledby="welcome">
      <h2
        id="welcome"
        className="font-sans text-base font-medium tracking-normal wrap-anywhere"
      >
        {profile.data.username}
      </h2>
      <dl className="bg-background/85 grid grid-cols-2 divide-x border-y">
        <div className="min-w-0 py-3 pr-3 sm:py-4">
          <dt className="text-muted-foreground text-sm">Total points</dt>
          <dd className="mt-1 font-mono text-2xl font-semibold wrap-anywhere sm:text-3xl">
            {profile.data.totalPoints}
          </dd>
        </div>
        <div className="min-w-0 py-3 pl-3 sm:py-4 sm:pl-5">
          <dt className="text-muted-foreground text-sm">Games finished</dt>
          <dd className="mt-1 font-mono text-2xl font-semibold wrap-anywhere sm:text-3xl">
            {profile.data.totalGamesPlayed}
          </dd>
        </div>
      </dl>
      {profile.isError && (
        <div className="flex flex-wrap items-center gap-3">
          <p role="alert" className="text-destructive text-sm">
            Couldn’t refresh your stats.
          </p>
          <Button
            variant="outline"
            size="sm"
            disabled={profile.isFetching}
            onClick={() => void profile.refetch()}
          >
            Refresh stats
          </Button>
        </div>
      )}
    </section>
  );
}
