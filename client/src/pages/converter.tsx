import { useState, useCallback, useMemo, useEffect, useRef } from "react";
import { useMutation } from "@tanstack/react-query";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { Cpu, ArrowRight, ArrowLeftRight, ArrowUpCircle, Copy, Check, Loader2, AlertCircle, Sparkles, MessageCircle, ChevronRight, X, Zap, Pencil, FileText, RefreshCw, Download, Maximize2, Send, BookOpen, Code2 } from "lucide-react";
import { CodeViewer } from "@/components/code-viewer";
import { Accordion, AccordionItem, AccordionTrigger, AccordionContent } from "@/components/ui/accordion";
import { FunctionalitySummaryView, type FunctionalitySummary } from "@/components/functionality-summary-view";

declare const XLSX: any;
import JSZip from "jszip";
import { queryClient } from "@/lib/queryClient";
import { useAuth } from "@/lib/authContext";
import { ProfileAvatarMenu } from "@/components/profile-avatar-menu";
import { OutOfCreditsModal, type OutOfCreditsReason } from "@/components/out-of-credits-modal";
import { AuthModal } from "@/components/auth-modal";
import { StyledNavButton } from "@/components/styled-nav-button";
import { CommentSquares } from "@/components/CommentSquares";
import { type CommentPrefs, loadCommentPrefs, saveCommentPrefs } from "@/lib/commentPrefs";
import { sanitizeSclOutput } from "@/lib/sclSanitizer";
import type { PromptContext } from "@/lib/outputInstructions";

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

interface IndirectAccess {
  operand: string;
  direction: "read" | "write" | "read_write" | string;
  pointer_register: string;
  base_pointer: string;
  area_token: string;
  selector: string;
  dynamic_offset_source: string;
  taggable_as_fixed_address: false;
}

interface IssueAnchor {
  type: "timer" | "counter" | "db_address" | "stl_label" | "stl_line_contains" | "memory" | "input" | "output" | "pattern";
  value: string;
}

interface Issue {
  kind: "WARN" | "ASSUME";
  message: string;
  anchor: IssueAnchor;
}

interface DataStructure {
  inputs: DataStructureItem[];
  outputs: DataStructureItem[];
  memory: DataStructureItem[];
  timers: DataStructureItem[];
  counters: DataStructureItem[];
  dbs: DbItem[];
  symbols: SymbolItem[];
  issues?: Issue[];
  indirect_accesses?: IndirectAccess[];
}

type StlSourceType = "s7-300" | "s7-400";
type SclTargetType = "s7-1200" | "s7-1500";
type ConversionMode = "legacy" | "wizard";
type DbHandlingMode = "optimized" | "classic" | "unchanged";

const STL_SOURCE_LABELS: Record<StlSourceType, string> = {
  "s7-300": "Siemens S7-300 STL",
  "s7-400": "Siemens S7-400 STL",
};

const SCL_TARGET_LABELS: Record<SclTargetType, string> = {
  "s7-1200": "Siemens S7-1200 SCL",
  "s7-1500": "Siemens S7-1500 SCL",
};

const CONVERTER_STORAGE_KEY = "plcflow_converter_state_v1";

interface SavedConverterState {
  stlInput: string;
  sclOutput: string;
  sclCodeWithWarnAssume: string;
  stlSource: StlSourceType;
  sclTarget: SclTargetType;
  translatedDBs: Array<{ dbName: string; translatedCode: string }>;
  dataStructure: DataStructure | null;
  editedInputs: DataStructureItem[];
  editedOutputs: DataStructureItem[];
  editedMemory: DataStructureItem[];
  editedTimers: DataStructureItem[];
  editedCounters: DataStructureItem[];
  editedDbs: DbItem[];
  editedSymbols: SymbolItem[];
  functionalitySummary: FunctionalitySummary | null;
  leftPanel: "stl" | "summary";
  outputTab: "scl" | "datablocks";
  translationContext: PromptContext;
}

function loadSavedState(): SavedConverterState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(CONVERTER_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as SavedConverterState;
  } catch {
    return null;
  }
}

export default function Converter() {
  const savedRef = useRef<SavedConverterState | null | undefined>(undefined);
  if (savedRef.current === undefined) {
    savedRef.current = loadSavedState();
  }
  const s = savedRef.current;

  const [stlInput, setStlInput] = useState(s?.stlInput ?? "");
  const [sclOutput, setSclOutput] = useState(s?.sclOutput ?? "");
  const [translatedDBs, setTranslatedDBs] = useState<Array<{ dbName: string; translatedCode: string }>>(s?.translatedDBs ?? []);
  const [stlSource, setStlSource] = useState<StlSourceType>(s?.stlSource ?? "s7-300");
  const [sclTarget, setSclTarget] = useState<SclTargetType>(s?.sclTarget ?? "s7-1500");
  const conversionMode: ConversionMode = "wizard";
  const [creditsModalOpen, setCreditsModalOpen] = useState(false);
  const [creditsReason, setCreditsReason] = useState<OutOfCreditsReason>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const { toast } = useToast();
  const { session } = useAuth();

  const [dataStructure, setDataStructure] = useState<DataStructure | null>(s?.dataStructure ?? null);
  const [dataStructureModalOpen, setDataStructureModalOpen] = useState(false);
  const [dataVariablesModalOpen, setDataVariablesModalOpen] = useState(false);
  const [editedInputs, setEditedInputs] = useState<DataStructureItem[]>(s?.editedInputs ?? []);
  const [editedOutputs, setEditedOutputs] = useState<DataStructureItem[]>(s?.editedOutputs ?? []);
  const [editedMemory, setEditedMemory] = useState<DataStructureItem[]>(s?.editedMemory ?? []);
  const [editedTimers, setEditedTimers] = useState<DataStructureItem[]>(s?.editedTimers ?? []);
  const [editedCounters, setEditedCounters] = useState<DataStructureItem[]>(s?.editedCounters ?? []);
  const [editedDbs, setEditedDbs] = useState<DbItem[]>(s?.editedDbs ?? []);
  const [editedSymbols, setEditedSymbols] = useState<SymbolItem[]>(s?.editedSymbols ?? []);
  const [isEditMode, setIsEditMode] = useState(false);
  const [selectedDbIndex, setSelectedDbIndex] = useState(0);
  const [dbPreviewOpen, setDbPreviewOpen] = useState(false);
  const [outputTab, setOutputTab] = useState<"scl" | "datablocks">(s?.outputTab ?? "scl");
  
  const [functionalitySummary, setFunctionalitySummary] = useState<FunctionalitySummary | null>(s?.functionalitySummary ?? null);
  const [leftPanel, setLeftPanel] = useState<"stl" | "summary">(s?.leftPanel ?? "stl");
  const [editRequest, setEditRequest] = useState("");
  const [sclCodeWithWarnAssume, setSclCodeWithWarnAssume] = useState(s?.sclCodeWithWarnAssume ?? "");
  const editInputRef = useRef<HTMLInputElement>(null);
  
  const [commentPrefs, setCommentPrefs] = useState<CommentPrefs>(loadCommentPrefs);
  const [translationContext, setTranslationContext] = useState<PromptContext>(s?.translationContext ?? { isPrimitive: false, hasDataStructure: false });

  useEffect(() => {
    const state: SavedConverterState = {
      stlInput, sclOutput, sclCodeWithWarnAssume, stlSource, sclTarget,
      translatedDBs, dataStructure, editedInputs, editedOutputs, editedMemory,
      editedTimers, editedCounters, editedDbs, editedSymbols,
      functionalitySummary, leftPanel, outputTab, translationContext,
    };
    try {
      window.localStorage.setItem(CONVERTER_STORAGE_KEY, JSON.stringify(state));
    } catch {}
  }, [stlInput, sclOutput, sclCodeWithWarnAssume, stlSource, sclTarget,
      translatedDBs, dataStructure, editedInputs, editedOutputs, editedMemory,
      editedTimers, editedCounters, editedDbs, editedSymbols,
      functionalitySummary, leftPanel, outputTab, translationContext]);
  
  const [dbHandlingMode, setDbHandlingMode] = useState<DbHandlingMode>(() => {
    if (typeof window === "undefined") return "optimized";
    const stored = window.localStorage.getItem("plcflow_db_handling_mode");
    if (stored === "optimized" || stored === "classic" || stored === "unchanged") return stored;
    const legacy = window.localStorage.getItem("plcflow_db_optimized_access_default");
    if (legacy === "false") return "classic";
    return "optimized";
  });
  
  useEffect(() => {
    window.localStorage.setItem("plcflow_db_handling_mode", dbHandlingMode);
  }, [dbHandlingMode]);
  
  // Save comment preferences when they change
  const handleCommentPrefsChange = useCallback((newPrefs: CommentPrefs) => {
    setCommentPrefs(newPrefs);
    saveCommentPrefs(newPrefs);
  }, []);
  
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

  const displayScl = useMemo(() => {
    if (commentPrefs.warningsAssumptions && sclCodeWithWarnAssume) {
      return sclCodeWithWarnAssume;
    }
    return sclOutput;
  }, [commentPrefs.warningsAssumptions, sclCodeWithWarnAssume, sclOutput]);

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
      setSclCodeWithWarnAssume(data.sclCodeWithWarnAssume || "");
      setTranslatedDBs([]);
      if (data.functionalitySummary) {
        setFunctionalitySummary(data.functionalitySummary);
        setLeftPanel("summary");
      }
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
      ds.indirect_accesses = ds.indirect_accesses ?? [];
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
      const ctx: PromptContext = { isPrimitive: true, hasDataStructure: false };
      setTranslationContext(ctx);
      const response = await fetch("/api/stl/translate-raw", {
        method: "POST",
        headers: authHeaders,
        credentials: "include",
        body: JSON.stringify({ stlCode, request_id, source: stlSource, target: sclTarget, commentPrefs }),
      });
      const data = await response.json();
      if (!response.ok) {
        const err = new Error(data.error || "Translation failed") as ApiError;
        err.requires_signup = data.requires_signup;
        err.requires_subscription = data.requires_subscription;
        throw err;
      }
      return { ...data, ctx };
    },
    onSuccess: (data) => {
      const sanitized = sanitizeSclOutput(data.sclCode, commentPrefs, data.ctx);
      setSclOutput(sanitized);
      setSclCodeWithWarnAssume(data.sclCodeWithWarnAssume || "");
      setTranslatedDBs([]);
      if (data.functionalitySummary) {
        setFunctionalitySummary(data.functionalitySummary);
        setLeftPanel("summary");
      }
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
    mutationFn: async ({ stlCode, symbolTable, symbolTypes }: { stlCode: string; symbolTable: Record<string, string>; symbolTypes?: Record<string, string> }) => {
      const request_id = `stl-mixed-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      const ctx: PromptContext = { isPrimitive: false, hasDataStructure: true };
      setTranslationContext(ctx);
      const issues = dataStructure?.issues || [];
      const response = await fetch("/api/stl/translate-mixed", {
        method: "POST",
        headers: authHeaders,
        credentials: "include",
        body: JSON.stringify({ stlCode, symbolTable, symbolTypes, request_id, source: stlSource, target: sclTarget, commentPrefs, issues }),
      });
      const data = await response.json();
      if (!response.ok) {
        const err = new Error(data.error || "Translation failed") as ApiError;
        err.requires_signup = data.requires_signup;
        err.requires_subscription = data.requires_subscription;
        throw err;
      }
      return { ...data, ctx };
    },
    onSuccess: (data) => {
      const sanitized = sanitizeSclOutput(data.sclCode, commentPrefs, data.ctx);
      setSclOutput(sanitized);
      setSclCodeWithWarnAssume(data.sclCodeWithWarnAssume || "");
      setTranslatedDBs([]);
      if (data.functionalitySummary) {
        setFunctionalitySummary(data.functionalitySummary);
        setLeftPanel("summary");
      }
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
    mutationFn: async ({ stlCode, symbolTable, symbolTypes, dbSources, dbHandling }: { stlCode: string; symbolTable: Record<string, string>; symbolTypes?: Record<string, string>; dbSources: Array<{ dbName: string; dbSource: string }>; dbHandling: DbHandlingMode }) => {
      const request_id = `stl-full-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      const ctx: PromptContext = { isPrimitive: false, hasDataStructure: true };
      setTranslationContext(ctx);
      const issues = dataStructure?.issues || [];
      const optimizedAccess = dbHandling === "optimized" ? true : dbHandling === "classic" ? false : undefined;
      const response = await fetch("/api/stl/translate-full", {
        method: "POST",
        headers: authHeaders,
        credentials: "include",
        body: JSON.stringify({ stlCode, symbolTable, symbolTypes, dbSources, request_id, source: stlSource, target: sclTarget, commentPrefs, issues, optimizedAccess, dbHandling }),
      });
      const data = await response.json();
      if (!response.ok) {
        const err = new Error(data.error || "Translation failed") as ApiError;
        err.requires_signup = data.requires_signup;
        err.requires_subscription = data.requires_subscription;
        throw err;
      }
      return { ...data, ctx };
    },
    onSuccess: (data) => {
      const sanitized = sanitizeSclOutput(data.sclCode, commentPrefs, data.ctx);
      setSclOutput(sanitized);
      setSclCodeWithWarnAssume(data.sclCodeWithWarnAssume || "");
      setTranslatedDBs(data.translatedDBs || []);
      if (data.functionalitySummary) {
        setFunctionalitySummary(data.functionalitySummary);
        setLeftPanel("summary");
      }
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

  // SCL update mutation (incremental edit)
  const updateSclMutation = useMutation({
    mutationFn: async (changeRequest: string) => {
      const request_id = `scl-update-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      const symbolTable = buildSymbolTable();
      const dbDefsText = editedDbs
        .filter(db => db.db_source.trim().length > 0)
        .map(db => `DB Name: ${db.symbol_name || db.suggested_name || `DB${db.db_number}`}\nSource:\n${db.db_source}`)
        .join("\n\n---\n\n");

      const response = await fetch("/api/scl/update", {
        method: "POST",
        headers: authHeaders,
        credentials: "include",
        body: JSON.stringify({
          request_id,
          changeRequest,
          currentScl: sclOutput,
          symbolTableJson: JSON.stringify(symbolTable),
          symbolTypes: buildSymbolTypeMap(),
          dbDefinitionsText: dbDefsText || "",
          originalStl: stlInput,
          source: stlSource,
          target: sclTarget,
          commentPrefs,
          previousSummaryJson: functionalitySummary ? JSON.stringify(functionalitySummary) : undefined,
          dbHandling: dbHandlingMode,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        const err = new Error(data.error || "Update failed") as ApiError;
        err.requires_signup = data.requires_signup;
        err.requires_subscription = data.requires_subscription;
        throw err;
      }
      return data;
    },
    onSuccess: (data) => {
      setSclOutput(data.sclCode);
      setSclCodeWithWarnAssume(data.sclCodeWithWarnAssume || "");
      if (data.functionalitySummary) {
        setFunctionalitySummary(data.functionalitySummary);
      }
      setEditRequest("");
      queryClient.invalidateQueries({ queryKey: ['/api/balance'] });
      toast({
        title: "SCL Updated",
        description: data.changeLog?.[0]?.summary || "Change applied successfully.",
      });
      setTimeout(() => editInputRef.current?.focus(), 0);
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
        title: "Update Failed",
        description: error.message || "Could not apply the change.",
        variant: "destructive",
      });
    },
  });

  const isLoading = legacyConvertMutation.isPending || analyzeMutation.isPending || 
    translateRawMutation.isPending || translateMixedMutation.isPending || translateFullMutation.isPending ||
    updateSclMutation.isPending;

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

  const buildSymbolTypeMap = useCallback((): Record<string, string> => {
    const typeMap: Record<string, string> = {};
    const allItems = [...editedInputs, ...editedOutputs, ...editedMemory, ...editedTimers, ...editedCounters];
    allItems.forEach(item => {
      if (item.suggested_type && item.suggested_type.trim()) {
        typeMap[item.address] = item.suggested_type;
        if (item.symbol_name && item.symbol_name.trim()) {
          typeMap[item.symbol_name] = item.suggested_type;
        }
      }
    });
    return typeMap;
  }, [editedInputs, editedOutputs, editedMemory, editedTimers, editedCounters]);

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
      const symbolTypes = buildSymbolTypeMap();
      translateMixedMutation.mutate({ stlCode: stlInput, symbolTable, symbolTypes });
    }
  }, [editedDbs, editedSymbols, stlInput, buildSymbolTable, buildSymbolTypeMap, translateMixedMutation]);

  // Data Variables Modal: Skip (Path 2)
  const handleSkipDataVariables = useCallback(() => {
    setDataVariablesModalOpen(false);
    setIsEditMode(false);
    const symbolTable = buildSymbolTable();
    const symbolTypes = buildSymbolTypeMap();
    translateMixedMutation.mutate({ stlCode: stlInput, symbolTable, symbolTypes });
  }, [stlInput, buildSymbolTable, buildSymbolTypeMap, translateMixedMutation]);

  // Data Variables Modal: Translate Full (Path 3)
  const handleTranslateFull = useCallback(() => {
    setDataVariablesModalOpen(false);
    setIsEditMode(false);
    const symbolTable = buildSymbolTable();
    const symbolTypes = buildSymbolTypeMap();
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

    if (dbSources.length === 0 || dbHandlingMode === "unchanged") {
      translateMixedMutation.mutate({ stlCode: stlInput, symbolTable, symbolTypes });
    } else {
      translateFullMutation.mutate({ stlCode: stlInput, symbolTable, symbolTypes, dbSources, dbHandling: dbHandlingMode });
    }
  }, [editedDbs, editedSymbols, stlInput, buildSymbolTable, buildSymbolTypeMap, translateMixedMutation, translateFullMutation, dbHandlingMode]);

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
        description: "Please add symbol names to your symbol table first.",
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

  const downloadAll = useCallback(async () => {
    const zip = new JSZip();

    const sclText = displayScl.replace(/\n/g, "\r\n");
    zip.file("Main_Code.scl", sclText);

    if (translatedDBs.length > 0) {
      const dbFolder = zip.folder("DataBlocks");
      const sanitize = (name: string) => name.replace(/[\/\\:*?"<>|]/g, "_");
      if (dbFolder) {
        translatedDBs.forEach((db) => {
          dbFolder.file(`${sanitize(db.dbName)}.scl`, db.translatedCode.replace(/\n/g, "\r\n"));
        });

        const allDbCode = translatedDBs
          .map((db) => `// === ${db.dbName} ===\r\n${db.translatedCode.replace(/\n/g, "\r\n")}`)
          .join("\r\n\r\n");
        dbFolder.file("All_Data_Blocks.scl", allDbCode);
      }
    }

    const allTagItems = [
      ...editedInputs,
      ...editedOutputs,
      ...editedMemory,
      ...editedTimers,
      ...editedCounters,
    ].filter((item) => item.symbol_name && item.symbol_name.trim() !== "");

    if (allTagItems.length > 0 && typeof XLSX !== "undefined") {
      const data = allTagItems.map((item) => ({
        Name: item.symbol_name,
        Path: "Default tag table",
        "Data Type": item.suggested_type || "Bool",
        "Logical Address": "%" + item.address.replace(/\s+/g, ""),
        Comment: "Imported from PLCflow Wizard",
      }));
      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.json_to_sheet(data);
      XLSX.utils.book_append_sheet(wb, ws, "Tags");
      const xlsxData = XLSX.write(wb, { bookType: "xlsx", type: "array" });
      zip.file("TIA_Tags_Export.xlsx", xlsxData);
    }

    const blob = await zip.generateAsync({ type: "blob" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "PLCflow_Export.zip";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    const hasXlsx = allTagItems.length > 0 && typeof XLSX !== "undefined";
    const fileCount = 1 + (translatedDBs.length > 0 ? translatedDBs.length + 1 : 0) + (hasXlsx ? 1 : 0);
    toast({
      title: "Download Complete",
      description: `Exported ${fileCount} files in PLCflow_Export.zip`,
    });
  }, [displayScl, translatedDBs, editedInputs, editedOutputs, editedMemory, editedTimers, editedCounters, toast]);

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

  const handleClear = useCallback(() => {
    setStlInput("");
    setSclOutput("");
    setSclCodeWithWarnAssume("");
    setTranslatedDBs([]);
    setDataStructure(null);
    setEditedInputs([]);
    setEditedOutputs([]);
    setEditedMemory([]);
    setEditedTimers([]);
    setEditedCounters([]);
    setEditedDbs([]);
    setEditedSymbols([]);
    setFunctionalitySummary(null);
    setLeftPanel("stl");
    setEditRequest("");
    try { window.localStorage.removeItem(CONVERTER_STORAGE_KEY); } catch {}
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
              <img src="/favicon.png" alt="plcflow" className="w-10 h-10 rounded-lg" />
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
            <div className="flex items-center justify-between gap-4 flex-wrap min-h-[40px]">
              {functionalitySummary ? (
                <div className="flex items-center gap-1 bg-muted rounded-md p-1">
                  <Button
                    variant={leftPanel === "stl" ? "secondary" : "ghost"}
                    size="sm"
                    onClick={() => setLeftPanel("stl")}
                    className="h-7 px-3 text-xs gap-1.5"
                    data-testid="tab-stl-input"
                  >
                    <Code2 className="w-3 h-3" />
                    STL Input
                  </Button>
                  <Button
                    variant={leftPanel === "summary" ? "secondary" : "ghost"}
                    size="sm"
                    onClick={() => setLeftPanel("summary")}
                    className="h-7 px-3 text-xs gap-1.5"
                    data-testid="tab-summary"
                  >
                    <BookOpen className="w-3 h-3" />
                    Summary
                  </Button>
                </div>
              ) : (
                <label className="text-sm font-medium">
                  Input STL Code
                </label>
              )}
              <div className="flex items-center gap-3">
                <Link href="/chat">
                  <span className="inline-flex items-center gap-1 text-xs text-primary/80 hover-elevate rounded-md px-2 py-1 cursor-pointer border border-primary/20" data-testid="link-assistant-help">
                    <MessageCircle className="w-3 h-3" />
                    Assistant knows this tool — ask anything
                  </span>
                </Link>
                <span className="text-xs text-muted-foreground tabular-nums w-[4.5rem] text-right flex-shrink-0">
                  {leftPanel === "stl"
                    ? `${stlInput.length} chars`
                    : `${functionalitySummary ? JSON.stringify(functionalitySummary).length : 0} chars`}
                </span>
              </div>
            </div>
            <Card className="flex-1 min-h-[55vh] p-0 overflow-hidden">
              {leftPanel === "stl" ? (
                <Textarea
                  value={stlInput}
                  onChange={(e) => setStlInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder={`Paste your ${STL_SOURCE_LABELS[stlSource]} code here...`}
                  className="h-full min-h-[55vh] resize-none border-0 rounded-lg font-mono text-sm bg-card focus-visible:ring-0 focus-visible:ring-offset-0"
                  data-testid="input-stl-code"
                />
              ) : functionalitySummary ? (
                <FunctionalitySummaryView summary={functionalitySummary} />
              ) : null}
            </Card>
          </div>

          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-4 flex-wrap min-h-[40px]">
              <label className="text-sm font-medium">
                Generated SCL Code
              </label>
              <CommentSquares
                value={commentPrefs}
                onChange={handleCommentPrefsChange}
              />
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
                      {analyzeMutation.isPending ? "Analyzing..." : updateSclMutation.isPending ? "Updating..." : "Converting..."}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {analyzeMutation.isPending ? "Extracting symbol table" : updateSclMutation.isPending ? "Applying change" : "Processing STL code"}
                    </p>
                  </div>
                </div>
              ) : sclOutput ? (
                <div className="h-full min-h-[55vh] flex flex-col">
                  {/* Top control row - tabs and action buttons */}
                  <div className="border-b p-4 flex flex-wrap items-center gap-2 flex-shrink-0">
                    {translatedDBs.length > 0 && (
                      <div className="flex items-center gap-0.5 bg-muted rounded-md p-0.5">
                        <Button
                          variant={outputTab === "scl" ? "secondary" : "ghost"}
                          size="sm"
                          onClick={() => setOutputTab("scl")}
                          className="h-6 px-2 text-[11px]"
                          data-testid="tab-scl"
                        >
                          SCL
                        </Button>
                        <Button
                          variant={outputTab === "datablocks" ? "secondary" : "ghost"}
                          size="sm"
                          onClick={() => setOutputTab("datablocks")}
                          className="h-6 px-2 text-[11px]"
                          data-testid="tab-datablocks"
                        >
                          DBs ({translatedDBs.length})
                        </Button>
                      </div>
                    )}
                    {/* Edit buttons */}
                    {(editedInputs.length > 0 || editedOutputs.length > 0 || editedMemory.length > 0 || editedTimers.length > 0 || editedCounters.length > 0 || editedDbs.length > 0) && (
                      <>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={handleEditDataStructure}
                          className="gap-1.5"
                          data-testid="button-edit-data-structure"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          Edit Symbol Table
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
                            Edit DB Vars
                          </Button>
                        )}
                      </>
                    )}
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        const textWithCRLF = displayScl.replace(/\n/g, "\r\n");
                        navigator.clipboard.writeText(textWithCRLF);
                        toast({ title: "Copied", description: "SCL code copied to clipboard." });
                      }}
                      className="gap-1.5"
                      data-testid="button-copy-scl"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      Copy
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={downloadAll}
                      className="gap-1"
                      data-testid="button-download-all"
                    >
                      <Download className="w-3.5 h-3.5" />
                      All
                    </Button>
                  </div>

                  {/* SCL Tab Content */}
                  {(outputTab === "scl" || translatedDBs.length === 0) && (
                    <div className="flex-1 overflow-hidden">
                      <CodeViewer
                        code={displayScl}
                        className="h-full"
                        testIdSuffix="-scl"
                      />
                    </div>
                  )}

                  {/* Data Blocks Tab Content */}
                  {outputTab === "datablocks" && translatedDBs.length > 0 && (
                    <div className="flex-1 flex flex-col overflow-hidden">
                      {/* Top control row - actions for all blocks */}
                      {translatedDBs.length > 1 && (
                        <div className="flex items-center justify-start gap-2 p-3 border-b flex-shrink-0">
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

                      {/* Body: accordion list of all blocks */}
                      <div className="flex-1 overflow-auto px-4">
                        <Accordion type="multiple" className="w-full">
                          {translatedDBs.map((db, idx) => (
                            <AccordionItem key={idx} value={`db-${idx}`}>
                              <AccordionTrigger className="text-sm" data-testid={`accordion-trigger-${idx}`}>
                                {db.dbName}
                              </AccordionTrigger>
                              <AccordionContent>
                                <div className="border rounded-md overflow-hidden bg-card">
                                  <CodeViewer
                                    title={db.dbName}
                                    code={db.translatedCode}
                                    compact
                                    maxHeight="300px"
                                    testIdSuffix={`-db-${idx}`}
                                    actions={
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
                                    }
                                  />
                                </div>
                              </AccordionContent>
                            </AccordionItem>
                          ))}
                        </Accordion>
                      </div>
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

        {sclOutput && !isLoading ? (
          <div className="mt-6 flex items-center justify-center gap-2 max-w-2xl mx-auto">
            <div className="flex-1 relative">
              <Input
                ref={editInputRef}
                value={editRequest}
                onChange={(e) => setEditRequest(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey && editRequest.trim()) {
                    e.preventDefault();
                    updateSclMutation.mutate(editRequest.trim());
                  }
                }}
                placeholder="Describe what to change..."
                className="pr-10 text-sm"
                disabled={updateSclMutation.isPending}
                data-testid="input-edit-request"
              />
              <button
                type="button"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground disabled:opacity-40 disabled:pointer-events-none transition-colors"
                disabled={!editRequest.trim() || updateSclMutation.isPending}
                onClick={() => {
                  if (editRequest.trim()) {
                    updateSclMutation.mutate(editRequest.trim());
                  }
                }}
                data-testid="button-send-edit"
              >
                {updateSclMutation.isPending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
              </button>
            </div>
            <Button
              variant="outline"
              onClick={handleClear}
              data-testid="button-clear"
            >
              Clear All
            </Button>
          </div>
        ) : (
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
            {stlInput && (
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
        )}
      </main>

      <p className="text-sm text-muted-foreground text-center py-2">AI-generated SCL may contain inaccuracies. Intended to accelerate conversion, not replace engineers.</p>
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
            <DialogTitle>Symbol Table Analysis</DialogTitle>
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

            {(dataStructure?.indirect_accesses ?? []).length > 0 && (
              <div className="mb-4">
                <h4 className="text-sm font-medium mb-1">Indirect / Pointer Accesses</h4>
                <p className="text-xs text-muted-foreground mb-3">
                  These are indirect pointer-based accesses detected in the STL (e.g. AR1/AR2 bracketed operands like DIX&nbsp;[&nbsp;AR1,&nbsp;P#0.7&nbsp;]).
                  They do not represent a single fixed address like I0.0 or MW10, so they cannot be tagged as normal symbol-table entries.
                  PLCflow will preserve these semantics using PEEK/POKE-style translation.
                </p>
                <div className="border rounded-md overflow-hidden">
                  <table className="w-full text-sm">
                    <thead className="bg-muted">
                      <tr>
                        <th className="px-3 py-2 text-left font-medium">Operand</th>
                        <th className="px-3 py-2 text-left font-medium">Direction</th>
                        <th className="px-3 py-2 text-left font-medium">Register</th>
                        <th className="px-3 py-2 text-left font-medium">Base Pointer</th>
                        <th className="px-3 py-2 text-left font-medium">Selector</th>
                        <th className="px-3 py-2 text-left font-medium">Offset Source</th>
                        <th className="px-3 py-2 text-left font-medium">Area</th>
                        <th className="px-3 py-2 text-left font-medium">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(dataStructure?.indirect_accesses ?? []).map((ia, idx) => (
                        <tr key={`ia-${idx}`} className="border-t">
                          <td className="px-3 py-2 font-mono text-xs" data-testid={`text-ia-operand-${idx}`}>{ia.operand}</td>
                          <td className="px-3 py-2">
                            <span className={`inline-block text-[10px] font-medium px-1.5 py-0.5 rounded ${
                              ia.direction === "read" ? "bg-blue-500/15 text-blue-400" :
                              ia.direction === "write" ? "bg-orange-500/15 text-orange-400" :
                              "bg-purple-500/15 text-purple-400"
                            }`} data-testid={`badge-ia-direction-${idx}`}>
                              {ia.direction}
                            </span>
                          </td>
                          <td className="px-3 py-2 font-mono text-xs">{ia.pointer_register}</td>
                          <td className="px-3 py-2 font-mono text-xs">{ia.base_pointer}</td>
                          <td className="px-3 py-2 font-mono text-xs">{ia.selector}</td>
                          <td className="px-3 py-2 font-mono text-xs text-muted-foreground">{ia.dynamic_offset_source || "—"}</td>
                          <td className="px-3 py-2 font-mono text-xs">{ia.area_token}</td>
                          <td className="px-3 py-2">
                            <div className="flex gap-1">
                              <span className="inline-block text-[10px] font-medium px-1.5 py-0.5 rounded bg-muted text-muted-foreground">Indirect</span>
                              <span className="inline-block text-[10px] font-medium px-1.5 py-0.5 rounded bg-muted text-muted-foreground">Not taggable</span>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>

          <DialogFooter className="flex-col sm:flex-row gap-3">
            <div className="flex items-center gap-2 mr-auto">
              <Button
                variant="outline"
                size="sm"
                onClick={downloadTagTable}
                className="gap-1.5"
                data-testid="button-download-tags"
              >
                <Download className="w-3.5 h-3.5" />
                Export Tags (.xlsx)
              </Button>
              <span className="text-xs text-muted-foreground">Import into TIA Portal</span>
            </div>
            <div className="flex gap-2">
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
            </div>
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
            {/* DB Handling Mode Selector */}
            <div className="p-3 rounded-lg bg-muted/50 border border-border space-y-2">
              <span className="text-sm font-medium">DB Source Handling</span>
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => setDbHandlingMode("optimized")}
                  className={`flex flex-col items-center gap-1 rounded-md px-2 py-2 text-center transition-colors border ${dbHandlingMode === "optimized" ? "bg-primary text-primary-foreground border-primary" : "bg-background hover:bg-muted border-border"}`}
                  data-testid="db-mode-optimized"
                >
                  <span className="text-xs font-medium">Optimized</span>
                  <span className={`text-[10px] leading-tight ${dbHandlingMode === "optimized" ? "text-primary-foreground/80" : "text-muted-foreground"}`}>Symbolic access</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDbHandlingMode("classic")}
                  className={`flex flex-col items-center gap-1 rounded-md px-2 py-2 text-center transition-colors border ${dbHandlingMode === "classic" ? "bg-primary text-primary-foreground border-primary" : "bg-background hover:bg-muted border-border"}`}
                  data-testid="db-mode-classic"
                >
                  <span className="text-xs font-medium">Classic</span>
                  <span className={`text-[10px] leading-tight ${dbHandlingMode === "classic" ? "text-primary-foreground/80" : "text-muted-foreground"}`}>Fixed offsets</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDbHandlingMode("unchanged")}
                  className={`flex flex-col items-center gap-1 rounded-md px-2 py-2 text-center transition-colors border ${dbHandlingMode === "unchanged" ? "bg-primary text-primary-foreground border-primary" : "bg-background hover:bg-muted border-border"}`}
                  data-testid="db-mode-unchanged"
                >
                  <span className="text-xs font-medium">Unchanged</span>
                  <span className={`text-[10px] leading-tight ${dbHandlingMode === "unchanged" ? "text-primary-foreground/80" : "text-muted-foreground"}`}>No DB conversion</span>
                </button>
              </div>
              <p className="text-[11px] text-muted-foreground">
                {dbHandlingMode === "optimized" && "Best for symbolic access in S7-1200/1500. Generates DB sources with Optimized Access = TRUE."}
                {dbHandlingMode === "classic" && "Preserves classic offset-based layout. Recommended for pointer logic, indirect addressing, or PEEK/POKE."}
                {dbHandlingMode === "unchanged" && "Skips DB source conversion entirely. DB references remain offset-based (DBW/DBD/DBX)."}
              </p>
            </div>
            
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
        <DialogContent className="max-w-4xl max-h-[85vh] overflow-hidden flex flex-col p-0">
          <div className="flex-1 overflow-hidden rounded-lg border m-6 mb-0">
            {translatedDBs[selectedDbIndex] && (
              <CodeViewer
                title={translatedDBs[selectedDbIndex].dbName}
                code={translatedDBs[selectedDbIndex].translatedCode}
                className="h-full"
                testIdSuffix="-fullscreen"
              />
            )}
          </div>
          <div className="flex justify-end p-6 pt-4 flex-shrink-0">
            <Button
              variant="outline"
              onClick={() => setDbPreviewOpen(false)}
              data-testid="button-close-fullscreen"
            >
              Close
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
