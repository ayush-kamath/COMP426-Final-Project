import { createTRPCRouter, protectedProcedure, publicProcedure } from "../trpc";
import { SubjectSchema } from "@/server/models/auth";
import { HealthSchema } from "@/server/models/system";

export const systemRouter = createTRPCRouter({
  health: publicProcedure.output(HealthSchema).query(() => ({ status: "ok" })),
  session: protectedProcedure
    .output(SubjectSchema)
    .query(({ ctx }) => ctx.subject),
});
