import { z } from "zod";

export const SubjectSchema = z.object({
  id: z.uuid(),
});

export type Subject = z.infer<typeof SubjectSchema>;
