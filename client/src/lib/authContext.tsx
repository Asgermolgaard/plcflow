import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { supabase, supabaseConfigured } from "./supabaseClient";
import type { User, Session } from "@supabase/supabase-js";

interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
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
  const [loading, setLoading] = useState(!supabaseConfigured);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      setUser(session?.user ?? null);
    });

    return () => subscription.unsubscribe();
  }, []);

  const signUp = async (email: string, password: string) => {
    if (!supabase) return { error: new Error("Auth not configured") };
    const { data, error } = await supabase.auth.signUp({ email, password });
    if (error) return { error };

    if (data.session?.access_token) {
      const mergeResult = await callMergeAnon(data.session.access_token);
      return { error: null, mergeResult };
    }
    return { error: null };
  };

  const signIn = async (email: string, password: string) => {
    if (!supabase) return { error: new Error("Auth not configured") };
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return { error };

    if (data.session?.access_token) {
      const mergeResult = await callMergeAnon(data.session.access_token);
      return { error: null, mergeResult };
    }
    return { error: null };
  };

  const signOut = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
  };

  return (
    <AuthContext.Provider value={{ user, session, loading, signUp, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}
