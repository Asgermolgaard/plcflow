import { useState, useEffect } from "react";
import { Link, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Loader2, CheckCircle, AlertCircle } from "lucide-react";
import { getSupabase, initSupabase } from "@/lib/supabaseClient";

type PageState = "loading" | "ready" | "success" | "error";

export default function UpdatePassword() {
  const [, setLocation] = useLocation();
  const [pageState, setPageState] = useState<PageState>("loading");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function handleRecovery() {
      await initSupabase();
      const supabase = getSupabase();
      if (!supabase) {
        setPageState("error");
        setError("Authentication service not available.");
        return;
      }

      const hash = window.location.hash;
      const params = new URLSearchParams(hash.replace("#", "?"));
      const accessToken = params.get("access_token");
      const refreshToken = params.get("refresh_token");
      const type = params.get("type");

      if (type === "recovery" && accessToken && refreshToken) {
        const { error: sessionError } = await supabase.auth.setSession({
          access_token: accessToken,
          refresh_token: refreshToken,
        });

        if (sessionError) {
          setPageState("error");
          setError("This reset link is invalid or has expired. Please request a new one.");
          return;
        }

        window.history.replaceState(null, "", window.location.pathname);
        setPageState("ready");
        return;
      }

      const urlParams = new URLSearchParams(window.location.search);
      const code = urlParams.get("code");

      if (code) {
        const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
        if (exchangeError) {
          setPageState("error");
          setError("This reset link is invalid or has expired. Please request a new one.");
          return;
        }
        window.history.replaceState(null, "", window.location.pathname);
        setPageState("ready");
        return;
      }

      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        setPageState("ready");
        return;
      }

      setPageState("error");
      setError("This reset link is invalid or has expired. Please request a new one.");
    }

    handleRecovery();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setSubmitting(true);

    try {
      const supabase = getSupabase();
      if (!supabase) {
        setError("Authentication service not available.");
        return;
      }

      const { error: updateError } = await supabase.auth.updateUser({ password });

      if (updateError) {
        setError(updateError.message);
        return;
      }

      await supabase.auth.signOut();
      setPageState("success");
    } catch {
      setError("An unexpected error occurred.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col app-bg">
      <header className="sticky top-0 z-50 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between gap-4 h-16">
            <Link href="/" className="flex items-center gap-3 hover-elevate rounded-lg p-1 -ml-1" data-testid="link-home">
              <img src="/favicon.png" alt="plcflow" className="w-10 h-10 rounded-lg" />
              <div>
                <h1 className="text-lg font-semibold tracking-tight">plcflow</h1>
                <p className="text-xs text-muted-foreground hidden sm:block">
                  AI-Powered PLC Platform
                </p>
              </div>
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <Card className="w-full max-w-md">
          {pageState === "loading" && (
            <>
              <CardHeader>
                <CardTitle data-testid="text-update-title">Verifying Reset Link</CardTitle>
                <CardDescription>Please wait while we verify your reset link...</CardDescription>
              </CardHeader>
              <CardContent className="flex justify-center py-8">
                <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" data-testid="loader-verifying" />
              </CardContent>
            </>
          )}

          {pageState === "error" && (
            <>
              <CardHeader>
                <CardTitle className="flex items-center gap-2" data-testid="text-update-title">
                  <AlertCircle className="w-5 h-5 text-destructive" />
                  Reset Failed
                </CardTitle>
                <CardDescription>{error}</CardDescription>
              </CardHeader>
              <CardContent>
                <Button asChild className="w-full" data-testid="button-back-home">
                  <Link href="/">Back to Home</Link>
                </Button>
              </CardContent>
            </>
          )}

          {pageState === "ready" && (
            <>
              <CardHeader>
                <CardTitle data-testid="text-update-title">Set New Password</CardTitle>
                <CardDescription>Enter your new password below.</CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="new-password">New Password</Label>
                    <Input
                      id="new-password"
                      type="password"
                      placeholder="At least 8 characters"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      minLength={8}
                      data-testid="input-new-password"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="confirm-password">Confirm Password</Label>
                    <Input
                      id="confirm-password"
                      type="password"
                      placeholder="Repeat your password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      required
                      minLength={8}
                      data-testid="input-confirm-password"
                    />
                  </div>
                  {error && (
                    <p className="text-sm text-destructive" data-testid="text-update-error">{error}</p>
                  )}
                  <Button type="submit" disabled={submitting} className="w-full" data-testid="button-update-password">
                    {submitting && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                    Update Password
                  </Button>
                </form>
              </CardContent>
            </>
          )}

          {pageState === "success" && (
            <>
              <CardHeader>
                <CardTitle className="flex items-center gap-2" data-testid="text-update-title">
                  <CheckCircle className="w-5 h-5 text-green-500" />
                  Password Updated
                </CardTitle>
                <CardDescription>Your password has been updated successfully. Please sign in with your new password.</CardDescription>
              </CardHeader>
              <CardContent>
                <Button
                  className="w-full"
                  onClick={() => setLocation("/")}
                  data-testid="button-go-signin"
                >
                  Go to Sign In
                </Button>
              </CardContent>
            </>
          )}
        </Card>
      </main>
    </div>
  );
}
