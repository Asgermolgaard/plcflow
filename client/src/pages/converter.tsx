import { useState, useCallback, useMemo } from "react";
import { useMutation } from "@tanstack/react-query";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Cpu, ArrowRight, ArrowLeftRight, ArrowUpCircle, Copy, Check, Loader2, AlertCircle, Sparkles, MessageCircle } from "lucide-react";
import { queryClient } from "@/lib/queryClient";
import { useAuth } from "@/lib/authContext";
import { AuthStatus } from "@/components/auth-status";
import { CreditsIndicator } from "@/components/credits-indicator";
import { OutOfCreditsModal, type OutOfCreditsReason } from "@/components/out-of-credits-modal";
import { AuthModal } from "@/components/auth-modal";

interface ApiError extends Error {
  requires_signup?: boolean;
  requires_subscription?: boolean;
}

type StlSourceType = "s7-300" | "s7-400";
type SclTargetType = "s7-1200" | "s7-1500";

const STL_SOURCE_LABELS: Record<StlSourceType, string> = {
  "s7-300": "Siemens S7-300 STL",
  "s7-400": "Siemens S7-400 STL",
};

const SCL_TARGET_LABELS: Record<SclTargetType, string> = {
  "s7-1200": "Siemens S7-1200 SCL",
  "s7-1500": "Siemens S7-1500 SCL",
};

export default function Converter() {
  const [stlInput, setStlInput] = useState("");
  const [sclOutput, setSclOutput] = useState("");
  const [copied, setCopied] = useState(false);
  const [stlSource, setStlSource] = useState<StlSourceType>("s7-300");
  const [sclTarget, setSclTarget] = useState<SclTargetType>("s7-1500");
  const [creditsModalOpen, setCreditsModalOpen] = useState(false);
  const [creditsReason, setCreditsReason] = useState<OutOfCreditsReason>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const { toast } = useToast();
  const { session } = useAuth();

  const authHeaders = useMemo(() => {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (session?.access_token) {
      headers["Authorization"] = `Bearer ${session.access_token}`;
    }
    return headers;
  }, [session?.access_token]);

  const conversionLabel = `${STL_SOURCE_LABELS[stlSource].replace("Siemens ", "")} → ${SCL_TARGET_LABELS[sclTarget].replace("Siemens ", "")}`;

  const convertMutation = useMutation({
    mutationFn: async (stlCode: string) => {
      const request_id = `convert-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      const response = await fetch("/api/translate", {
        method: "POST",
        headers: authHeaders,
        credentials: "include",
        body: JSON.stringify({ 
          request_id,
          stlCode,
          stlSource,
          sclTarget,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        const err = new Error(data.error || data.message || "Conversion failed") as ApiError;
        err.requires_signup = data.requires_signup;
        err.requires_subscription = data.requires_subscription;
        throw err;
      }
      return data;
    },
    onSuccess: (data) => {
      setSclOutput(data.sclCode);
      queryClient.invalidateQueries({ queryKey: ['/api/balance'] });
      toast({
        title: "Conversion Complete",
        description: "Your STL code has been converted to SCL successfully.",
      });
    },
    onError: (error: ApiError) => {
      if (error.requires_signup) {
        setCreditsReason("requires_signup");
        setCreditsModalOpen(true);
        return;
      }
      if (error.requires_subscription) {
        setCreditsReason("requires_subscription");
        setCreditsModalOpen(true);
        return;
      }
      toast({
        title: "Conversion Failed",
        description: error.message || "An error occurred during conversion.",
        variant: "destructive",
      });
    },
  });

  const handleConvert = useCallback(() => {
    if (!stlInput.trim()) {
      toast({
        title: "Input Required",
        description: "Please enter STL code to convert.",
        variant: "destructive",
      });
      return;
    }
    convertMutation.mutate(stlInput);
  }, [stlInput, convertMutation, toast]);

  const handleCopy = useCallback(async () => {
    if (!sclOutput) return;
    try {
      await navigator.clipboard.writeText(sclOutput);
      setCopied(true);
      toast({
        title: "Copied",
        description: "SCL code copied to clipboard.",
      });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast({
        title: "Copy Failed",
        description: "Failed to copy to clipboard.",
        variant: "destructive",
      });
    }
  }, [sclOutput, toast]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        handleConvert();
      }
    },
    [handleConvert]
  );

  const handleClear = useCallback(() => {
    setStlInput("");
    setSclOutput("");
  }, []);

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <header className="sticky top-0 z-50 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between gap-4 h-16">
            <Link href="/" className="flex items-center gap-3 hover-elevate rounded-lg p-1 -ml-1" data-testid="link-home">
              <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-primary">
                <Cpu className="w-5 h-5 text-primary-foreground" />
              </div>
              <div>
                <h1 className="text-lg font-semibold tracking-tight">plcflow</h1>
                <p className="text-xs text-muted-foreground hidden sm:block">
                  {conversionLabel}
                </p>
              </div>
            </Link>
            <div className="flex items-center gap-2">
              <Button variant="secondary" size="sm" className="w-24 justify-center" asChild data-testid="button-nav-converter">
                <Link href="/converter">
                  <ArrowUpCircle className="w-3.5 h-3.5 mr-1.5" />
                  Upgrade
                </Link>
              </Button>
              <Button variant="outline" size="sm" className="w-24 justify-center" asChild data-testid="button-nav-generator">
                <Link href="/scl-generator">
                  <Sparkles className="w-3.5 h-3.5 mr-1.5" />
                  Generator
                </Link>
              </Button>
              <Button variant="outline" size="sm" className="w-24 justify-center" asChild data-testid="button-nav-scl-to-rockwell">
                <Link href="/scl-to-rockwell">
                  <ArrowLeftRight className="w-3.5 h-3.5 mr-1.5" />
                  Convert
                </Link>
              </Button>
              <Button variant="outline" size="sm" className="w-24 justify-center" asChild data-testid="button-nav-chat">
                <Link href="/chat">
                  Chat
                  <MessageCircle className="w-3.5 h-3.5 ml-1.5" />
                </Link>
              </Button>
              <div className="border-l h-6 mx-1" />
              <CreditsIndicator />
              <AuthStatus />
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-2">
              <label className="text-sm font-medium text-muted-foreground">STL Source Type</label>
              <Select value={stlSource} onValueChange={(v) => setStlSource(v as StlSourceType)}>
                <SelectTrigger className="w-full" data-testid="select-stl-source">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="s7-300">Siemens S7-300 STL</SelectItem>
                  <SelectItem value="s7-400">Siemens S7-400 STL</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center justify-between gap-4">
              <label className="text-sm font-medium">
                Input STL Code
              </label>
              <span className="text-xs text-muted-foreground">
                {stlInput.length} chars
              </span>
            </div>
            <Card className="flex-1 min-h-[55vh] p-0 overflow-hidden">
              <Textarea
                value={stlInput}
                onChange={(e) => setStlInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={`Paste your ${STL_SOURCE_LABELS[stlSource]} code here...`}
                className="h-full min-h-[55vh] resize-none border-0 rounded-lg font-mono text-sm bg-card focus-visible:ring-0 focus-visible:ring-offset-0"
                data-testid="input-stl-code"
              />
            </Card>
          </div>

          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-2">
              <label className="text-sm font-medium text-muted-foreground">Target SCL Type</label>
              <Select value={sclTarget} onValueChange={(v) => setSclTarget(v as SclTargetType)}>
                <SelectTrigger className="w-full" data-testid="select-scl-target">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="s7-1200">Siemens S7-1200 SCL</SelectItem>
                  <SelectItem value="s7-1500">Siemens S7-1500 SCL</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center justify-between gap-4">
              <label className="text-sm font-medium">
                Generated SCL Code
              </label>
              {sclOutput && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleCopy}
                  className="text-xs gap-1.5"
                  data-testid="button-copy-output"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copy
                    </>
                  )}
                </Button>
              )}
            </div>
            <Card className="flex-1 min-h-[55vh] p-0 overflow-hidden relative">
              {convertMutation.isPending ? (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-card">
                  <div className="relative">
                    <div className="w-16 h-16 rounded-full border-4 border-muted" />
                    <div className="absolute inset-0 w-16 h-16 rounded-full border-4 border-primary border-t-transparent animate-spin" />
                  </div>
                  <div className="flex flex-col items-center gap-1">
                    <p className="text-sm font-medium">Converting...</p>
                    <p className="text-xs text-muted-foreground">Analyzing STL structure</p>
                  </div>
                </div>
              ) : convertMutation.isError ? (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-card p-6">
                  <div className="w-16 h-16 rounded-full bg-destructive/10 flex items-center justify-center">
                    <AlertCircle className="w-8 h-8 text-destructive" />
                  </div>
                  <div className="flex flex-col items-center gap-1 text-center">
                    <p className="text-sm font-medium">Conversion Failed</p>
                    <p className="text-xs text-muted-foreground max-w-xs">
                      {convertMutation.error?.message || "An error occurred. Please try again."}
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => convertMutation.reset()}
                    data-testid="button-retry"
                  >
                    Try Again
                  </Button>
                </div>
              ) : sclOutput ? (
                <div className="h-full min-h-[55vh] overflow-auto">
                  <pre className="p-4 font-mono text-sm whitespace-pre-wrap break-words" data-testid="text-scl-output">
                    {sclOutput}
                  </pre>
                </div>
              ) : (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-card p-6">
                  <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center">
                    <ArrowRight className="w-6 h-6 text-muted-foreground" />
                  </div>
                  <p className="text-sm text-muted-foreground text-center">
                    Converted SCL code will appear here
                  </p>
                </div>
              )}
            </Card>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mt-6">
          <Button
            size="lg"
            onClick={handleConvert}
            disabled={convertMutation.isPending || !stlInput.trim()}
            className="w-full sm:w-auto px-8 gap-2"
            data-testid="button-convert"
          >
            {convertMutation.isPending ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Converting...
              </>
            ) : (
              <>
                Convert to SCL
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </Button>
          {(stlInput || sclOutput) && (
            <Button
              variant="outline"
              size="lg"
              onClick={handleClear}
              className="w-full sm:w-auto"
              data-testid="button-clear"
            >
              Clear All
            </Button>
          )}
        </div>
      </main>

      <footer className="border-t py-4">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <p className="text-xs text-muted-foreground text-center">
            plcflow - {conversionLabel}
          </p>
        </div>
      </footer>

      <OutOfCreditsModal
        open={creditsModalOpen}
        onOpenChange={setCreditsModalOpen}
        reason={creditsReason}
        onOpenAuthModal={() => setAuthModalOpen(true)}
      />

      <AuthModal
        open={authModalOpen}
        onOpenChange={setAuthModalOpen}
      />
    </div>
  );
}
