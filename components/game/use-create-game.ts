import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { api } from "@/utils/trpc/api";

type CreateGameAction = {
  mutation: ReturnType<typeof api.games.createGame.useMutation>;
  isCreating: boolean;
};

export function useCreateGame(): CreateGameAction {
  const router = useRouter();
  const utils = api.useUtils();
  const [navigating, startTransition] = useTransition();
  const mutation = api.games.createGame.useMutation({
    onSuccess(game) {
      void utils.games.getGames.invalidate();
      startTransition(() => router.push(`/games/${game.gameId}`));
    },
  });

  return { mutation, isCreating: mutation.isPending || navigating };
}
