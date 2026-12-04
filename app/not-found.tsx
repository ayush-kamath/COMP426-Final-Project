import Link from "next/link";
import { Button } from "@/components/ui/button";
import { PageHeading } from "@/components/ui/panel";

export default function NotFound() {
  return (
    <div className="stack">
      <PageHeading
        title="Page not found"
        description="This page or game link is unavailable."
      />
      <Button asChild>
        <Link href="/">Back to games</Link>
      </Button>
    </div>
  );
}
