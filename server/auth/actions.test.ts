import assert from "node:assert/strict";
import { before, beforeEach, mock, test } from "node:test";
import { TRPCError } from "@trpc/server";
import type { User } from "@supabase/supabase-js";

const user: User = {
  id: "a3557365-f9e6-4802-aa40-d0318a2af586",
  app_metadata: {},
  aud: "authenticated",
  created_at: "2026-01-01T00:00:00Z",
  user_metadata: { username: "Captain" },
};
const profile = {
  id: user.id,
  username: "Captain",
  avatarUrl: null,
  totalPoints: 0,
  totalGamesPlayed: 0,
};
let savedProfile: typeof profile | null;
let authCode: string | undefined;
let immediateSession: boolean;
let profileFailure: boolean;
let signupInput: unknown;
let createCount: number;
let authCalls: number;
let currentSubject: { id: string } | null;
let signoutScope: string | undefined;
let invalidated: string[];

class Navigation extends Error {
  constructor(public path: string) {
    super(path);
  }
}

const profiles = {
  async getAuthedUserProfile() {
    if (profileFailure) throw new Error("Database unavailable");
    if (!savedProfile) throw new TRPCError({ code: "NOT_FOUND" });
    return savedProfile;
  },
  async handleNewUser(input: { username: string }) {
    if (profileFailure) throw new Error("Database unavailable");
    createCount++;
    savedProfile ??= { ...profile, username: input.username };
    return { id: savedProfile.id, username: savedProfile.username };
  },
};

mock.module(
  new URL("../../utils/supabase/clients/server.ts", import.meta.url),
  {
    exports: {
      createSupabaseServerClient: async () => ({
        auth: {
          async signInWithPassword() {
            authCalls++;
            return {
              data: { user },
              error: authCode ? { code: authCode } : null,
            };
          },
          async signUp(input: unknown) {
            authCalls++;
            signupInput = input;
            return {
              data: { user, session: immediateSession ? { user } : null },
              error: authCode ? { code: authCode } : null,
            };
          },
          async signOut({ scope }: { scope: string }) {
            signoutScope = scope;
            return { error: authCode ? { code: authCode } : null };
          },
        },
      }),
    },
  },
);
mock.module(new URL("../api/root.ts", import.meta.url), {
  exports: {
    createCaller: ({ subject }: { subject: { id: string } }) => {
      assert.equal(subject.id, user.id);
      return { profiles };
    },
  },
});
mock.module(new URL("./session.ts", import.meta.url), {
  exports: {
    requireSubject: async () => {
      if (!currentSubject) throw new Navigation("/login");
      return currentSubject;
    },
  },
});
mock.module("next/cache", {
  exports: { revalidatePath: (path: string) => invalidated.push(path) },
});
mock.module("next/navigation", {
  exports: {
    redirect: (path: string) => {
      throw new Navigation(path);
    },
  },
});

let actions: typeof import("../../app/auth/actions");
before(async () => {
  actions = await import("../../app/auth/actions");
});
beforeEach(() => {
  savedProfile = null;
  authCode = undefined;
  immediateSession = true;
  profileFailure = false;
  signupInput = undefined;
  createCount = 0;
  authCalls = 0;
  currentSubject = { id: user.id };
  signoutScope = undefined;
  invalidated = [];
  user.user_metadata = { username: "Captain" };
});

function form(values: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}
const credentials = { email: "captain@example.com", password: "password123" };
const registration = {
  ...credentials,
  username: " Captain ",
  confirmPassword: "password123",
};
const navigatesTo = (path: string) => (error: unknown) =>
  error instanceof Navigation && error.path === path;

test("signup validates password confirmation before contacting Supabase", async () => {
  const state = await actions.signup(
    {},
    form({ ...registration, confirmPassword: "different" }),
  );
  assert.deepEqual(state.fieldErrors?.confirmPassword, [
    "Passwords do not match.",
  ]);
  assert.equal(authCalls, 0);
  assert.deepEqual(state.values, {
    username: registration.username,
    email: registration.email,
  });
  assert.equal(JSON.stringify(state).includes(credentials.password), false);
});

test("login validates credentials on the server before contacting Supabase", async () => {
  const state = await actions.login(
    {},
    form({ email: "invalid", password: "" }),
  );
  assert.ok(state.fieldErrors?.email);
  assert.ok(state.fieldErrors?.password);
  assert.equal(authCalls, 0);
});

test("signup without a session returns a recoverable error without creating a profile", async () => {
  immediateSession = false;
  const state = await actions.signup({}, form(registration));
  assert.match(state.error!, /try signing in/);
  assert.deepEqual(state.values, {
    username: "Captain",
    email: credentials.email,
  });
  assert.equal(createCount, 0);
  assert.equal(JSON.stringify(state).includes(credentials.password), false);
});

test("signup signs in immediately, initializes the profile, and redirects without an email callback", async () => {
  await assert.rejects(
    actions.signup({}, form(registration)),
    navigatesTo("/"),
  );
  assert.equal(savedProfile?.username, "Captain");
  assert.equal(createCount, 1);
  assert.deepEqual(invalidated, ["/"]);
  assert.deepEqual(signupInput, {
    ...credentials,
    options: { data: { username: "Captain" } },
  });
});

test("login creates a missing profile but keeps an existing username and score", async () => {
  await assert.rejects(actions.login({}, form(credentials)), navigatesTo("/"));
  assert.equal(createCount, 1);
  savedProfile = { ...profile, username: "Existing", totalPoints: 42 };
  await assert.rejects(actions.login({}, form(credentials)), navigatesTo("/"));
  assert.equal(createCount, 1);
  assert.equal(savedProfile.username, "Existing");
  assert.equal(savedProfile.totalPoints, 42);
});

test("incorrect credentials return a useful error without profile writes", async () => {
  authCode = "invalid_credentials";
  assert.match(
    (await actions.login({}, form(credentials))).error!,
    /incorrect/,
  );
  assert.equal(createCount, 0);
});

test("a profile failure keeps successful authentication and routes to recoverable setup", async () => {
  profileFailure = true;
  await assert.rejects(
    actions.login({}, form(credentials)),
    navigatesTo("/profile/setup"),
  );
});

test("missing or invalid username metadata requires profile setup", async () => {
  for (const username of [undefined, "   ", "a".repeat(33)]) {
    user.user_metadata = { username };
    await assert.rejects(
      actions.login({}, form(credentials)),
      navigatesTo("/profile/setup"),
    );
  }
  assert.equal(createCount, 0);
});

test("profile setup requires authentication, validates names, and uses the session identity", async () => {
  currentSubject = null;
  await assert.rejects(
    actions.completeProfile({}, form({ username: "Captain" })),
    navigatesTo("/login"),
  );
  currentSubject = { id: user.id };
  assert.ok(
    (await actions.completeProfile({}, form({ username: "  " }))).fieldErrors
      ?.username,
  );
  await assert.rejects(
    actions.completeProfile(
      {},
      form({ username: " New Captain ", userId: "someone-else" }),
    ),
    navigatesTo("/"),
  );
  assert.equal(savedProfile?.id, user.id);
  assert.equal(savedProfile?.username, "New Captain");
});

test("logout reports failures and redirects only after clearing the local session", async () => {
  authCode = "network_error";
  assert.ok((await actions.logout()).error);
  assert.deepEqual(invalidated, []);
  authCode = undefined;
  await assert.rejects(actions.logout(), navigatesTo("/login"));
  assert.equal(signoutScope, "local");
  assert.deepEqual(invalidated, ["/"]);
});

test("signup preserves successful authentication when profile initialization needs a retry", async () => {
  profileFailure = true;
  await assert.rejects(
    actions.signup({}, form(registration)),
    navigatesTo("/profile/setup"),
  );
});

test("duplicate signup and request limits return useful errors without profile writes", async () => {
  authCode = "user_already_exists";
  assert.match(
    (await actions.signup({}, form(registration))).error!,
    /already exists/,
  );
  authCode = "over_request_rate_limit";
  assert.match(
    (await actions.signup({}, form(registration))).error!,
    /Too many attempts/,
  );
  assert.equal(createCount, 0);
});
