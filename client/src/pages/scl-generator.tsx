import { useState, useCallback, useMemo } from "react";
import { useMutation } from "@tanstack/react-query";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import { Cpu, Sparkles, Copy, Check, Loader2, AlertCircle, Download, Tag, ArrowUpCircle, ArrowLeftRight, MessageCircle } from "lucide-react";
import { queryClient } from "@/lib/queryClient";
import { useAuth } from "@/lib/authContext";
import type { SclGenerateResult, SemanticTag } from "@shared/schema";
import { AuthStatus } from "@/components/auth-status";
import { CreditsIndicator } from "@/components/credits-indicator";
import { OutOfCreditsModal, type OutOfCreditsReason } from "@/components/out-of-credits-modal";
import { AuthModal } from "@/components/auth-modal";

interface ApiError extends Error {
  requires_signup?: boolean;
  requires_subscription?: boolean;
}

export default function SclGenerator() {
  const [description, setDescription] = useState("");
  const [generatorResult, setGeneratorResult] = useState<SclGenerateResult | null>(null);
  const [currentSclCode, setCurrentSclCode] = useState("");
  const [tagEdits, setTagEdits] = useState<Record<string, string>>({});
  const [showTagModal, setShowTagModal] = useState(false);
  const [copied, setCopied] = useState(false);
  const [renameErrors, setRenameErrors] = useState<string[]>([]);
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

  const generateMutation = useMutation({
    mutationFn: async (desc: string) => {
      const request_id = `scl-gen-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      const response = await fetch("/api/scl-generate", {
        method: "POST",
        headers: authHeaders,
        credentials: "include",
        body: JSON.stringify({ description: desc, request_id }),
      });
      const data = await response.json();
      if (!response.ok) {
        const err = new Error(data.error || data.message || "Generation failed") as ApiError;
        err.requires_signup = data.requires_signup;
        err.requires_subscription = data.requires_subscription;
        throw err;
      }
      return data;
    },
    onSuccess: (data) => {
      setTagEdits({});
      setRenameErrors([]);
      setGeneratorResult(data.result);
      setCurrentSclCode(data.result.scl_code_template);
      setShowTagModal(true);
      queryClient.invalidateQueries({ queryKey: ['/api/balance'] });
      toast({
        title: "Generation Complete",
        description: "Your SCL code has been generated successfully.",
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
        title: "Generation Failed",
        description: error.message || "An error occurred during generation.",
        variant: "destructive",
      });
    },
  });

  const renameMutation = useMutation({
    mutationFn: async (params: { scl: string; renameMap: Record<string, string> }) => {
      const response = await fetch("/api/scl-rename", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(params),
      });
      const data = await response.json();
      if (!response.ok) {
        const error = new Error(data.message || "Rename failed") as any;
        error.errors = data.errors || [];
        error.warnings = data.warnings || [];
        throw error;
      }
      return data;
    },
    onSuccess: (data) => {
      setCurrentSclCode(data.scl);
      setShowTagModal(false);
      setTagEdits({});
      setRenameErrors([]);
      if (data.warnings && data.warnings.length > 0) {
        toast({
          title: "Renames Applied",
          description: data.warnings.join("; "),
        });
      } else {
        toast({
          title: "Renames Applied",
          description: "Tag names have been updated in the code.",
        });
      }
    },
    onError: (error: any) => {
      if (error.errors && error.errors.length > 0) {
        setRenameErrors(error.errors);
      } else {
        toast({
          title: "Rename Failed",
          description: error.message || "An error occurred during renaming.",
          variant: "destructive",
        });
      }
    },
  });

  const handleGenerate = useCallback(() => {
    if (!description.trim()) {
      toast({
        title: "Input Required",
        description: "Please describe what you want to build.",
        variant: "destructive",
      });
      return;
    }
    generateMutation.mutate(description);
  }, [description, generateMutation, toast]);

  const handleCopy = useCallback(async () => {
    if (!currentSclCode) return;
    try {
      await navigator.clipboard.writeText(currentSclCode);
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
  }, [currentSclCode, toast]);

  const handleDownload = useCallback(() => {
    if (!currentSclCode) return;
    const blob = new Blob([currentSclCode], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = generatorResult?.pou.name ? `${generatorResult.pou.name}.scl` : "generated.scl";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, [currentSclCode, generatorResult]);

  const handleTagEditChange = useCallback((key: string, value: string) => {
    setTagEdits((prev) => ({ ...prev, [key]: value }));
    setRenameErrors([]);
  }, []);

  const handleApplyRenames = useCallback(() => {
    const renameMap: Record<string, string> = {};
    for (const [key, newName] of Object.entries(tagEdits)) {
      if (newName.trim() && newName.trim() !== key) {
        renameMap[key] = newName.trim();
      }
    }
    if (Object.keys(renameMap).length === 0) {
      setShowTagModal(false);
      return;
    }
    renameMutation.mutate({ scl: currentSclCode, renameMap });
  }, [tagEdits, currentSclCode, renameMutation]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        handleGenerate();
      }
    },
    [handleGenerate]
  );

  const getDirectionColor = (direction: string) => {
    switch (direction) {
      case "INPUT":
        return "bg-blue-500/20 text-blue-400 border-blue-500/30";
      case "OUTPUT":
        return "bg-green-500/20 text-green-400 border-green-500/30";
      case "IN_OUT":
        return "bg-amber-500/20 text-amber-400 border-amber-500/30";
      default:
        return "";
    }
  };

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
                  description → S7-1500 SCL
                </p>
              </div>
            </Link>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" className="w-24 justify-center" asChild data-testid="button-nav-converter">
                <Link href="/converter">
                  <ArrowUpCircle className="w-3.5 h-3.5 mr-1.5" />
                  Upgrade
                </Link>
              </Button>
              <Button variant="secondary" size="sm" className="w-24 justify-center" asChild data-testid="button-nav-generator">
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

      <main className="flex-1 py-6">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-2 gap-6 items-start">
            <div className="space-y-4">
              <Card className="p-4 h-[600px] flex flex-col">
                <div className="flex items-center gap-2 mb-3">
                  <Sparkles className="w-4 h-4 text-primary" />
                  <h2 className="font-semibold">Describe What You Want</h2>
                </div>
                <Textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Describe the PLC logic you need. For example: 'A motor control function block that starts on a start button, stops on a stop button, and has emergency stop. Include interlocks for overtemperature and overcurrent.'"
                  className="flex-1 font-mono text-sm resize-none"
                  data-testid="input-description"
                />
              </Card>

              {generatorResult && (generatorResult.assumptions.length > 0 || generatorResult.questions.length > 0) && (
                <Card className="p-4">
                  <Tabs defaultValue="assumptions">
                    <TabsList className="grid w-full grid-cols-2">
                      <TabsTrigger value="assumptions" data-testid="tab-assumptions">
                        Assumptions ({generatorResult.assumptions.length})
                      </TabsTrigger>
                      <TabsTrigger value="questions" data-testid="tab-questions">
                        Questions ({generatorResult.questions.length})
                      </TabsTrigger>
                    </TabsList>
                    <TabsContent value="assumptions" className="mt-3">
                      {generatorResult.assumptions.length > 0 ? (
                        <ul className="space-y-2">
                          {generatorResult.assumptions.map((assumption, idx) => (
                            <li key={idx} className="text-sm text-muted-foreground flex items-start gap-2">
                              <span className="text-primary">-</span>
                              {assumption}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-sm text-muted-foreground">No assumptions made.</p>
                      )}
                    </TabsContent>
                    <TabsContent value="questions" className="mt-3">
                      {generatorResult.questions.length > 0 ? (
                        <ul className="space-y-3">
                          {generatorResult.questions.map((q) => (
                            <li key={q.id} className="text-sm">
                              <p className="font-medium mb-1">{q.question}</p>
                              {q.options.length > 0 && (
                                <div className="flex flex-wrap gap-2">
                                  {q.options.map((opt, idx) => (
                                    <Badge key={idx} variant="outline" className="text-xs">
                                      {opt}
                                    </Badge>
                                  ))}
                                </div>
                              )}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-sm text-muted-foreground">No clarifying questions.</p>
                      )}
                    </TabsContent>
                  </Tabs>
                </Card>
              )}
            </div>

            <div className="space-y-4">
              <Card className="p-4 h-[600px] flex flex-col">
                <div className="flex items-center justify-between gap-4 mb-3">
                  <div className="flex items-center gap-2">
                    <h2 className="font-semibold">Generated SCL Code</h2>
                    {generatorResult && (
                      <Badge variant="outline" className="text-xs">
                        {generatorResult.pou.type} - {generatorResult.pou.name}
                      </Badge>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {generatorResult && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setShowTagModal(true)}
                        data-testid="button-open-tags"
                      >
                        <Tag className="w-3.5 h-3.5 mr-1.5" />
                        Tags
                      </Button>
                    )}
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleCopy}
                      disabled={!currentSclCode}
                      data-testid="button-copy-scl"
                    >
                      {copied ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleDownload}
                      disabled={!currentSclCode}
                      data-testid="button-download-scl"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
                <div className="relative flex-1">
                  <ScrollArea className="h-full rounded-md border bg-muted/30">
                    <pre className="p-4 text-sm font-mono whitespace-pre-wrap" data-testid="output-scl">
                      {currentSclCode || (
                        <span className="text-muted-foreground">
                          Generated SCL code will appear here...
                        </span>
                      )}
                    </pre>
                  </ScrollArea>
                  {generateMutation.isPending && (
                    <div className="absolute inset-0 flex items-center justify-center bg-background/80 rounded-md">
                      <Loader2 className="w-8 h-8 animate-spin text-primary" />
                    </div>
                  )}
                </div>
              </Card>
            </div>
          </div>

          <div className="flex justify-center mt-6">
            <Button
              size="lg"
              onClick={handleGenerate}
              disabled={generateMutation.isPending || !description.trim()}
              data-testid="button-generate"
            >
              {generateMutation.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Generating...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 mr-2" />
                  Generate SCL
                </>
              )}
            </Button>
          </div>
        </div>
      </main>

      <Dialog open={showTagModal} onOpenChange={setShowTagModal}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Tag className="w-5 h-5" />
              Tags (Optional)
            </DialogTitle>
            <DialogDescription>
              Rename semantic tags to match your project naming conventions. Leave blank to keep the original name.
            </DialogDescription>
          </DialogHeader>

          {renameErrors.length > 0 && (
            <div className="bg-destructive/10 border border-destructive/30 rounded-md p-3 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-destructive mt-0.5 flex-shrink-0" />
              <div className="space-y-1">
                {renameErrors.map((err, idx) => (
                  <p key={idx} className="text-sm text-destructive">{err}</p>
                ))}
              </div>
            </div>
          )}

          <ScrollArea className="flex-1 -mx-6 px-6">
            <div className="space-y-3 py-2">
              {generatorResult?.semantic_tags.map((tag: SemanticTag) => (
                <div
                  key={tag.key}
                  className="grid grid-cols-[1fr,auto,1fr] gap-3 items-center p-3 rounded-lg border bg-muted/20"
                  data-testid={`tag-row-${tag.key}`}
                >
                  <div className="space-y-1">
                    <code className="text-sm font-mono font-medium">{tag.key}</code>
                    <p className="text-xs text-muted-foreground">{tag.meaning}</p>
                  </div>
                  <div className="flex flex-col items-center gap-1">
                    <Badge variant="outline" className={`text-xs ${getDirectionColor(tag.direction)}`}>
                      {tag.direction}
                    </Badge>
                    <span className="text-xs text-muted-foreground">{tag.type}</span>
                  </div>
                  <Input
                    placeholder="Rename to..."
                    value={tagEdits[tag.key] || ""}
                    onChange={(e) => handleTagEditChange(tag.key, e.target.value)}
                    className="font-mono text-sm"
                    data-testid={`input-rename-${tag.key}`}
                  />
                </div>
              ))}
            </div>
          </ScrollArea>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              onClick={() => setShowTagModal(false)}
              data-testid="button-close-tags"
            >
              Close
            </Button>
            <Button
              onClick={handleApplyRenames}
              disabled={renameMutation.isPending}
              data-testid="button-apply-renames"
            >
              {renameMutation.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Applying...
                </>
              ) : (
                "Apply Renames"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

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
