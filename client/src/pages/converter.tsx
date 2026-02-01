import { useState, useCallback, useMemo, useEffect } from "react";
import { useMutation } from "@tanstack/react-query";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { Cpu, ArrowRight, ArrowLeftRight, ArrowUpCircle, Copy, Check, Loader2, AlertCircle, Sparkles, MessageCircle, ChevronRight, X, Zap, Pencil, FileText, RefreshCw, Download, Maximize2 } from "lucide-react";
import { CodeViewer } from "@/components/code-viewer";
import { Accordion, AccordionItem, AccordionTrigger, AccordionContent } from "@/components/ui/accordion";

declare const XLSX: any;
import { queryClient } from "@/lib/queryClient";
import { useAuth } from "@/lib/authContext";
import { ProfileAvatarMenu } from "@/components/profile-avatar-menu";
import { OutOfCreditsModal, type OutOfCreditsReason } from "@/components/out-of-credits-modal";
import { AuthModal } from "@/components/auth-modal";
import { StyledNavButton } from "@/components/styled-nav-button";

interface ApiError extends Error {
  requires_signup?: boolean;
  requires_subscription?: boolean;
}

interface DataStructureItem {
  address: string;
  suggested_type: string;
  symbol_name: string;
}

interface DbItem {
  db_number: string;
  suggested_name: string;
  symbol_name: string;
  db_source: string;
}

interface SymbolItem {
  name: string;
  suggested_type: string;
  db_source: string;
}

interface DataStructure {
  inputs: DataStructureItem[];
  outputs: DataStructureItem[];
  memory: DataStructureItem[];
  timers: DataStructureItem[];
  counters: DataStructureItem[];
  dbs: DbItem[];
  symbols: SymbolItem[];
}

type StlSourceType = "s7-300" | "s7-400";
type SclTargetType = "s7-1200" | "s7-1500";
type ConversionMode = "legacy" | "wizard";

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
  const [translatedDBs, setTranslatedDBs] = useState<Array<{ dbName: string; translatedCode: string }>>([]);
  const [copied, setCopied] = useState(false);
  const [stlSource, setStlSource] = useState<StlSourceType>("s7-300");
  const [sclTarget, setSclTarget] = useState<SclTargetType>("s7-1500");
  // Always use wizard mode (symbol names)
  const conversionMode: ConversionMode = "wizard";
  const [creditsModalOpen, setCreditsModalOpen] = useState(false);
  const [creditsReason, setCreditsReason] = useState<OutOfCreditsReason>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const { toast } = useToast();
  const { session } = useAuth();

  // Wizard state
  const [dataStructure, setDataStructure] = useState<DataStructure | null>(null);
  const [dataStructureModalOpen, setDataStructureModalOpen] = useState(false);
  const [dataVariablesModalOpen, setDataVariablesModalOpen] = useState(false);
  const [editedInputs, setEditedInputs] = useState<DataStructureItem[]>([]);
  const [editedOutputs, setEditedOutputs] = useState<DataStructureItem[]>([]);
  const [editedMemory, setEditedMemory] = useState<DataStructureItem[]>([]);
  const [editedTimers, setEditedTimers] = useState<DataStructureItem[]>([]);
  const [editedCounters, setEditedCounters] = useState<DataStructureItem[]>([]);
  const [editedDbs, setEditedDbs] = useState<DbItem[]>([]);
  const [editedSymbols, setEditedSymbols] = useState<SymbolItem[]>([]);
  const [isEditMode, setIsEditMode] = useState(false);
  const [selectedDbIndex, setSelectedDbIndex] = useState(0);
  const [dbPreviewOpen, setDbPreviewOpen] = useState(false);
  const [outputTab, setOutputTab] = useState<"scl" | "datablocks">("scl");
  const [dbViewMode, setDbViewMode] = useState<"selected" | "all">("selected");

  const authHeaders = useMemo(() => {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (session?.access_token) {
      headers["Authorization"] = `Bearer ${session.access_token}`;
    }
    return headers;
  }, [session?.access_token]);

  // Reset selected DB index when translatedDBs changes
  useEffect(() => {
    setSelectedDbIndex(0);
  }, [translatedDBs]);

  const conversionLabel = `${STL_SOURCE_LABELS[stlSource].replace("Siemens ", "")} → ${SCL_TARGET_LABELS[sclTarget].replace("Siemens ", "")}`;

  // Legacy conversion mutation (original flow)
  const legacyConvertMutation = useMutation({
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
      setTranslatedDBs([]);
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

  // Wizard: Analyze STL code
  const analyzeMutation = useMutation({
    mutationFn: async (stlCode: string) => {
      const response = await fetch("/api/stl/analyze", {
        method: "POST",
        headers: authHeaders,
        credentials: "include",
        body: JSON.stringify({ stlCode, source: stlSource, target: sclTarget }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Analysis failed");
      }
      return data;
    },
    onSuccess: (data) => {
      const ds = data.dataStructure as DataStructure;
      setDataStructure(ds);
      // Deep clone for editing with explicit defaults
      setEditedInputs(ds.inputs.map(i => ({ ...i, symbol_name: i.symbol_name || "" })));
      setEditedOutputs(ds.outputs.map(o => ({ ...o, symbol_name: o.symbol_name || "" })));
      setEditedMemory(ds.memory.map(m => ({ ...m, symbol_name: m.symbol_name || "" })));
      setEditedTimers((ds.timers || []).map(t => ({ ...t, symbol_name: t.symbol_name || "" })));
      setEditedCounters((ds.counters || []).map(c => ({ ...c, symbol_name: c.symbol_name || "" })));
      setEditedDbs(ds.dbs.map(d => ({ ...d, symbol_name: d.symbol_name || d.suggested_name || "", db_source: d.db_source || "" })));
      setEditedSymbols((ds.symbols || []).map(s => ({ ...s, db_source: s.db_source || "" })));
      setDataStructureModalOpen(true);
    },
    onError: (error: Error) => {
      toast({
        title: "Analysis Failed",
        description: error.message || "Failed to analyze STL code.",
        variant: "destructive",
      });
    },
  });

  // Wizard: Raw translation (Path 1)
  const translateRawMutation = useMutation({
    mutationFn: async (stlCode: string) => {
      const request_id = `stl-raw-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      const response = await fetch("/api/stl/translate-raw", {
        method: "POST",
        headers: authHeaders,
        credentials: "include",
        body: JSON.stringify({ stlCode, request_id, source: stlSource, target: sclTarget }),
      });
      const data = await response.json();
      if (!response.ok) {
        const err = new Error(data.error || "Translation failed") as ApiError;
        err.requires_signup = data.requires_signup;
        err.requires_subscription = data.requires_subscription;
        throw err;
      }
      return data;
    },
    onSuccess: (data) => {
      setSclOutput(data.sclCode);
      setTranslatedDBs([]);
      queryClient.invalidateQueries({ queryKey: ['/api/balance'] });
      toast({
        title: "Translation Complete",
        description: "Quick translation completed (absolute addressing).",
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
        title: "Translation Failed",
        description: error.message || "An error occurred during translation.",
        variant: "destructive",
      });
    },
  });

  // Wizard: Mixed translation (Path 2)
  const translateMixedMutation = useMutation({
    mutationFn: async ({ stlCode, symbolTable }: { stlCode: string; symbolTable: Record<string, string> }) => {
      const request_id = `stl-mixed-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      const response = await fetch("/api/stl/translate-mixed", {
        method: "POST",
        headers: authHeaders,
        credentials: "include",
        body: JSON.stringify({ stlCode, symbolTable, request_id, source: stlSource, target: sclTarget }),
      });
      const data = await response.json();
      if (!response.ok) {
        const err = new Error(data.error || "Translation failed") as ApiError;
        err.requires_signup = data.requires_signup;
        err.requires_subscription = data.requires_subscription;
        throw err;
      }
      return data;
    },
    onSuccess: (data) => {
      setSclOutput(data.sclCode);
      setTranslatedDBs([]);
      queryClient.invalidateQueries({ queryKey: ['/api/balance'] });
      toast({
        title: "Translation Complete",
        description: "Translated with symbolic names.",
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
        title: "Translation Failed",
        description: error.message || "An error occurred during translation.",
        variant: "destructive",
      });
    },
  });

  // Wizard: Full translation (Path 3)
  const translateFullMutation = useMutation({
    mutationFn: async ({ stlCode, symbolTable, dbSources }: { stlCode: string; symbolTable: Record<string, string>; dbSources: Array<{ dbName: string; dbSource: string }> }) => {
      const request_id = `stl-full-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      const response = await fetch("/api/stl/translate-full", {
        method: "POST",
        headers: authHeaders,
        credentials: "include",
        body: JSON.stringify({ stlCode, symbolTable, dbSources, request_id, source: stlSource, target: sclTarget }),
      });
      const data = await response.json();
      if (!response.ok) {
        const err = new Error(data.error || "Translation failed") as ApiError;
        err.requires_signup = data.requires_signup;
        err.requires_subscription = data.requires_subscription;
        throw err;
      }
      return data;
    },
    onSuccess: (data) => {
      setSclOutput(data.sclCode);
      setTranslatedDBs(data.translatedDBs || []);
      queryClient.invalidateQueries({ queryKey: ['/api/balance'] });
      toast({
        title: "Full Translation Complete",
        description: "Translated with symbols and DB variables.",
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
        title: "Translation Failed",
        description: error.message || "An error occurred during translation.",
        variant: "destructive",
      });
    },
  });

  const isLoading = legacyConvertMutation.isPending || analyzeMutation.isPending || 
    translateRawMutation.isPending || translateMixedMutation.isPending || translateFullMutation.isPending;

  const handleConvert = useCallback(() => {
    if (!stlInput.trim()) {
      toast({
        title: "Input Required",
        description: "Please enter STL code to convert.",
        variant: "destructive",
      });
      return;
    }
    
    // Wizard mode: analyze first, then show symbol editing UI
    analyzeMutation.mutate(stlInput);
  }, [stlInput, analyzeMutation, toast]);

  // Build symbol table from edited data
  const buildSymbolTable = useCallback((): Record<string, string> => {
    const table: Record<string, string> = {};
    editedInputs.forEach(item => {
      if (item.symbol_name.trim()) table[item.address] = item.symbol_name;
    });
    editedOutputs.forEach(item => {
      if (item.symbol_name.trim()) table[item.address] = item.symbol_name;
    });
    editedMemory.forEach(item => {
      if (item.symbol_name.trim()) table[item.address] = item.symbol_name;
    });
    editedTimers.forEach(item => {
      if (item.symbol_name.trim()) table[item.address] = item.symbol_name;
    });
    editedCounters.forEach(item => {
      if (item.symbol_name.trim()) table[item.address] = item.symbol_name;
    });
    editedDbs.forEach(db => {
      if (db.symbol_name.trim()) table[`DB ${db.db_number}`] = db.symbol_name;
    });
    return table;
  }, [editedInputs, editedOutputs, editedMemory, editedTimers, editedCounters, editedDbs]);

  // Data Structure Modal: Skip (Path 1 - raw/blind translation, no symbol table)
  const handleSkipDataStructure = useCallback(() => {
    setDataStructureModalOpen(false);
    setIsEditMode(false);
    translateRawMutation.mutate(stlInput);
  }, [stlInput, translateRawMutation]);

  // Data Structure Modal: Next (go to Data Variables) or Update Translation in edit mode
  const handleNextToDataVariables = useCallback(() => {
    setDataStructureModalOpen(false);
    const hasDbSymbols = editedSymbols.some(s => s.suggested_type === "DB");
    if (editedDbs.length > 0 || hasDbSymbols) {
      setDataVariablesModalOpen(true);
    } else {
      setIsEditMode(false);
      const symbolTable = buildSymbolTable();
      translateMixedMutation.mutate({ stlCode: stlInput, symbolTable });
    }
  }, [editedDbs, editedSymbols, stlInput, buildSymbolTable, translateMixedMutation]);

  // Data Variables Modal: Skip (Path 2)
  const handleSkipDataVariables = useCallback(() => {
    setDataVariablesModalOpen(false);
    setIsEditMode(false);
    const symbolTable = buildSymbolTable();
    translateMixedMutation.mutate({ stlCode: stlInput, symbolTable });
  }, [stlInput, buildSymbolTable, translateMixedMutation]);

  // Data Variables Modal: Translate Full (Path 3)
  const handleTranslateFull = useCallback(() => {
    setDataVariablesModalOpen(false);
    setIsEditMode(false);
    const symbolTable = buildSymbolTable();
    const dbSources = [
      ...editedDbs
        .filter(db => db.db_source.trim().length > 0)
        .map(db => ({
          dbName: db.symbol_name || db.suggested_name || `DB${db.db_number}`,
          dbSource: db.db_source,
        })),
      ...editedSymbols
        .filter(s => s.suggested_type === "DB" && s.db_source.trim().length > 0)
        .map(s => ({
          dbName: s.name,
          dbSource: s.db_source,
        })),
    ];

    console.log("[DEBUG handleTranslateFull] symbolTable:", JSON.stringify(symbolTable, null, 2));
    console.log("[DEBUG handleTranslateFull] dbSources count:", dbSources.length);
    console.log("[DEBUG handleTranslateFull] dbSources:", JSON.stringify(dbSources, null, 2));
    console.log("[DEBUG handleTranslateFull] stlInput length:", stlInput.length);

    if (dbSources.length === 0) {
      console.log("[DEBUG handleTranslateFull] → calling translateMixedMutation (Prompt 2)");
      translateMixedMutation.mutate({ stlCode: stlInput, symbolTable });
    } else {
      console.log("[DEBUG handleTranslateFull] → calling translateFullMutation (Prompt 3)");
      translateFullMutation.mutate({ stlCode: stlInput, symbolTable, dbSources });
    }
  }, [editedDbs, editedSymbols, stlInput, buildSymbolTable, translateMixedMutation, translateFullMutation]);

  // Edit mode handlers (post-translation editing)
  const handleEditDataStructure = useCallback(() => {
    setIsEditMode(true);
    setDataStructureModalOpen(true);
  }, []);

  const handleEditDbVariables = useCallback(() => {
    setIsEditMode(true);
    setDataVariablesModalOpen(true);
  }, []);

  // Download Tag Table for TIA Portal
  const downloadTagTable = useCallback(() => {
    // 1. Filter Data (Remove DBs) - Combine all non-DB items
    const allItems = [
      ...editedInputs,
      ...editedOutputs,
      ...editedMemory,
      ...editedTimers,
      ...editedCounters,
    ];

    // Filter out items without symbol names
    const validItems = allItems.filter(item => item.symbol_name && item.symbol_name.trim() !== "");

    if (validItems.length === 0) {
      toast({
        title: "No Tags to Export",
        description: "Please add symbol names to your data structure first.",
        variant: "destructive",
      });
      return;
    }

    // Map to TIA Portal format
    const data = validItems.map(item => ({
      "Name": item.symbol_name,
      "Path": "Default tag table",
      "Data Type": item.suggested_type || "Bool",
      "Logical Address": "%" + item.address.replace(/\s+/g, ""),
      "Comment": "Imported from PLCflow Wizard",
    }));

    // 2. Create Binary Workbook
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(data);
    XLSX.utils.book_append_sheet(wb, ws, "Tags");

    // 3. Save as Real Excel File
    XLSX.writeFile(wb, "TIA_Tags_Export.xlsx");

    toast({
      title: "Tags Exported",
      description: `Successfully exported ${validItems.length} tags to TIA_Tags_Export.xlsx`,
    });
  }, [editedInputs, editedOutputs, editedMemory, editedTimers, editedCounters, toast]);

  // Immutable state update helpers
  const updateInput = useCallback((index: number, field: keyof DataStructureItem, value: string) => {
    setEditedInputs(prev => prev.map((item, i) => i === index ? { ...item, [field]: value } : item));
  }, []);

  const updateOutput = useCallback((index: number, field: keyof DataStructureItem, value: string) => {
    setEditedOutputs(prev => prev.map((item, i) => i === index ? { ...item, [field]: value } : item));
  }, []);

  const updateMemory = useCallback((index: number, field: keyof DataStructureItem, value: string) => {
    setEditedMemory(prev => prev.map((item, i) => i === index ? { ...item, [field]: value } : item));
  }, []);

  const updateTimer = useCallback((index: number, field: keyof DataStructureItem, value: string) => {
    setEditedTimers(prev => prev.map((item, i) => i === index ? { ...item, [field]: value } : item));
  }, []);

  const updateCounter = useCallback((index: number, field: keyof DataStructureItem, value: string) => {
    setEditedCounters(prev => prev.map((item, i) => i === index ? { ...item, [field]: value } : item));
  }, []);

  const updateDb = useCallback((index: number, field: keyof DbItem, value: string) => {
    setEditedDbs(prev => prev.map((item, i) => i === index ? { ...item, [field]: value } : item));
  }, []);

  const updateSymbol = useCallback((index: number, field: keyof SymbolItem, value: string) => {
    setEditedSymbols(prev => prev.map((item, i) => i === index ? { ...item, [field]: value } : item));
  }, []);

  const handleCopy = useCallback(async () => {
    if (!sclOutput) return;
    try {
      await navigator.clipboard.writeText(sclOutput);
      setCopied(true);
      toast({ title: "Copied", description: "SCL code copied to clipboard." });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast({ title: "Copy Failed", description: "Failed to copy to clipboard.", variant: "destructive" });
    }
  }, [sclOutput, toast]);

  const handleClear = useCallback(() => {
    setStlInput("");
    setSclOutput("");
    setTranslatedDBs([]);
    setDataStructure(null);
    setEditedInputs([]);
    setEditedOutputs([]);
    setEditedMemory([]);
    setEditedTimers([]);
    setEditedCounters([]);
    setEditedDbs([]);
    setEditedSymbols([]);
  }, []);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        handleConvert();
      }
    },
    [handleConvert]
  );

  const renderAddressTable = (title: string, items: DataStructureItem[], type: "inputs" | "outputs" | "memory" | "timers" | "counters") => {
    if (items.length === 0) return null;
    const updateFn = type === "inputs" ? updateInput 
      : type === "outputs" ? updateOutput 
      : type === "memory" ? updateMemory 
      : type === "timers" ? updateTimer 
      : updateCounter;
    
    return (
      <div className="mb-4">
        <h4 className="text-sm font-medium mb-2">{title}</h4>
        <div className="border rounded-md overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-muted">
              <tr>
                <th className="px-3 py-2 text-left font-medium">Address</th>
                <th className="px-3 py-2 text-left font-medium">Type</th>
                <th className="px-3 py-2 text-left font-medium">Symbol Name</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item, idx) => (
                <tr key={`${type}-${idx}`} className="border-t">
                  <td className="px-3 py-2 font-mono text-xs">{item.address}</td>
                  <td className="px-3 py-2">
                    <Select
                      value={item.suggested_type || "__none__"}
                      onValueChange={(v) => updateFn(idx, "suggested_type", v === "__none__" ? "" : v)}
                    >
                      <SelectTrigger className="h-8 text-xs" data-testid={`select-type-${type}-${idx}`}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__none__">Select Type...</SelectItem>
                        <SelectItem value="BOOL">BOOL</SelectItem>
                        <SelectItem value="BYTE">BYTE</SelectItem>
                        <SelectItem value="WORD">WORD</SelectItem>
                        <SelectItem value="DWORD">DWORD</SelectItem>
                        <SelectItem value="INT">INT</SelectItem>
                        <SelectItem value="DINT">DINT</SelectItem>
                        <SelectItem value="REAL">REAL</SelectItem>
                        <SelectItem value="TIME">TIME</SelectItem>
                        <SelectItem value="TIMER">TIMER</SelectItem>
                        <SelectItem value="COUNTER">COUNTER</SelectItem>
                      </SelectContent>
                    </Select>
                  </td>
                  <td className="px-3 py-2">
                    <Input
                      value={item.symbol_name}
                      onChange={(e) => updateFn(idx, "symbol_name", e.target.value)}
                      placeholder="Enter symbol name..."
                      className="h-8 text-xs"
                      data-testid={`input-symbol-${type}-${idx}`}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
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
                  {conversionLabel}
                </p>
              </div>
            </Link>
            <div className="flex items-center gap-2">
              <StyledNavButton href="/converter" data-testid="button-nav-converter">
                <ArrowUpCircle className="w-3.5 h-3.5" />
                Upgrade
              </StyledNavButton>
              <StyledNavButton href="/scl-generator" data-testid="button-nav-generator">
                <Sparkles className="w-3.5 h-3.5" />
                Generator
              </StyledNavButton>
              <StyledNavButton href="/scl-to-rockwell" data-testid="button-nav-scl-to-rockwell">
                <ArrowLeftRight className="w-3.5 h-3.5" />
                Convert
              </StyledNavButton>
              <StyledNavButton href="/chat" data-testid="button-nav-chat">
                Chat
                <MessageCircle className="w-3.5 h-3.5" />
              </StyledNavButton>
              <div className="border-l h-6 mx-1" />
              <StyledNavButton href="/subscribe" data-testid="button-nav-subscribe">
                Subscribe
              </StyledNavButton>
              <div className="border-l h-6 mx-1" />
              <ProfileAvatarMenu />
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
        {/* Source/Target Selection */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
          <div className="flex flex-col gap-2">
            <label className="text-sm font-medium text-muted-foreground">STL Source Type</label>
            <Select value={stlSource} onValueChange={(v) => setStlSource(v as StlSourceType)}>
              <SelectTrigger data-testid="select-stl-source">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="s7-300">Siemens S7-300 STL</SelectItem>
                <SelectItem value="s7-400">Siemens S7-400 STL</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-2">
            <label className="text-sm font-medium text-muted-foreground">Target SCL Type</label>
            <Select value={sclTarget} onValueChange={(v) => setSclTarget(v as SclTargetType)}>
              <SelectTrigger data-testid="select-scl-target">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="s7-1200">Siemens S7-1200 SCL</SelectItem>
                <SelectItem value="s7-1500">Siemens S7-1500 SCL</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="flex flex-col gap-3">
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
            <div className="flex items-center justify-between gap-4">
              <label className="text-sm font-medium">
                Generated SCL Code
              </label>
              {/* Tab switcher - only show when there's output and data blocks */}
              {sclOutput && translatedDBs.length > 0 && (
                <div className="flex items-center gap-1 bg-muted rounded-md p-1">
                  <Button
                    variant={outputTab === "scl" ? "secondary" : "ghost"}
                    size="sm"
                    onClick={() => setOutputTab("scl")}
                    className="h-7 px-3 text-xs"
                    data-testid="tab-scl"
                  >
                    SCL
                  </Button>
                  <Button
                    variant={outputTab === "datablocks" ? "secondary" : "ghost"}
                    size="sm"
                    onClick={() => setOutputTab("datablocks")}
                    className="h-7 px-3 text-xs"
                    data-testid="tab-datablocks"
                  >
                    Data Blocks ({translatedDBs.length})
                  </Button>
                </div>
              )}
            </div>
            <Card className="flex-1 min-h-[55vh] p-0 overflow-hidden relative">
              {isLoading ? (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-card">
                  <div className="relative">
                    <div className="w-16 h-16 rounded-full border-4 border-muted" />
                    <div className="absolute inset-0 w-16 h-16 rounded-full border-4 border-primary border-t-transparent animate-spin" />
                  </div>
                  <div className="flex flex-col items-center gap-1">
                    <p className="text-sm font-medium">
                      {analyzeMutation.isPending ? "Analyzing..." : "Converting..."}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {analyzeMutation.isPending ? "Extracting data structure" : "Processing STL code"}
                    </p>
                  </div>
                </div>
              ) : sclOutput ? (
                <div className="h-full min-h-[55vh] flex flex-col">
                  {/* Edit Buttons - Always at top */}
                  {(editedInputs.length > 0 || editedOutputs.length > 0 || editedMemory.length > 0 || editedTimers.length > 0 || editedCounters.length > 0 || editedDbs.length > 0) && (
                    <div className="border-b p-4 flex flex-wrap gap-2 flex-shrink-0">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={handleEditDataStructure}
                        className="gap-1.5"
                        data-testid="button-edit-data-structure"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        Edit Data Structure
                      </Button>
                      {editedDbs.length > 0 && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={handleEditDbVariables}
                          className="gap-1.5"
                          data-testid="button-edit-db-variables"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          Edit DB Variables
                        </Button>
                      )}
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={downloadTagTable}
                        className="gap-1.5"
                        data-testid="button-download-tags"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Download Tags (.xlsx)
                      </Button>
                    </div>
                  )}

                  {/* SCL Tab Content */}
                  {(outputTab === "scl" || translatedDBs.length === 0) && (
                    <div className="flex-1 overflow-hidden">
                      <CodeViewer
                        title="Generated SCL"
                        code={sclOutput}
                        className="h-full"
                        onCopy={() => setCopied(true)}
                      />
                    </div>
                  )}

                  {/* Data Blocks Tab Content */}
                  {outputTab === "datablocks" && translatedDBs.length > 0 && (
                    <div className="flex-1 flex flex-col overflow-hidden">
                      {/* Top control row */}
                      <div className="flex items-center justify-between gap-4 p-3 border-b flex-shrink-0">
                        <div className="flex items-center gap-3">
                          {/* Selected/All toggle */}
                          <div className="flex items-center gap-1 bg-muted rounded-md p-1">
                            <Button
                              variant={dbViewMode === "selected" ? "secondary" : "ghost"}
                              size="sm"
                              onClick={() => setDbViewMode("selected")}
                              className="h-7 px-3 text-xs"
                              data-testid="toggle-db-selected"
                            >
                              Selected
                            </Button>
                            <Button
                              variant={dbViewMode === "all" ? "secondary" : "ghost"}
                              size="sm"
                              onClick={() => setDbViewMode("all")}
                              className="h-7 px-3 text-xs"
                              data-testid="toggle-db-all"
                            >
                              All
                            </Button>
                          </div>
                          {/* Block selector - only in Selected mode */}
                          {dbViewMode === "selected" && (
                            <>
                              <span className="text-sm text-muted-foreground">Block:</span>
                              <Select
                                value={selectedDbIndex.toString()}
                                onValueChange={(v) => setSelectedDbIndex(parseInt(v))}
                                disabled={translatedDBs.length === 1}
                              >
                                <SelectTrigger className="w-[200px] h-9" data-testid="select-db-block">
                                  <SelectValue placeholder="Select block" />
                                </SelectTrigger>
                                <SelectContent>
                                  {translatedDBs.map((db, idx) => (
                                    <SelectItem key={idx} value={idx.toString()}>
                                      {db.dbName}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </>
                          )}
                        </div>
                        {/* Actions for Selected mode */}
                        {dbViewMode === "selected" && (
                          <div className="flex gap-2">
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => {
                                const db = translatedDBs[selectedDbIndex];
                                if (db) {
                                  const textWithCRLF = db.translatedCode.replace(/\n/g, "\r\n");
                                  navigator.clipboard.writeText(textWithCRLF);
                                  toast({
                                    title: `Copied ${db.dbName}`,
                                    description: "Data block copied to clipboard",
                                  });
                                }
                              }}
                              className="gap-1.5"
                              data-testid="button-copy-db"
                            >
                              <Copy className="w-3.5 h-3.5" />
                              Copy
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                const db = translatedDBs[selectedDbIndex];
                                if (db) {
                                  const textWithCRLF = db.translatedCode.replace(/\n/g, "\r\n");
                                  const blob = new Blob([textWithCRLF], { type: "text/plain" });
                                  const url = URL.createObjectURL(blob);
                                  const a = document.createElement("a");
                                  a.href = url;
                                  a.download = `${db.dbName}.scl`;
                                  document.body.appendChild(a);
                                  a.click();
                                  document.body.removeChild(a);
                                  URL.revokeObjectURL(url);
                                }
                              }}
                              className="gap-1.5"
                              data-testid="button-download-db"
                            >
                              <Download className="w-3.5 h-3.5" />
                              Download .scl
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setDbPreviewOpen(true)}
                              className="gap-1.5"
                              data-testid="button-fullscreen-db"
                            >
                              <Maximize2 className="w-3.5 h-3.5" />
                              Fullscreen
                            </Button>
                          </div>
                        )}
                        {/* Actions for All mode */}
                        {dbViewMode === "all" && translatedDBs.length > 1 && (
                          <div className="flex gap-2">
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => {
                                const allCode = translatedDBs.map(db => 
                                  `// === ${db.dbName} ===\n${db.translatedCode}`
                                ).join("\n\n");
                                const textWithCRLF = allCode.replace(/\n/g, "\r\n");
                                navigator.clipboard.writeText(textWithCRLF);
                                toast({
                                  title: "Copied all blocks",
                                  description: `${translatedDBs.length} data blocks copied to clipboard`,
                                });
                              }}
                              className="gap-1.5"
                              data-testid="button-copy-all-db"
                            >
                              <Copy className="w-3.5 h-3.5" />
                              Copy All
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                translatedDBs.forEach((db, idx) => {
                                  setTimeout(() => {
                                    const textWithCRLF = db.translatedCode.replace(/\n/g, "\r\n");
                                    const blob = new Blob([textWithCRLF], { type: "text/plain" });
                                    const url = URL.createObjectURL(blob);
                                    const a = document.createElement("a");
                                    a.href = url;
                                    a.download = `${db.dbName}.scl`;
                                    document.body.appendChild(a);
                                    a.click();
                                    document.body.removeChild(a);
                                    URL.revokeObjectURL(url);
                                  }, idx * 100);
                                });
                                toast({
                                  title: "Downloading all blocks",
                                  description: `${translatedDBs.length} files`,
                                });
                              }}
                              className="gap-1.5"
                              data-testid="button-download-all-db"
                            >
                              <Download className="w-3.5 h-3.5" />
                              Download All
                            </Button>
                          </div>
                        )}
                      </div>

                      {/* Body: Selected mode - inline code viewer */}
                      {dbViewMode === "selected" && (
                        <div className="flex-1 overflow-hidden bg-muted/30">
                          <div className="h-full overflow-auto">
                            <pre className="p-4 font-mono text-sm whitespace-pre-wrap break-words" data-testid="text-db-inline">
                              {translatedDBs[selectedDbIndex]?.translatedCode || ""}
                            </pre>
                          </div>
                        </div>
                      )}

                      {/* Body: All mode - accordion list */}
                      {dbViewMode === "all" && (
                        <div className="flex-1 overflow-auto px-4">
                          <Accordion type="multiple" className="w-full">
                            {translatedDBs.map((db, idx) => (
                              <AccordionItem key={idx} value={`db-${idx}`}>
                                <AccordionTrigger className="text-sm" data-testid={`accordion-trigger-${idx}`}>
                                  {db.dbName}
                                </AccordionTrigger>
                                <AccordionContent>
                                  <div className="border rounded-md overflow-hidden bg-card">
                                    <div className="flex items-center justify-between p-2 border-b bg-muted/30">
                                      <span className="text-xs text-muted-foreground">{db.dbName}</span>
                                      <div className="flex gap-1">
                                        <Button
                                          variant="ghost"
                                          size="sm"
                                          onClick={() => {
                                            const textWithCRLF = db.translatedCode.replace(/\n/g, "\r\n");
                                            navigator.clipboard.writeText(textWithCRLF);
                                            toast({
                                              title: `Copied ${db.dbName}`,
                                              description: "Data block copied to clipboard",
                                            });
                                          }}
                                          className="h-7 gap-1 text-xs"
                                          data-testid={`button-copy-db-${idx}`}
                                        >
                                          <Copy className="w-3 h-3" />
                                          Copy
                                        </Button>
                                        <Button
                                          variant="ghost"
                                          size="sm"
                                          onClick={() => {
                                            const textWithCRLF = db.translatedCode.replace(/\n/g, "\r\n");
                                            const blob = new Blob([textWithCRLF], { type: "text/plain" });
                                            const url = URL.createObjectURL(blob);
                                            const a = document.createElement("a");
                                            a.href = url;
                                            a.download = `${db.dbName}.scl`;
                                            document.body.appendChild(a);
                                            a.click();
                                            document.body.removeChild(a);
                                            URL.revokeObjectURL(url);
                                          }}
                                          className="h-7 gap-1 text-xs"
                                          data-testid={`button-download-db-${idx}`}
                                        >
                                          <Download className="w-3 h-3" />
                                          Download
                                        </Button>
                                      </div>
                                    </div>
                                    <pre className="p-3 font-mono text-xs whitespace-pre-wrap break-words max-h-[300px] overflow-auto">
                                      {db.translatedCode}
                                    </pre>
                                  </div>
                                </AccordionContent>
                              </AccordionItem>
                            ))}
                          </Accordion>
                        </div>
                      )}
                    </div>
                  )}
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
            disabled={isLoading || !stlInput.trim()}
            className="w-full sm:w-auto px-8 gap-2"
            data-testid="button-convert"
          >
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                {analyzeMutation.isPending ? "Analyzing..." : "Converting..."}
              </>
            ) : (
              <>
                Upgrade
                <ChevronRight className="w-4 h-4" />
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

      {/* Data Structure Modal (Step 2) */}
      <Dialog open={dataStructureModalOpen} onOpenChange={setDataStructureModalOpen}>
        <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Data Structure Analysis</DialogTitle>
            <DialogDescription>
              We found the following addresses in your STL code. Fill in the symbol names for a cleaner translation, or skip for quick output with absolute addresses.
            </DialogDescription>
          </DialogHeader>
          
          <div className="py-4">
            {renderAddressTable("Inputs (I)", editedInputs, "inputs")}
            {renderAddressTable("Outputs (Q)", editedOutputs, "outputs")}
            {renderAddressTable("Memory (M)", editedMemory, "memory")}
            {renderAddressTable("Timers (T)", editedTimers, "timers")}
            {renderAddressTable("Counters (C)", editedCounters, "counters")}
            
            {editedDbs.length > 0 && (
              <div className="mb-4">
                <h4 className="text-sm font-medium mb-2">Data Blocks (DB)</h4>
                <div className="border rounded-md overflow-hidden">
                  <table className="w-full text-sm">
                    <thead className="bg-muted">
                      <tr>
                        <th className="px-3 py-2 text-left font-medium">DB Number</th>
                        <th className="px-3 py-2 text-left font-medium">Symbol Name</th>
                      </tr>
                    </thead>
                    <tbody>
                      {editedDbs.map((db, idx) => (
                        <tr key={`db-${idx}`} className="border-t">
                          <td className="px-3 py-2 font-mono text-xs">DB {db.db_number}</td>
                          <td className="px-3 py-2">
                            <Input
                              value={db.symbol_name}
                              onChange={(e) => updateDb(idx, "symbol_name", e.target.value)}
                              placeholder="Enter DB name..."
                              className="h-8 text-xs"
                              data-testid={`input-db-symbol-${idx}`}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
            
            {editedSymbols.length > 0 && (
              <div className="mb-4">
                <h4 className="text-sm font-medium mb-2">Existing Symbols (Quoted Names)</h4>
                <p className="text-xs text-muted-foreground mb-2">
                  These are pre-existing symbol names found in your code. If they reference Data Blocks, you can provide the DB source below.
                </p>
                <div className="border rounded-md overflow-hidden">
                  <table className="w-full text-sm">
                    <thead className="bg-muted">
                      <tr>
                        <th className="px-3 py-2 text-left font-medium">Symbol Name</th>
                        <th className="px-3 py-2 text-left font-medium">Type</th>
                      </tr>
                    </thead>
                    <tbody>
                      {editedSymbols.map((sym, idx) => (
                        <tr key={`symbol-${idx}`} className="border-t">
                          <td className="px-3 py-2 font-mono text-xs">"{sym.name}"</td>
                          <td className="px-3 py-2">
                            <Select
                              value={sym.suggested_type || "__none__"}
                              onValueChange={(v) => updateSymbol(idx, "suggested_type", v === "__none__" ? "" : v)}
                            >
                              <SelectTrigger className="h-8 text-xs" data-testid={`select-symbol-type-${idx}`}>
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="__none__">Select Type...</SelectItem>
                                <SelectItem value="BOOL">BOOL</SelectItem>
                                <SelectItem value="BYTE">BYTE</SelectItem>
                                <SelectItem value="WORD">WORD</SelectItem>
                                <SelectItem value="DWORD">DWORD</SelectItem>
                                <SelectItem value="INT">INT</SelectItem>
                                <SelectItem value="DINT">DINT</SelectItem>
                                <SelectItem value="REAL">REAL</SelectItem>
                                <SelectItem value="DB">DB (Data Block)</SelectItem>
                              </SelectContent>
                            </Select>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            {!isEditMode && (
              <Button variant="outline" onClick={handleSkipDataStructure} data-testid="button-skip-structure">
                <X className="w-4 h-4 mr-2" />
                Skip (Quick Translation)
              </Button>
            )}
            <Button onClick={handleNextToDataVariables} data-testid="button-next-variables">
              {isEditMode ? (
                <>
                  <RefreshCw className="w-4 h-4 mr-2" />
                  {(editedDbs.length > 0 || editedSymbols.some(s => s.suggested_type === "DB")) ? "Next" : "Update Translation"}
                </>
              ) : (
                <>
                  Next
                  <ChevronRight className="w-4 h-4 ml-2" />
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Data Variables Modal (Step 3) */}
      <Dialog open={dataVariablesModalOpen} onOpenChange={setDataVariablesModalOpen}>
        <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Data Block Variables</DialogTitle>
            <DialogDescription>
              Paste the DB source code (STRUCT...END_STRUCT) to auto-translate internal variables. Skip if you only want symbol names.
            </DialogDescription>
          </DialogHeader>
          
          <div className="py-4 space-y-4">
            {editedDbs.map((db, idx) => (
              <div key={`db-source-${idx}`}>
                <label className="text-sm font-medium mb-2 block">
                  {db.symbol_name || db.suggested_name || `DB ${db.db_number}`}
                </label>
                <Textarea
                  value={db.db_source}
                  onChange={(e) => updateDb(idx, "db_source", e.target.value)}
                  placeholder={`Paste STRUCT...END_STRUCT code for DB ${db.db_number}...`}
                  className="font-mono text-xs min-h-[150px]"
                  data-testid={`input-db-source-${idx}`}
                />
              </div>
            ))}
            {editedSymbols.map((sym, actualIdx) => sym.suggested_type === "DB" ? (
              <div key={`symbol-db-source-${actualIdx}`}>
                <label className="text-sm font-medium mb-2 block">
                  "{sym.name}" (Symbol)
                </label>
                <Textarea
                  value={sym.db_source}
                  onChange={(e) => updateSymbol(actualIdx, "db_source", e.target.value)}
                  placeholder={`Paste STRUCT...END_STRUCT code for "${sym.name}"...`}
                  className="font-mono text-xs min-h-[150px]"
                  data-testid={`input-symbol-db-source-${actualIdx}`}
                />
              </div>
            ) : null)}
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            {!isEditMode && (
              <Button variant="outline" onClick={handleSkipDataVariables} data-testid="button-skip-variables">
                <X className="w-4 h-4 mr-2" />
                Skip (Without DB Variables)
              </Button>
            )}
            <Button onClick={handleTranslateFull} data-testid="button-translate-full">
              {isEditMode ? (
                <>
                  <RefreshCw className="w-4 h-4 mr-2" />
                  Update Translation
                </>
              ) : (
                <>
                  Translate Full
                  <ChevronRight className="w-4 h-4 ml-2" />
                </>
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

      {/* DB Fullscreen Modal */}
      <Dialog open={dbPreviewOpen} onOpenChange={setDbPreviewOpen}>
        <DialogContent className="max-w-4xl max-h-[85vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle>
              {translatedDBs[selectedDbIndex]?.dbName || "Data Block"}
            </DialogTitle>
            <DialogDescription>
              Fullscreen view of translated SCL code
            </DialogDescription>
          </DialogHeader>
          <div className="flex-1 overflow-auto bg-muted/30 rounded-md border">
            <pre className="p-4 font-mono text-sm whitespace-pre-wrap break-words" data-testid="text-db-fullscreen">
              {translatedDBs[selectedDbIndex]?.translatedCode || ""}
            </pre>
          </div>
          <DialogFooter className="flex-shrink-0">
            <Button
              variant="outline"
              onClick={() => setDbPreviewOpen(false)}
              data-testid="button-close-fullscreen"
            >
              Close
            </Button>
            <Button
              onClick={() => {
                const db = translatedDBs[selectedDbIndex];
                if (db) {
                  const textWithCRLF = db.translatedCode.replace(/\n/g, "\r\n");
                  navigator.clipboard.writeText(textWithCRLF);
                  toast({
                    title: `Copied ${db.dbName}`,
                    description: "Data block copied to clipboard",
                  });
                }
              }}
              className="gap-1.5"
              data-testid="button-copy-fullscreen"
            >
              <Copy className="w-3.5 h-3.5" />
              Copy
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
