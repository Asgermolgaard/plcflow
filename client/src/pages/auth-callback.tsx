import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { initSupabase } from "@/lib/supabaseClient";
import { Loader2 } from "lucide-react";

export default function AuthCallback() {
  const [, setLocation] = useLocation();
  const [status, setStatus] = useState("Finishing sign-in...");

  useEffect(() => {
    async function handleCallback() {
      const supabase = await initSupabase();
      
      if (!supabase) {
        setStatus("Auth not configured");
        setTimeout(() => setLocation("/"), 2000);
        return;
      }

      let attempts = 0;
      const maxAttempts = 10;
      
      while (attempts < maxAttempts) {
        const { data: { session } } = await supabase.auth.getSession();
        
        if (session?.access_token) {
          try {
            await fetch("/api/auth/merge-anon", {
              method: "POST",
              headers: { Authorization: `Bearer ${session.access_token}` },
              credentials: "include",
            });
          } catch {
          }
          
          try {
            await fetch("/api/auth/signup-bonus", {
              method: "POST",
              headers: { Authorization: `Bearer ${session.access_token}` },
              credentials: "include",
            });
          } catch {
          }
          
          setLocation("/");
          return;
        }
        
        await new Promise(resolve => setTimeout(resolve, 200));
        attempts++;
      }
      
      setLocation("/");
    }

    handleCallback();
  }, [setLocation]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="flex flex-col items-center gap-4">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
        <p className="text-muted-foreground" data-testid="text-auth-status">{status}</p>
      </div>
    </div>
  );
}
