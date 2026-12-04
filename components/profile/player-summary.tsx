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
      <h2 id="welcome" className="text-xl font-medium">
        Welcome, {profile.data.username}.
      </h2>
      <dl className="grid grid-cols-2 gap-4 rounded-md border p-4">
        <div>
          <dt className="text-muted-foreground text-sm">Total points</dt>
          <dd className="mt-1 text-2xl font-semibold">
            {profile.data.totalPoints}
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground text-sm">Games played</dt>
          <dd className="mt-1 text-2xl font-semibold">
            {profile.data.totalGamesPlayed}
          </dd>
        </div>
      </dl>
      {profile.isError && (
        <div className="flex flex-wrap items-center gap-3">
          <p role="alert" className="text-destructive text-sm">
            Could not refresh your stats. The last loaded totals are shown.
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
