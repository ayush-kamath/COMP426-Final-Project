import { z } from "zod";
import { NewUserInputSchema } from "@/server/models/profile";

export const SubjectSchema = z.object({
  id: z.uuid(),
});

export type Subject = z.infer<typeof SubjectSchema>;

export const LoginInputSchema = z.object({
  email: z
    .string()
    .trim()
    .pipe(z.email("Use an address like name@example.com.")),
  password: z.string().min(1, "Enter your password."),
});

export const SignupInputSchema = LoginInputSchema.extend({
  username: NewUserInputSchema.shape.username,
  password: z
    .string()
    .min(8, "Use at least 8 characters.")
    .max(128, "Use 128 characters or fewer."),
  confirmPassword: z.string(),
}).refine((input) => input.password === input.confirmPassword, {
  message: "Passwords do not match.",
  path: ["confirmPassword"],
});

export type AuthFormState = {
  error?: string;
  fieldErrors?: Partial<
    Record<"username" | "email" | "password" | "confirmPassword", string[]>
  >;
  values?: { username?: string; email?: string };
};
