import { createClient, type SupabaseClient } from "@supabase/supabase-js";

interface SupabaseConfig {
  configured: boolean;
  url?: string;
  anonKey?: string;
}

let supabaseInstance: SupabaseClient | null = null;
let configPromise: Promise<SupabaseConfig> | null = null;
let isConfigured = false;

async function fetchSupabaseConfig(): Promise<SupabaseConfig> {
  try {
    const res = await fetch("/api/config/supabase");
    return await res.json();
  } catch {
    return { configured: false };
  }
}

function getConfigPromise(): Promise<SupabaseConfig> {
  if (!configPromise) {
    configPromise = fetchSupabaseConfig();
  }
  return configPromise;
}

export async function initSupabase(): Promise<SupabaseClient | null> {
  if (supabaseInstance) return supabaseInstance;
  
  const config = await getConfigPromise();
  
  if (config.configured && config.url && config.anonKey) {
    isConfigured = true;
    supabaseInstance = createClient(config.url, config.anonKey);
    return supabaseInstance;
  }
  
  console.warn("Supabase credentials not configured - auth features disabled");
  return null;
}

export function getSupabase(): SupabaseClient | null {
  return supabaseInstance;
}

export function getSupabaseConfigured(): boolean {
  return isConfigured;
}

export { supabaseInstance as supabase, isConfigured as supabaseConfigured };
