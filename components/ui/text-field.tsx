"use client";

import { useId, type ComponentProps } from "react";
import { cn } from "@/utils/cn";

export function TextField({
  label,
  hint,
  error,
  id,
  className,
  ...props
}: ComponentProps<"input"> & {
  label: string;
  hint?: string;
  error?: string;
}) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const descriptionId = `${inputId}-description`;
  return (
    <div className="field">
      <label htmlFor={inputId}>{label}</label>
      <input
        {...props}
        id={inputId}
        className={cn("text-input", className)}
        aria-invalid={!!error}
        aria-describedby={hint || error ? descriptionId : undefined}
      />
      {(hint || error) && (
        <p id={descriptionId} className={error ? "field-error" : "field-hint"}>
          {error ?? hint}
        </p>
      )}
    </div>
  );
}
