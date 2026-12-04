"use client";

import { useActionState, type ComponentProps, type ReactElement } from "react";
import { completeProfile, login, signup } from "@/app/auth/actions";
import { Button } from "@/components/ui/button";
import type { AuthFormState } from "@/server/models/auth";

const formModes = {
  login: { submit: login, label: "Sign in" },
  signup: { submit: signup, label: "Create account" },
  profile: { submit: completeProfile, label: "Save username" },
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

type AuthFormProps = { mode: keyof typeof formModes };

export function AuthForm({ mode }: AuthFormProps): ReactElement {
  const { submit, label } = formModes[mode];
  const isSignup = mode === "signup";
  const [state, action, pending] = useActionState<AuthFormState, FormData>(
    submit,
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
              autoComplete={isSignup ? "new-password" : "current-password"}
              minLength={isSignup ? 8 : undefined}
              maxLength={isSignup ? 128 : undefined}
              errors={state.fieldErrors?.password}
              hint={isSignup ? "Use at least 8 characters." : undefined}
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
          {pending ? "Please wait…" : label}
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
