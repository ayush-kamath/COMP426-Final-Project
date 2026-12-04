"use client";

import { useActionState, type ComponentProps } from "react";
import { completeProfile, login, signup } from "@/app/auth/actions";
import { Button } from "@/components/ui/button";
import type { AuthFormState } from "@/server/models/auth";

const actions = { login, signup, profile: completeProfile };
const labels = {
  login: "Sign in",
  signup: "Create account",
  profile: "Save username",
};

function Field({
  label,
  errors,
  hint,
  name,
  ...props
}: ComponentProps<"input"> & {
  label: string;
  errors?: string[];
  hint?: string;
  name: string;
}) {
  const description = errors?.length ? errors.join(" ") : hint;
  return (
    <div className="space-y-1.5">
      <label htmlFor={name} className="block text-sm font-medium">
        {label}
      </label>
      <input
        {...props}
        id={name}
        name={name}
        required
        aria-invalid={errors?.length ? true : undefined}
        aria-describedby={description ? `${name}-help` : undefined}
        className="bg-background focus-visible:ring-ring h-10 w-full rounded-md border px-3 text-base outline-none focus-visible:ring-2"
      />
      {description ? (
        <p
          id={`${name}-help`}
          className={
            errors?.length
              ? "text-destructive text-sm"
              : "text-muted-foreground text-sm"
          }
        >
          {description}
        </p>
      ) : null}
    </div>
  );
}

export function AuthForm({ mode }: { mode: keyof typeof actions }) {
  const [state, action, pending] = useActionState<AuthFormState, FormData>(
    actions[mode],
    {},
  );

  return (
    <form action={action} className="space-y-4" aria-busy={pending}>
      <fieldset disabled={pending} className="space-y-4 disabled:opacity-60">
        {mode !== "login" ? (
          <Field
            label="Username"
            name="username"
            autoComplete="nickname"
            minLength={1}
            maxLength={32}
            defaultValue={state.values?.username}
            errors={state.fieldErrors?.username}
            hint="1–32 characters. This is your public display name."
          />
        ) : null}
        {mode !== "profile" ? (
          <>
            <Field
              label="Email"
              name="email"
              type="email"
              autoComplete="email"
              defaultValue={state.values?.email}
              errors={state.fieldErrors?.email}
            />
            <Field
              label="Password"
              name="password"
              type="password"
              autoComplete={
                mode === "signup" ? "new-password" : "current-password"
              }
              minLength={mode === "signup" ? 8 : undefined}
              maxLength={mode === "signup" ? 128 : undefined}
              errors={state.fieldErrors?.password}
              hint={
                mode === "signup" ? "Use at least 8 characters." : undefined
              }
            />
            {mode === "signup" ? (
              <Field
                label="Confirm password"
                name="confirmPassword"
                type="password"
                autoComplete="new-password"
                errors={state.fieldErrors?.confirmPassword}
              />
            ) : null}
          </>
        ) : null}
        <Button type="submit" className="w-full" disabled={pending}>
          {pending ? "Please wait…" : labels[mode]}
        </Button>
      </fieldset>
      <div aria-live="polite" aria-atomic="true">
        {state.error ? (
          <p className="text-destructive text-sm">{state.error}</p>
        ) : null}
        {state.fieldErrors ? (
          <p className="sr-only">Please check the highlighted fields.</p>
        ) : null}
      </div>
    </form>
  );
}
