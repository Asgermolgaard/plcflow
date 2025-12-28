import { useState, useCallback } from "react";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Cpu, ArrowRight, Copy, Check, Loader2, AlertCircle } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import wireframeBackground from "@assets/backgrund_1766946329161.png";
import plcController from "@assets/new_picture_of_plc_relly_sharp_1766946332558.png";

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
    <div className="min-h-screen bg-black text-white overflow-hidden">
      <header className="fixed top-0 left-0 right-0 z-50">
        <div className="max-w-7xl mx-auto px-6 sm:px-8 lg:px-12">
          <div className="flex items-center justify-between h-20">
            <span className="text-sm font-medium tracking-wide">PLC Unblocker</span>
            <button
              onClick={onOpenTranslator}
              className="text-sm text-white/60 hover:text-white transition-colors"
              data-testid="button-nav-translator"
            >
              Translator
            </button>
          </div>
        </div>
      </header>

      <main className="min-h-screen flex pt-20 relative">
        <div 
          className="absolute right-0 top-0 bottom-0 w-[70%] hidden lg:block pointer-events-none"
          style={{
            backgroundImage: `url(${wireframeBackground})`,
            backgroundSize: 'cover',
            backgroundPosition: 'left center',
            backgroundRepeat: 'no-repeat',
          }}
        />

        <div className="hidden lg:flex absolute right-[15%] top-1/2 -translate-y-1/2 pointer-events-none">
          <img 
            src={plcController} 
            alt="PLC Controller"
            className="w-80 object-contain"
          />
        </div>

        <div className="w-full lg:w-1/2 flex flex-col justify-center px-6 sm:px-8 lg:px-12 relative z-10">
          <div className="mb-16">
            <p className="text-xs uppercase tracking-[0.3em] text-white/40 mb-2">
              Code Intelligence Platform
            </p>
            <p className="text-xs uppercase tracking-[0.3em] text-white/40">
              [PLC]
            </p>
          </div>

          <h1 className="text-5xl sm:text-6xl md:text-7xl lg:text-8xl font-semibold tracking-tight leading-[0.9] mb-20">
            PLC code<br />
            intelligence
          </h1>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-16 max-w-xl">
            <div>
              <p className="text-sm text-white/60 leading-relaxed">
                Translate, modernize, and generate PLC code across vendors and languages — with semantics and control flow preserved.
              </p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-white/40 mb-6">
                Starting with Siemens STL to SCL
              </p>
              <button
                onClick={onOpenTranslator}
                className="text-sm text-white border-b border-white/30 pb-1 hover:border-white transition-colors"
                data-testid="button-open-translator"
              >
                Open Translator
              </button>
            </div>
          </div>
        </div>
      </main>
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
