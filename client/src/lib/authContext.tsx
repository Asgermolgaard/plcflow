import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { initSupabase, getSupabase } from "./supabaseClient";
import type { User, Session, SupabaseClient } from "@supabase/supabase-js";
import { queryClient } from "./queryClient";

interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
  configured: boolean;
  signUp: (email: string, password: string) => Promise<{ error: Error | null; mergeResult?: MergeResult }>;
  signIn: (email: string, password: string) => Promise<{ error: Error | null; mergeResult?: MergeResult }>;
  signOut: () => Promise<void>;
}

interface MergeResult {
  ok: boolean;
  merged: boolean;
  transferred?: number;
  reason?: string;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return context;
}

async function callMergeAnon(token: string): Promise<MergeResult> {
  try {
    const res = await fetch("/api/auth/merge-anon", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      credentials: "include",
    });
    return await res.json();
  } catch {
    return { ok: false, merged: false, reason: "fetch_failed" };
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [configured, setConfigured] = useState(false);
  const [supabase, setSupabase] = useState<SupabaseClient | null>(null);

  useEffect(() => {
    let unsubscribe: (() => void) | undefined;

    initSupabase().then((client) => {
      setSupabase(client);
      setConfigured(!!client);

      if (!client) {
        setLoading(false);
        return;
      }

      client.auth.getSession().then(({ data: { session } }) => {
        setSession(session);
        setUser(session?.user ?? null);
        setLoading(false);
      });

      const { data: { subscription } } = client.auth.onAuthStateChange((_event, session) => {
        setSession(session);
        setUser(session?.user ?? null);
      });

      unsubscribe = () => subscription.unsubscribe();
    });

    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, []);

  const signUp = async (email: string, password: string) => {
    const client = getSupabase();
    if (!client) return { error: new Error("Auth not configured") };
    const { data, error } = await client.auth.signUp({ email, password });
    if (error) return { error };

    if (data.session?.access_token) {
      const mergeResult = await callMergeAnon(data.session.access_token);
      return { error: null, mergeResult };
    }
    return { error: null };
  };

  const signIn = async (email: string, password: string) => {
    const client = getSupabase();
    if (!client) return { error: new Error("Auth not configured") };
    const { data, error } = await client.auth.signInWithPassword({ email, password });
    if (error) return { error };

    if (data.session?.access_token) {
      const mergeResult = await callMergeAnon(data.session.access_token);
      return { error: null, mergeResult };
    }
    return { error: null };
  };

  const signOut = async () => {
    const client = getSupabase();
    if (!client) return;
    await client.auth.signOut();
    queryClient.removeQueries({ queryKey: ['/api/balance', 'user'] });
    queryClient.invalidateQueries({ queryKey: ['/api/balance'] });
  };

  return (
    <AuthContext.Provider value={{ user, session, loading, configured, signUp, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}
