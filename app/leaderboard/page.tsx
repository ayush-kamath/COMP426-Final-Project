import { Leaderboard } from "@/components/players/leaderboard";
import { PageHeading } from "@/components/ui/panel";

export default function LeaderboardPage() {
  return (
    <div className="stack-lg">
      <PageHeading
        title="Leaderboard"
        description="See how your lifetime points compare."
      />
      <Leaderboard />
    </div>
  );
}
