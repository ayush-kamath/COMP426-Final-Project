import type { ReactElement } from "react";
import { Button } from "@/components/ui/button";

type RetryNoticeProps = {
  message: string;
  isRetrying: boolean;
  onRetry: () => void;
  retryLabel?: string;
};

export function RetryNotice({
  message,
  isRetrying,
  onRetry,
  retryLabel = "Try again",
}: RetryNoticeProps): ReactElement {
  return (
    <div className="bg-card flex flex-wrap items-center gap-3 rounded-lg border p-4">
      <p role="alert" className="text-destructive text-sm">
        {message}
      </p>
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={isRetrying}
        onClick={onRetry}
      >
        {isRetrying ? "Refreshing…" : retryLabel}
      </Button>
    </div>
  );
}
