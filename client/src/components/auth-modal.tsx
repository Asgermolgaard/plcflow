import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/lib/authContext";
import { useToast } from "@/hooks/use-toast";
import { useCreditsBalance } from "@/hooks/useCreditsBalance";
import { Loader2, Gift } from "lucide-react";

interface AuthModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function AuthModal({ open, onOpenChange }: AuthModalProps) {
  const [mode, setMode] = useState<"login" | "signup" | "forgot">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [forgotSent, setForgotSent] = useState(false);
  const { signIn, signUp } = useAuth();
  const { toast } = useToast();
  const { refreshBalance } = useCreditsBalance();

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const { initSupabase } = await import("@/lib/supabaseClient");
      const supabase = await initSupabase();
      if (!supabase) {
        setError("Authentication service not available");
        return;
      }

      await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: "https://plcflow.com/auth/update-password",
      });

      setForgotSent(true);
    } catch (err) {
      setError("An unexpected error occurred");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const result = mode === "login" 
        ? await signIn(email, password) 
        : await signUp(email, password);

      if (result.error) {
        setError(result.error.message);
      } else {
        if (result.mergeResult?.merged && result.mergeResult.transferred) {
          toast({
            title: "Credits Transferred",
            description: `${result.mergeResult.transferred.toLocaleString()} credits were transferred to your account.`,
          });
        }
        
        if (mode === "signup") {
          try {
            const { getSupabase } = await import("@/lib/supabaseClient");
            const supabase = getSupabase();
            if (supabase) {
              const { data: { session: sess } } = await supabase.auth.getSession();
              if (sess?.access_token) {
                const bonusRes = await fetch("/api/auth/signup-bonus", {
                  method: "POST",
                  headers: { Authorization: `Bearer ${sess.access_token}` },
                  credentials: "include",
                });
                const bonusData = await bonusRes.json();
                if (bonusData.granted) {
                  toast({
                    title: "Signup Bonus Applied",
                    description: `+${bonusData.amount.toLocaleString()} signup bonus credits added to your account.`,
                  });
                }
              }
            }
          } catch (bonusError) {
            console.error("Failed to grant signup bonus:", bonusError);
          }
        }
        
        refreshBalance();
        
        toast({
          title: mode === "login" ? "Signed In" : "Account Created",
          description: mode === "login" 
            ? "Welcome back!" 
            : "Check your email to confirm your account.",
        });
        onOpenChange(false);
        setEmail("");
        setPassword("");
      }
    } catch (err) {
      setError("An unexpected error occurred");
    } finally {
      setLoading(false);
    }
  };

  const resetState = () => {
    setError(null);
    setForgotSent(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle data-testid="text-auth-title">
            {mode === "forgot" ? "Reset Password" : mode === "login" ? "Sign In" : "Create Account"}
          </DialogTitle>
          <DialogDescription>
            {mode === "forgot"
              ? "Enter your email and we'll send you a link to reset your password."
              : mode === "login" 
                ? "Sign in to save your credits and access them anywhere." 
                : "Create an account to save your progress and credits."}
          </DialogDescription>
          {mode === "signup" && (
            <div className="flex items-center gap-2 mt-3 p-3 rounded-md bg-primary/10 text-sm" data-testid="text-signup-bonus-info">
              <Gift className="w-4 h-4 text-primary flex-shrink-0" />
              <span>Create an account and get <strong>+10,000 credits</strong></span>
            </div>
          )}
        </DialogHeader>

        {mode === "forgot" ? (
          forgotSent ? (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground" data-testid="text-forgot-success">
                If an account exists for that email, we've sent a password reset link. Please check your inbox.
              </p>
              <Button
                type="button"
                variant="ghost"
                className="w-full"
                onClick={() => { setMode("login"); resetState(); }}
                data-testid="button-back-to-login"
              >
                Back to Sign In
              </Button>
            </div>
          ) : (
            <form onSubmit={handleForgotPassword} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="forgot-email">Email</Label>
                <Input
                  id="forgot-email"
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  data-testid="input-forgot-email"
                />
              </div>
              {error && (
                <p className="text-sm text-destructive" data-testid="text-auth-error">{error}</p>
              )}
              <div className="flex flex-col gap-3">
                <Button type="submit" disabled={loading} data-testid="button-forgot-submit">
                  {loading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                  Send Reset Link
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => { setMode("login"); resetState(); }}
                  data-testid="button-back-to-login"
                >
                  Back to Sign In
                </Button>
              </div>
            </form>
          )
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                data-testid="input-auth-email"
              />
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="password">Password</Label>
                {mode === "login" && (
                  <button
                    type="button"
                    className="text-xs text-muted-foreground hover:text-foreground"
                    onClick={() => { setMode("forgot"); resetState(); }}
                    data-testid="button-forgot-password"
                  >
                    Forgot your password?
                  </button>
                )}
              </div>
              <Input
                id="password"
                type="password"
                placeholder="Enter password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
                data-testid="input-auth-password"
              />
            </div>
            {error && (
              <p className="text-sm text-destructive" data-testid="text-auth-error">{error}</p>
            )}
            <div className="flex flex-col gap-3">
              <Button type="submit" disabled={loading} data-testid="button-auth-submit">
                {loading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                {mode === "login" ? "Sign In" : "Sign Up"}
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  setMode(mode === "login" ? "signup" : "login");
                  resetState();
                }}
                data-testid="button-auth-toggle"
              >
                {mode === "login" ? "Need an account? Sign up" : "Already have an account? Sign in"}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
