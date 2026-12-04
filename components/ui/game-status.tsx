import type { RouterOutputs } from "@/utils/trpc/api";

type Status = RouterOutputs["games"]["getGame"]["status"];
const labels: Record<Status, string> = {
  setup: "Setup",
  active: "In progress",
  completed: "Completed",
  forfeited: "Forfeited",
};

export function GameStatus({ status }: { status: Status }) {
  return (
    <span className={`game-status status-${status}`}>{labels[status]}</span>
  );
}
