import { useState, useCallback } from "react";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Cpu, ArrowRight, Copy, Check, Loader2, AlertCircle, ChevronDown } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";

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

function LandingPage({ onOpenTranslator }: { onOpenTranslator: () => void }) {
  return (
    <div className="min-h-screen bg-background flex flex-col">
      <header className="fixed top-0 left-0 right-0 z-50 bg-background/80 backdrop-blur-sm border-b border-border/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between gap-4 h-16">
            <div className="flex items-center gap-3">
              <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-primary">
                <Cpu className="w-4 h-4 text-primary-foreground" />
              </div>
              <span className="text-lg font-semibold tracking-tight">PLC Unblocker</span>
            </div>
            <Button 
              variant="outline" 
              size="sm"
              onClick={onOpenTranslator}
              className="gap-2"
              data-testid="button-nav-translator"
            >
              Translator
              <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </div>
        </div>
      </header>

      <section className="min-h-screen flex flex-col justify-center items-center px-4 sm:px-6 lg:px-8 pt-16 relative">
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-primary/5 rounded-full blur-3xl" />
          <div className="absolute bottom-1/4 right-1/4 w-64 h-64 bg-primary/3 rounded-full blur-3xl" />
        </div>
        
        <div className="max-w-4xl mx-auto text-center relative z-10">
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-semibold tracking-tight leading-tight mb-6">
            PLC code intelligence,
            <br />
            <span className="text-muted-foreground">built for engineers</span>
          </h1>
          
          <p className="text-lg sm:text-xl text-muted-foreground max-w-2xl mx-auto mb-4 leading-relaxed">
            Translate, modernize, and generate PLC code across vendors and languages — with semantics and control flow preserved.
          </p>
          
          <p className="text-sm text-muted-foreground/70 mb-10">
            Starting with Siemens STL to SCL. Built to scale across the PLC ecosystem.
          </p>
          
          <Button 
            size="lg" 
            onClick={onOpenTranslator}
            className="px-8 gap-2"
            data-testid="button-open-translator"
          >
            Open Translator
            <ArrowRight className="w-4 h-4" />
          </Button>
        </div>
        
        <div className="absolute bottom-8 left-1/2 -translate-x-1/2 animate-bounce">
          <ChevronDown className="w-6 h-6 text-muted-foreground/50" />
        </div>
      </section>

      <section className="py-24 px-4 sm:px-6 lg:px-8 border-t border-border/50">
        <div className="max-w-5xl mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-12 md:gap-8">
            <div className="text-center">
              <p className="text-lg font-medium tracking-tight mb-2">Semantics-preserving</p>
              <p className="text-sm text-muted-foreground">Logic integrity maintained through transformation</p>
            </div>
            <div className="text-center">
              <p className="text-lg font-medium tracking-tight mb-2">Vendor-agnostic by design</p>
              <p className="text-sm text-muted-foreground">Architecture ready for any PLC ecosystem</p>
            </div>
            <div className="text-center">
              <p className="text-lg font-medium tracking-tight mb-2">Engineering-grade output</p>
              <p className="text-sm text-muted-foreground">Production-ready code, not prototypes</p>
            </div>
          </div>
        </div>
      </section>

      <section className="py-24 px-4 sm:px-6 lg:px-8 bg-card/50">
        <div className="max-w-3xl mx-auto">
          <p className="text-lg leading-relaxed text-center text-muted-foreground">
            PLC code exists across decades, vendors, and languages. Modern systems demand structure, safety, and clarity.
          </p>
          <p className="text-lg leading-relaxed text-center text-muted-foreground mt-6">
            Manual migration is slow and risky. Naive automation breaks logic in subtle ways.
          </p>
          <p className="text-lg leading-relaxed text-center mt-8">
            This platform exists to understand PLC code — and transform it without changing what it does.
          </p>
        </div>
      </section>

      <section className="py-24 px-4 sm:px-6 lg:px-8 border-t border-border/50">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl font-semibold tracking-tight text-center mb-16">How it works</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-12">
            <div className="text-center">
              <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center mx-auto mb-4">
                <span className="text-lg font-medium text-muted-foreground">1</span>
              </div>
              <p className="font-medium">Paste PLC code</p>
            </div>
            <div className="text-center">
              <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center mx-auto mb-4">
                <span className="text-lg font-medium text-muted-foreground">2</span>
              </div>
              <p className="font-medium">Select source and target</p>
            </div>
            <div className="text-center">
              <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center mx-auto mb-4">
                <span className="text-lg font-medium text-muted-foreground">3</span>
              </div>
              <p className="font-medium">Generate modern logic</p>
            </div>
          </div>
          
          <div className="text-center mt-16">
            <Button 
              size="lg" 
              onClick={onOpenTranslator}
              className="px-8 gap-2"
              data-testid="button-open-translator-bottom"
            >
              Open Translator
              <ArrowRight className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}

function TranslatorApp({ onBackToLanding }: { onBackToLanding: () => void }) {
  const [stlInput, setStlInput] = useState("");
  const [sclOutput, setSclOutput] = useState("");
  const [copied, setCopied] = useState(false);
  const [stlSource, setStlSource] = useState<StlSourceType>("s7-300");
  const [sclTarget, setSclTarget] = useState<SclTargetType>("s7-1500");
  const { toast } = useToast();

  const conversionLabel = `${STL_SOURCE_LABELS[stlSource].replace("Siemens ", "")} → ${SCL_TARGET_LABELS[sclTarget].replace("Siemens ", "")}`;

  const convertMutation = useMutation({
    mutationFn: async (stlCode: string) => {
      const response = await apiRequest("POST", "/api/convert", { 
        stlCode,
        stlSource,
        sclTarget,
      });
      return response.json();
    },
    onSuccess: (data) => {
      setSclOutput(data.sclCode);
      toast({
        title: "Conversion Complete",
        description: "Your STL code has been converted to SCL successfully.",
      });
    },
    onError: (error: Error) => {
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
            <div className="flex items-center gap-3">
              <button 
                onClick={onBackToLanding}
                className="flex items-center gap-3 hover-elevate active-elevate-2 rounded-lg p-1 -m-1"
                data-testid="button-back-to-landing"
              >
                <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-primary">
                  <Cpu className="w-5 h-5 text-primary-foreground" />
                </div>
                <div className="text-left">
                  <h1 className="text-lg font-semibold tracking-tight">PLC Unblocker</h1>
                  <p className="text-xs text-muted-foreground hidden sm:block">
                    {conversionLabel}
                  </p>
                </div>
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-2">
                <label className="text-sm font-medium text-muted-foreground">STL Source Type</label>
              </div>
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
              <div className="flex items-center gap-2">
                <label className="text-sm font-medium text-muted-foreground">Target SCL Type</label>
              </div>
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
            PLC Unblocker - {conversionLabel}
          </p>
        </div>
      </footer>
    </div>
  );
}

export default function Home() {
  const [showTranslator, setShowTranslator] = useState(false);

  if (showTranslator) {
    return <TranslatorApp onBackToLanding={() => setShowTranslator(false)} />;
  }

  return <LandingPage onOpenTranslator={() => setShowTranslator(true)} />;
}
