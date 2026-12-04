"use client";

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { User } from "@supabase/supabase-js";
import { createSupabaseComponentClient } from "@/utils/supabase/clients/component";
import { getSupabaseConfig } from "@/utils/supabase/config";

type AuthContextValue = {
  user: User | null;
  loading: boolean;
  client: ReturnType<typeof createSupabaseComponentClient> | null;
};
const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [client] = useState(() =>
    getSupabaseConfig() ? createSupabaseComponentClient() : null,
  );
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(!!client);
  const previousUserId = useRef<string | null>(null);
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!client) return;
    const { data } = client.auth.onAuthStateChange((_event, session) => {
      const nextUser = session?.user ?? null;
      if (previousUserId.current !== (nextUser?.id ?? null)) {
        queryClient.clear();
        previousUserId.current = nextUser?.id ?? null;
      }
      setUser(nextUser);
      setLoading(false);
    });
    return () => data.subscription.unsubscribe();
  }, [client, queryClient]);

  return (
    <AuthContext.Provider value={{ user, loading, client }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth requires AuthProvider.");
  return context;
}
