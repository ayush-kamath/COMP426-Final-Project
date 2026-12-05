"use client";

import Image from "next/image";
import { useState } from "react";
import { cn } from "@/utils/cn";

function AvatarImage({ url }: { url: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;

  return (
    <Image
      src={url}
      alt=""
      fill
      unoptimized
      className="object-cover"
      onError={() => setFailed(true)}
    />
  );
}

export function PlayerAvatar({
  username,
  url,
  className,
}: {
  username: string;
  url: string | null;
  className?: string;
}) {
  const initials = Array.from(username.trim())
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <span
      aria-hidden="true"
      className={cn(
        "bg-secondary text-secondary-foreground relative grid size-10 shrink-0 place-items-center overflow-hidden rounded-full border font-mono text-sm font-semibold",
        className,
      )}
    >
      {initials || "?"}
      {url && <AvatarImage key={url} url={url} />}
    </span>
  );
}
