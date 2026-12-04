import Link from "next/link";
import { NewGame } from "@/components/game/new-game";
import { PageHeading, Panel } from "@/components/ui/panel";

export default function HomePage() {
  return (
    <div className="stack-lg">
      <PageHeading
        title="Play Battleship"
        description="Place your fleet. Find theirs. Keep your ships afloat."
      />
      <div className="home-columns">
        <NewGame />
        <Panel title="How to play">
          <ol className="instructions">
            <li>Place five ships horizontally or vertically on your board.</li>
            <li>Choose a cell on the opponent’s board to attack.</li>
            <li>Sink all five enemy ships before the computer sinks yours.</li>
          </ol>
          <p className="text-muted-foreground">
            Unfinished games are saved.{" "}
            <Link href="/history">Continue a saved game</Link>.
          </p>
        </Panel>
      </div>
      <Panel title="Earn points">
        <p>
          Earn 10 points for each hit and 25 extra points for each ship sunk.
          Win for a bonus of 100 points on easy or 200 on hard.
        </p>
        <Link className="text-link" href="/leaderboard">
          View the leaderboard
        </Link>
      </Panel>
    </div>
  );
}
