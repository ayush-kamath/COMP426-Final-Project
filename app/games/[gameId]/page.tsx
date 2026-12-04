import { notFound } from "next/navigation";
import { z } from "zod";
import { GameScreen } from "@/components/game/game-screen";

export default async function GamePage({
  params,
}: {
  params: Promise<{ gameId: string }>;
}) {
  const { gameId } = await params;
  if (!z.uuid().safeParse(gameId).success) notFound();
  return <GameScreen key={gameId} gameId={gameId} />;
}
