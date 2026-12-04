import type { UseQueryResult } from "@tanstack/react-query";
import { api, type RouterOutputs } from "@/utils/trpc/api";

type FriendsScope = {
  query: UseQueryResult<RouterOutputs["profiles"]["getFriends"], unknown>;
  refresh: () => Promise<void>;
};

export function useFriends(viewerId?: string): FriendsScope {
  const utils = api.useUtils();
  const input = viewerId ? { viewerId } : undefined;
  const query = api.profiles.getFriends.useQuery(input, {
    enabled: input !== undefined,
    staleTime: 0,
    retry: false,
  });

  async function refresh(): Promise<void> {
    if (input) await utils.profiles.getFriends.invalidate(input);
  }

  return { query, refresh };
}
