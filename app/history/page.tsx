import { GameHistory } from "@/components/game/game-history";
import { PageHeading } from "@/components/ui/panel";

export default function HistoryPage() {
  return (
    <div className="stack-lg">
      <PageHeading
        title="Game history"
        description="Continue an unfinished game or revisit a past result."
      />
      <GameHistory />
    </div>
  );
}
