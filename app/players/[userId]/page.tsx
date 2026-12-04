import { notFound } from "next/navigation";
import { z } from "zod";
import { PublicProfile } from "@/components/players/profile";
import { PageHeading } from "@/components/ui/panel";

export default async function PlayerPage({
  params,
}: {
  params: Promise<{ userId: string }>;
}) {
  const { userId } = await params;
  if (!z.uuid().safeParse(userId).success) notFound();
  return (
    <div className="stack-lg">
      <PageHeading title="Player profile" />
      <PublicProfile userId={userId} />
    </div>
  );
}
