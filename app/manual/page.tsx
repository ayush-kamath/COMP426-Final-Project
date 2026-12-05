import type { Metadata } from "next";
import Link from "next/link";
import { LogoutButton } from "@/components/auth/logout-button";
import { Button } from "@/components/ui/button";
import { requireSubject } from "@/server/auth/session";
import { SCORING, victoryBonus } from "@/server/game/rules";
import {
  BOARD_SIZE,
  SHIP_LENGTHS,
  SHIP_NAMES,
  ShipTypeSchema,
} from "@/server/models/game";

export const metadata: Metadata = {
  title: "Game manual | Battleship Online",
  description:
    "Learn to place your fleet, play Battleship, understand the board symbols, earn points, and follow other players.",
};

const sections = [
  { id: "setup", label: "Set up your fleet" },
  { id: "playing", label: "How to play" },
  { id: "symbols", label: "Board symbols" },
  { id: "points", label: "Points" },
  { id: "leaderboard", label: "Leaderboard" },
  { id: "following", label: "Following list" },
];
export default async function ManualPage() {
  await requireSubject();
  return (
    <main className="mx-auto max-w-4xl space-y-8 px-4 py-6 sm:px-6 sm:py-10">
      <nav
        aria-label="Manual navigation"
        className="flex flex-wrap items-start gap-2"
      >
        <Link
          href="/"
          className="text-muted-foreground mr-auto inline-flex min-h-10 items-center text-sm underline underline-offset-4"
        >
          Back to home
        </Link>
        <Button asChild variant="ghost">
          <Link href="/leaderboard">Leaderboard</Link>
        </Button>
        <Button asChild variant="ghost">
          <Link href="/friends">Following list</Link>
        </Button>
        <LogoutButton />
      </nav>
      <header className="console-panel space-y-3 p-5 sm:p-8">
        <p className="text-muted-foreground text-sm">Battleship Online</p>
        <h1 className="text-3xl font-bold sm:text-4xl">Game manual</h1>
        <p>Find and sink the computer’s five ships before it sinks yours.</p>
      </header>
      <nav
        aria-label="Manual sections"
        className="flex flex-wrap gap-x-5 gap-y-3 text-sm"
      >
        {sections.map((section) => (
          <a
            key={section.id}
            href={`#${section.id}`}
            className="py-1 underline underline-offset-4"
          >
            {section.label}
          </a>
        ))}
      </nav>

      <section
        id="setup"
        aria-labelledby="setup-heading"
        className="bg-card scroll-mt-6 space-y-4 rounded-lg border p-5 sm:p-6"
      >
        <h2 id="setup-heading" className="text-xl font-semibold">
          Set up your fleet
        </h2>
        <ol className="list-decimal space-y-3 pl-5">
          <li>
            Choose Easy or Hard on the home page, then{" "}
            <strong>Arrange fleet</strong>.
          </li>
          <li>
            Select a ship and click its starting square in{" "}
            <strong>Your waters</strong>. Press <kbd>Space</kbd> to rotate. Use
            arrow keys and Enter for keyboard placement.
          </li>
          <li>
            Ships must fit on the board without overlapping; touching is
            allowed. Select a placed ship to move it.
          </li>
          <li>
            Use <strong>Randomize fleet</strong> or <strong>Clear fleet</strong>{" "}
            as needed. Place all five ships, then <strong>Confirm fleet</strong>{" "}
            to begin.
          </li>
        </ol>
        <dl className="grid grid-cols-2 gap-3 border-t pt-4 sm:grid-cols-3">
          {ShipTypeSchema.options.map((type) => (
            <div key={type}>
              <dt className="font-medium">{SHIP_NAMES[type]}</dt>
              <dd className="text-muted-foreground text-sm">
                {SHIP_LENGTHS[type]}{" "}
                {SHIP_LENGTHS[type] === 1 ? "square" : "squares"}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section
        id="playing"
        aria-labelledby="playing-heading"
        className="bg-card scroll-mt-6 space-y-4 rounded-lg border p-5 sm:p-6"
      >
        <h2 id="playing-heading" className="text-xl font-semibold">
          How to play
        </h2>
        <ul className="list-disc space-y-3 pl-5">
          <li>
            You fire first, then alternate turns with the computer. Click an
            untried square in <strong>Enemy waters</strong>, or use arrow keys
            and Enter/Space.
          </li>
          <li>
            Enemy ships are hidden. Hit every square of a ship to sink it; sink
            all five before the computer sinks yours.
          </li>
          <li>
            <strong>Easy</strong> guesses randomly. <strong>Hard</strong>{" "}
            targets adjacent squares after a hit.
          </li>
          <li>
            Turns save automatically. Use <strong>Resume battle</strong> on the
            home page to continue; completed results appear under Past games.
          </li>
          <li>
            <strong>Forfeit game</strong> is available after fleet confirmation.
            Confirming ends the game permanently, marks it forfeited, and awards
            0 points.
          </li>
        </ul>
      </section>

      <section
        id="symbols"
        aria-labelledby="symbols-heading"
        className="bg-card scroll-mt-6 space-y-4 rounded-lg border p-5 sm:p-6"
      >
        <h2 id="symbols-heading" className="text-xl font-semibold">
          Board symbols
        </h2>
        <dl className="space-y-4">
          <div className="flex gap-4">
            <span
              aria-hidden="true"
              className="grid size-10 shrink-0 place-items-center rounded border text-2xl font-bold text-red-700"
            >
              ×
            </span>
            <div>
              <dt className="font-semibold">Hit</dt>
              <dd className="text-muted-foreground">A shot hit a ship.</dd>
            </div>
          </div>
          <div className="flex gap-4">
            <span
              aria-hidden="true"
              className="grid size-10 shrink-0 place-items-center rounded border text-xs"
            >
              miss
            </span>
            <div>
              <dt className="font-semibold">Miss</dt>
              <dd className="text-muted-foreground">
                A shot landed in empty water.
              </dd>
            </div>
          </div>
          <div className="flex gap-4">
            <span
              aria-hidden="true"
              className="size-10 shrink-0 rounded border"
            />
            <div>
              <dt className="font-semibold">Unmarked enemy square</dt>
              <dd className="text-muted-foreground">Not yet attacked.</dd>
            </div>
          </div>
          <div className="flex gap-4">
            <span
              aria-hidden="true"
              className="border-ring size-10 shrink-0 rounded border-2"
            />
            <div>
              <dt className="font-semibold">Outlined square</dt>
              <dd className="text-muted-foreground">
                The latest shot during battle.
              </dd>
            </div>
          </div>
          <div>
            <dt className="font-semibold">Ship images and “Sunk”</dt>
            <dd className="text-muted-foreground">
              Images show your ship positions. “Sunk” means every square of that
              ship was hit; Enemy ships sunk tracks your progress.
            </dd>
          </div>
          <div>
            <dt className="font-semibold">Invalid placement preview</dt>
            <dd className="text-muted-foreground">
              Red or × during setup means overlap or off-board placement. Move
              or rotate the ship.
            </dd>
          </div>
        </dl>
      </section>

      <section
        id="points"
        aria-labelledby="points-heading"
        className="bg-card scroll-mt-6 space-y-4 rounded-lg border p-5 sm:p-6"
      >
        <h2 id="points-heading" className="text-xl font-semibold">
          Points
        </h2>
        <p>Points are added to your lifetime total when a game ends.</p>
        <dl className="space-y-3">
          <div className="flex flex-wrap justify-between gap-x-4">
            <dt>Each hit</dt>
            <dd className="font-semibold">+{SCORING.hit} points</dd>
          </div>
          <div className="flex flex-wrap justify-between gap-x-4">
            <dt>Each ship sunk (plus hit points)</dt>
            <dd className="font-semibold">+{SCORING.sunk} points</dd>
          </div>
          <div className="flex flex-wrap justify-between gap-x-4">
            <dt>Easy win bonus</dt>
            <dd className="font-semibold">+{victoryBonus("easy")} points</dd>
          </div>
          <div className="flex flex-wrap justify-between gap-x-4">
            <dt>Hard win bonus</dt>
            <dd className="font-semibold">+{victoryBonus("hard")} points</dd>
          </div>
          <div>
            <dt className="font-medium">Efficiency bonus for a win</dt>
            <dd className="text-muted-foreground">
              {SCORING.efficiencyPerUntriedCell} × ({BOARD_SIZE * BOARD_SIZE} −
              your total guesses). Fewer guesses earn more points.
            </dd>
          </div>
        </dl>
        <p className="text-muted-foreground">
          A loss earns your hit and sinking points. A forfeit earns 0 points.
          Win and efficiency bonuses apply only to wins.
        </p>
      </section>

      <section
        id="leaderboard"
        aria-labelledby="leaderboard-heading"
        className="bg-card scroll-mt-6 space-y-4 rounded-lg border p-5 sm:p-6"
      >
        <h2 id="leaderboard-heading" className="text-xl font-semibold">
          Leaderboard
        </h2>
        <p>
          The{" "}
          <Link href="/leaderboard" className="underline underline-offset-4">
            leaderboard
          </Link>{" "}
          ranks players by lifetime points, highest first. Tied players share a
          rank.
        </p>
      </section>

      <section
        id="following"
        aria-labelledby="following-heading"
        className="bg-card scroll-mt-6 space-y-4 rounded-lg border p-5 sm:p-6"
      >
        <h2 id="following-heading" className="text-xl font-semibold">
          Following list
        </h2>
        <p>
          Select <strong>Follow</strong> beside a player on the leaderboard.
          Open{" "}
          <Link href="/friends" className="underline underline-offset-4">
            Following list
          </Link>{" "}
          to see their total points or <strong>Unfollow</strong> them. Following
          is one-way; they do not automatically follow you back.
        </p>
      </section>
    </main>
  );
}
