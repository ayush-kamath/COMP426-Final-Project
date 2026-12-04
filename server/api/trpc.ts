import "server-only";
import { initTRPC, TRPCError } from "@trpc/server";
import superjson from "superjson";
import { z } from "zod";
import { getSubject } from "@/utils/supabase/auth";
import { getDb, type Database } from "@/server/db";
import type { Subject } from "@/server/models/auth";

export type TRPCContext = { subject: Subject | null; db?: Database };

export async function createTRPCContext(): Promise<TRPCContext> {
  return { subject: await getSubject() };
}

const t = initTRPC.context<typeof createTRPCContext>().create({
  transformer: superjson,
  errorFormatter({ shape, error }) {
    return {
      ...shape,
      data: {
        ...shape.data,
        zodError:
          error.cause instanceof z.ZodError
            ? z.flattenError(error.cause)
            : null,
      },
    };
  },
});

export const createTRPCRouter = t.router;
export const createCallerFactory = t.createCallerFactory;
export const publicProcedure = t.procedure;

export const protectedProcedure = publicProcedure.use(({ ctx, next }) => {
  if (!ctx.subject) {
    throw new TRPCError({ code: "UNAUTHORIZED" });
  }

  return next({ ctx: { subject: ctx.subject } });
});

// Database access stays lazy so health/session checks also work before database setup.
const withDatabase = t.middleware(({ ctx, next }) =>
  next({ ctx: { db: ctx.db ?? getDb() } }),
);

export const databaseProcedure = publicProcedure.use(withDatabase);
export const protectedDatabaseProcedure = protectedProcedure.use(withDatabase);
