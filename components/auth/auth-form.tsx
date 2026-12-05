"use client";

import { useActionState, type ComponentProps, type ReactElement } from "react";
import { completeProfile, login, signup } from "@/app/auth/actions";
import { Button } from "@/components/ui/button";
import type { AuthFormState } from "@/server/models/auth";
import { cn } from "@/utils/cn";

const formModes = {
  login: { submit: login, label: "Sign in", pendingLabel: "Signing in…" },
  signup: {
    submit: signup,
    label: "Create account",
    pendingLabel: "Creating account…",
  },
  profile: {
    submit: completeProfile,
    label: "Save username",
    pendingLabel: "Saving username…",
  },
};

type FieldProps = ComponentProps<"input"> & {
  label: string;
  errors?: string[];
  hint?: string;
  name: string;
};

function Field({
  label,
  errors,
  hint,
  name,
  ...props
}: FieldProps): ReactElement {
  const error = errors?.join(" ");
  const description = error || hint;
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
        aria-invalid={error ? true : undefined}
        aria-describedby={description ? `${name}-help` : undefined}
        className="bg-card border-input focus-visible:outline-ring aria-invalid:border-destructive h-11 w-full rounded-md border px-3 text-base focus-visible:outline-2 focus-visible:outline-offset-2"
      />
      {description ? (
        <p
          id={`${name}-help`}
          className={
            error ? "text-destructive text-sm" : "text-muted-foreground text-sm"
          }
        >
          {description}
        </p>
      ) : null}
    </div>
  );
}

type AuthFormProps = { mode: keyof typeof formModes; className?: string };

export function AuthForm({ mode, className }: AuthFormProps): ReactElement {
  const { submit, label, pendingLabel } = formModes[mode];
  const isSignup = mode === "signup";
  const [state, action, pending] = useActionState<AuthFormState, FormData>(
    submit,
    {},
  );

  return (
    <form
      action={action}
      className={cn("bg-card rounded-lg border p-5 sm:p-6", className)}
      aria-busy={pending}
    >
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
            hint="Your public name. Use 1 to 32 characters."
          />
        ) : null}
        {mode !== "profile" ? (
          <>
            <Field
              label="Email address"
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
              autoComplete={isSignup ? "new-password" : "current-password"}
              minLength={isSignup ? 8 : undefined}
              maxLength={isSignup ? 128 : undefined}
              errors={state.fieldErrors?.password}
              hint={isSignup ? "Use 8 to 128 characters." : undefined}
            />
            {isSignup ? (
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
          {pending ? pendingLabel : label}
        </Button>
      </fieldset>
      <div aria-live="polite" aria-atomic="true">
        {state.error ? (
          <p className="text-destructive mt-3 text-sm">{state.error}</p>
        ) : null}
        {state.fieldErrors ? (
          <p className="sr-only">Check the marked fields.</p>
        ) : null}
      </div>
    </form>
  );
}
