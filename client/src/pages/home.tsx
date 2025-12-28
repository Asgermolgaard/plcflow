import { useState, useCallback, useRef } from "react";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Cpu, ArrowRight, Copy, Check, Loader2, AlertCircle, ArrowDown, Clock, Shield, FileCode, MessageSquare, ChevronRight } from "lucide-react";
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

export default function Home() {
  const [stlInput, setStlInput] = useState("");
  const [sclOutput, setSclOutput] = useState("");
  const [copied, setCopied] = useState(false);
  const [stlSource, setStlSource] = useState<StlSourceType>("s7-300");
  const [sclTarget, setSclTarget] = useState<SclTargetType>("s7-1500");
  const { toast } = useToast();
  const converterRef = useRef<HTMLDivElement>(null);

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

  const scrollToConverter = () => {
    converterRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <header className="sticky top-0 z-50 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between gap-4 h-16">
            <div className="flex items-center gap-3">
              <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-primary">
                <Cpu className="w-5 h-5 text-primary-foreground" />
              </div>
              <div>
                <h1 className="text-lg font-semibold tracking-tight">PLC Unblocker</h1>
                <p className="text-xs text-muted-foreground hidden sm:block">
                  AI-Powered PLC Development Platform
                </p>
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={scrollToConverter} data-testid="button-try-converter">
              Try Converter
              <ArrowDown className="w-3.5 h-3.5 ml-1.5" />
            </Button>
          </div>
        </div>
      </header>

      <section className="py-16 lg:py-24 border-b" data-testid="section-hero">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-3xl lg:text-4xl font-semibold tracking-tight mb-6">
            AI-Powered PLC Development Platform
          </h2>
          <p className="text-lg text-muted-foreground mb-8 max-w-2xl mx-auto">
            Import, translate, generate, and export PLC logic across vendors and languages. 
            Built for automation engineers who need reliable code migration and generation.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Button size="lg" onClick={scrollToConverter} data-testid="button-hero-cta">
              Try the Converter
              <ArrowRight className="w-4 h-4 ml-2" />
            </Button>
          </div>
        </div>
      </section>

      <section className="py-16 lg:py-20 border-b" data-testid="section-why-evolve">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 mb-6">
            <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-muted">
              <Clock className="w-5 h-5 text-muted-foreground" />
            </div>
            <h3 className="text-xl font-semibold">Why PLC Development Needs to Evolve</h3>
          </div>
          <div className="space-y-4 text-muted-foreground">
            <p>
              PLC code runs for decades. Hardware changes, vendors get acquired, platforms get deprecated. 
              The logic survives, but migrating it is manual, error-prone, and expensive.
            </p>
            <p>
              Legacy code is often undocumented. Control flow is implicit. 
              Re-implementing from scratch risks breaking what already works.
            </p>
            <p>
              Modern AI can understand code structure and intent. 
              The right tooling can preserve correctness while translating across platforms.
            </p>
          </div>
        </div>
      </section>

      <section className="py-16 lg:py-20 border-b" data-testid="section-differentiators">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 mb-8">
            <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-muted">
              <Shield className="w-5 h-5 text-muted-foreground" />
            </div>
            <h3 className="text-xl font-semibold">What Makes This Different</h3>
          </div>
          <div className="grid gap-6 md:grid-cols-3">
            <div className="space-y-2">
              <h4 className="font-medium">Engineering Correctness</h4>
              <p className="text-sm text-muted-foreground">
                Preserves control flow, timing, and safety logic. Not just syntax translation.
              </p>
            </div>
            <div className="space-y-2">
              <h4 className="font-medium">Native Outputs</h4>
              <p className="text-sm text-muted-foreground">
                Exports formats your tools expect: SCL, Structured Text, L5X, PLCopen XML.
              </p>
            </div>
            <div className="space-y-2">
              <h4 className="font-medium">Multi-Vendor Architecture</h4>
              <p className="text-sm text-muted-foreground">
                Built to support Siemens, Rockwell, Beckhoff, CODESYS, and more.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="py-16 lg:py-20 border-b" data-testid="section-roadmap">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 mb-8">
            <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-muted">
              <FileCode className="w-5 h-5 text-muted-foreground" />
            </div>
            <h3 className="text-xl font-semibold">Current Status</h3>
          </div>
          <div className="space-y-6">
            <div>
              <h4 className="font-medium mb-3 flex items-center gap-2">
                <ChevronRight className="w-4 h-4 text-primary" />
                Available Now
              </h4>
              <ul className="space-y-2 text-sm text-muted-foreground ml-6">
                <li>Siemens S7-300/S7-400 STL to S7-1200/S7-1500 SCL conversion</li>
                <li>AI-powered translation with structure preservation</li>
              </ul>
            </div>
            <div>
              <h4 className="font-medium mb-3 flex items-center gap-2">
                <ChevronRight className="w-4 h-4 text-muted-foreground" />
                Planned
              </h4>
              <ul className="space-y-2 text-sm text-muted-foreground ml-6">
                <li>Rockwell RSLogix 5000 / Studio 5000 support</li>
                <li>Beckhoff TwinCAT Structured Text</li>
                <li>CODESYS import/export</li>
                <li>L5X and PLCopen XML export</li>
                <li>Code generation from natural language specifications</li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      <section className="py-16 lg:py-20 border-b" data-testid="section-feedback">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <div className="flex items-center justify-center gap-3 mb-6">
            <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-muted">
              <MessageSquare className="w-5 h-5 text-muted-foreground" />
            </div>
          </div>
          <h3 className="text-xl font-semibold mb-4">Help Shape What's Next</h3>
          <p className="text-muted-foreground mb-6 max-w-lg mx-auto">
            Which vendors, formats, or features would be most useful for your work? 
            Your input directly influences the roadmap.
          </p>
          <Button variant="outline" asChild>
            <a href="mailto:feedback@example.com" data-testid="link-feedback">
              Share Feedback
            </a>
          </Button>
        </div>
      </section>

      <div ref={converterRef} className="py-8 lg:py-12" data-testid="section-converter">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-8">
            <h3 className="text-xl font-semibold mb-2">Try the Converter</h3>
            <p className="text-sm text-muted-foreground">{conversionLabel}</p>
          </div>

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
        </div>
      </div>

      <footer className="border-t py-6">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <p className="text-xs text-muted-foreground text-center">
            PLC Unblocker - AI-Powered PLC Development Platform
          </p>
        </div>
      </footer>
    </div>
  );
}
