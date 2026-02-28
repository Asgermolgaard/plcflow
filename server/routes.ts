import type { Express, Request } from "express";
import express from "express";
import { createServer, type Server } from "http";
import { readFileSync, existsSync } from "fs";
import { callLLMWithBackoff } from "./utils/openaiClient";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import { sclRenameRequestSchema, chatRequestSchema, contactRequestSchema } from "@shared/schema";
import { renameSclIdentifiers } from "./utils/renameSclIdentifiers";
import { getResendClient } from "./resend";
import { supabaseAdmin, supabasePublic, getSupabaseConfig } from "./supabaseClient";
import { randomUUID } from "crypto";
import Stripe from "stripe";
import { parseCommentPrefs, DEFAULT_COMMENT_PREFS, commentsEnabled, type CommentPrefs } from "./utils/commentPrefs";
import { buildOutputInstructionsBlock, type PromptContext } from "./utils/outputInstructions";
import { sanitizeSclOutput } from "./utils/sclSanitizer";
import { verifyRepairSemanticLoop } from "./verify/verifyRepairSemanticLoop";
import { generateFunctionalitySummary, generateIncrementalSummary } from "./utils/functionalitySummary";
import { injectWarnAssumeComments } from "./utils/injectWarnAssume";
import { buildTranslationContextBlock, type DbHandlingMode } from "./utils/translationContextBlock";

// Credit system constants
const TRANSLATION_COST_CREDITS = 1000;
const ANONYMOUS_FREE_CREDITS = 10000;
const OVERAGE_FLUSH_THRESHOLD = 50000;

// Plan credit allowances
const PLAN_CREDITS: Record<string, number> = {
  starter: 50000,
  pro: 200000,
};

// Initialize Stripe client
const stripeSecretKey = process.env.STRIPE_SECRET_KEY;
const stripe = stripeSecretKey ? new Stripe(stripeSecretKey, {
  apiVersion: '2025-02-24.acacia', // Pin to version supporting legacy metered billing
}) : null;

// Get directory path for ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Prompt file mapping based on source and target selections (legacy mode)
const PROMPT_FILES: Record<string, string> = {
  "s7-300_s7-1500": "s7_300_to_1500.prompt",
  "s7-300_s7-1200": "s7_300_to_1200.prompt",
  "s7-400_s7-1500": "s7_400_to_1500.prompt",
  "s7-400_s7-1200": "s7_400_to_1200.prompt",
};

// Valid source/target types for wizard mode
type WizardSource = "s7-300" | "s7-400";
type WizardTarget = "s7-1200" | "s7-1500";

// Wizard prompt file naming: stl{source}_scl{target}_{type}.prompt
function getWizardPromptFilename(source: WizardSource, target: WizardTarget, promptType: string): string {
  // Convert s7-300 -> 300, s7-400 -> 400, s7-1200 -> 1200, s7-1500 -> 1500
  const sourceNum = source.replace("s7-", "");
  const targetNum = target.replace("s7-", "");
  return `stl${sourceNum}_scl${targetNum}_${promptType}.prompt`;
}

// Load wizard prompt with source/target selection
function loadWizardPrompt(source: WizardSource, target: WizardTarget, promptType: string): string {
  const filename = getWizardPromptFilename(source, target, promptType);
  const promptPath = resolvePromptPath(filename);
  const content = readFileSync(promptPath, "utf-8");
  console.log(`[PROMPT DEBUG] Loading ${filename} from ${promptPath} (${content.length} chars, first 100: "${content.substring(0, 100).replace(/\n/g, '\\n')}")`);
  return content;
}

// Validate source/target parameters
function validateWizardParams(source: string | undefined, target: string | undefined): { 
  valid: boolean; 
  source?: WizardSource; 
  target?: WizardTarget; 
  error?: string 
} {
  const validSources = ["s7-300", "s7-400"];
  const validTargets = ["s7-1200", "s7-1500"];
  
  // Default to s7-300 -> s7-1500 for backwards compatibility
  const normalizedSource = source || "s7-300";
  const normalizedTarget = target || "s7-1500";
  
  if (!validSources.includes(normalizedSource)) {
    return { valid: false, error: `Invalid source: ${normalizedSource}. Must be one of: ${validSources.join(", ")}` };
  }
  if (!validTargets.includes(normalizedTarget)) {
    return { valid: false, error: `Invalid target: ${normalizedTarget}. Must be one of: ${validTargets.join(", ")}` };
  }
  
  return { 
    valid: true, 
    source: normalizedSource as WizardSource, 
    target: normalizedTarget as WizardTarget 
  };
}

// Try multiple paths for prompt files (works in both dev and production)
function resolvePromptPath(filename: string): string {
  const possiblePaths = [
    join(__dirname, "prompts", filename),               // Development: relative to source
    join(process.cwd(), "dist", "prompts", filename),   // Production: copied to dist/prompts
    join(process.cwd(), "server", "prompts", filename), // Production fallback: source location
    join(process.cwd(), "prompts", filename),           // Alternative production path
  ];
  
  for (const p of possiblePaths) {
    try {
      if (existsSync(p)) {
        return p;
      }
    } catch {
      // Continue to next path
    }
  }
  
  throw new Error(`Prompt file not found: ${filename}. Tried: ${possiblePaths.join(", ")}`);
}

// Load prompt from file
function loadPrompt(stlSource: string, sclTarget: string): string {
  const key = `${stlSource}_${sclTarget}`;
  const filename = PROMPT_FILES[key];
  
  if (!filename) {
    throw new Error(`No prompt file found for conversion: ${stlSource} → ${sclTarget}`);
  }
  
  const promptPath = resolvePromptPath(filename);
  return readFileSync(promptPath, "utf-8");
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  // GET /health - Basic health check
  app.get("/health", (_req, res) => {
    return res.json({ ok: true });
  });

  // GET /api/config/supabase - Public Supabase config for frontend
  app.get("/api/config/supabase", (_req, res) => {
    const url = process.env.SUPABASE_URL;
    const anonKey = process.env.SUPABASE_ANON_KEY;
    
    if (!url || !anonKey) {
      return res.json({ configured: false });
    }
    
    return res.json({
      configured: true,
      url,
      anonKey,
    });
  });

  // GET /health/supabase - Supabase connection health check
  app.get("/health/supabase", async (_req, res) => {
    const config = getSupabaseConfig();
    
    if (!config.configured) {
      return res.status(500).json({
        ok: false,
        error: `Missing environment variables: ${config.missing.join(', ')}`
      });
    }

    if (!supabaseAdmin) {
      return res.status(500).json({
        ok: false,
        error: "Supabase admin client not initialized"
      });
    }

    try {
      const { data, error } = await supabaseAdmin
        .from('pg_catalog.pg_tables')
        .select('tablename')
        .eq('schemaname', 'public');

      if (error) {
        return res.status(500).json({
          ok: false,
          error: error.message
        });
      }

      return res.json({
        ok: true,
        sample_tables: data?.map(row => row.tablename) || []
      });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      return res.status(500).json({
        ok: false,
        error: message
      });
    }
  });

  // Helper: Get balance for an owner from credit_ledger
  async function getBalance(ownerType: 'ANON' | 'USER', ownerId: string): Promise<number> {
    if (!supabaseAdmin) return 0;
    
    const { data, error } = await supabaseAdmin
      .from('credit_ledger')
      .select('amount')
      .eq('owner_type', ownerType)
      .eq('owner_id', ownerId);
    
    if (error) {
      console.error('Error fetching balance:', error);
      return 0;
    }
    
    return data?.reduce((sum, row) => sum + (row.amount || 0), 0) || 0;
  }

  // Helper: Flush overage to Stripe (real implementation)
  async function flushOverageToStripe(userId: string, creditsToReport: number): Promise<void> {
    console.log(`[Overage Flush] User ${userId}: reporting ${creditsToReport} credits to Stripe`);
    
    if (!supabaseAdmin || !stripe) {
      console.error('[Overage Flush] Supabase or Stripe not configured');
      return;
    }

    try {
      // Get the user's overage subscription item ID
      const { data: profile, error: profileError } = await supabaseAdmin
        .from('profiles')
        .select('stripe_overage_subscription_item_id')
        .eq('id', userId)
        .single();

      if (profileError || !profile?.stripe_overage_subscription_item_id) {
        console.error('[Overage Flush] No overage subscription item found for user:', userId);
        return;
      }

      const subscriptionItemId = profile.stripe_overage_subscription_item_id;

      // Report usage to Stripe (1 unit = 1 credit)
      const batchId = `overage:${userId}:${Date.now()}`;
      
      await stripe.subscriptionItems.createUsageRecord(subscriptionItemId, {
        quantity: creditsToReport,
        timestamp: Math.floor(Date.now() / 1000),
        action: 'increment',
      });

      console.log(`[Overage Flush] Reported ${creditsToReport} credits to Stripe for user ${userId}`);

      // Reset the unreported credits counter
      await supabaseAdmin
        .from('profiles')
        .update({ overage_unreported_credits: 0 })
        .eq('id', userId);

    } catch (error) {
      console.error('[Overage Flush] Error reporting to Stripe:', error);
    }
  }

  // Helper: Charge credits for a request (returns { ok, ownerType, ownerId, userId, balance, error? })
  // Subscribers (plan_status='active') are allowed to go into negative balance (overage)
  async function chargeCredits(req: Request, requestId: string): Promise<{
    ok: boolean;
    ownerType?: 'ANON' | 'USER';
    ownerId?: string;
    userId?: string;
    balance?: number;
    previousBalance?: number;
    isActiveSubscriber?: boolean;
    error?: string;
    status?: number;
    requires_signup?: boolean;
    requires_subscription?: boolean;
  }> {
    if (!supabaseAdmin) {
      return { ok: false, error: "Database not configured", status: 500 };
    }

    let ownerType: 'ANON' | 'USER' = 'ANON';
    let ownerId: string | null = null;
    let userId: string | null = null;
    let planStatus: string = 'inactive';

    const authHeader = req.headers.authorization;
    if (authHeader?.startsWith('Bearer ') && supabasePublic) {
      const token = authHeader.slice(7);
      const { data: { user }, error } = await supabasePublic.auth.getUser(token);
      if (!error && user) {
        ownerType = 'USER';
        ownerId = user.id;
        userId = user.id;

        // Fetch user's plan status, creating profile if it doesn't exist
        let { data: profile, error: profileError } = await supabaseAdmin
          .from('profiles')
          .select('plan_status')
          .eq('id', userId)
          .single();
        
        if (profileError || !profile) {
          // Create profile for new user (defaults to inactive/non-subscriber)
          await supabaseAdmin
            .from('profiles')
            .insert({ id: userId, plan: 'free', plan_status: 'inactive', overage_unreported_credits: 0 });
          planStatus = 'inactive';
        } else if (profile.plan_status) {
          planStatus = profile.plan_status;
        }
      }
    }

    if (!ownerId) {
      ownerId = req.cookies?.anon_id;
      if (!ownerId) {
        return { ok: false, error: "No session. Call /api/session/init first.", status: 401, requires_signup: true };
      }
      ownerType = 'ANON';
    }

    // Check for idempotency
    const { data: existingCharge } = await supabaseAdmin
      .from('credit_ledger')
      .select('id')
      .eq('request_id', requestId)
      .eq('owner_type', ownerType)
      .eq('owner_id', ownerId)
      .single();

    if (existingCharge) {
      const balance = await getBalance(ownerType, ownerId);
      return { ok: true, ownerType, ownerId, userId: userId || undefined, balance };
    }

    const currentBalance = await getBalance(ownerType, ownerId);
    
    // Check if user has enough credits OR is an active subscriber (who can go into overage)
    const isActiveSubscriber = ownerType === 'USER' && planStatus === 'active';
    
    if (currentBalance < TRANSLATION_COST_CREDITS && !isActiveSubscriber) {
      // Block non-subscribers when out of credits
      if (ownerType === 'ANON') {
        return { ok: false, error: "Insufficient credits", status: 402, requires_signup: true };
      } else {
        return { ok: false, error: "Insufficient credits", status: 402, requires_subscription: true };
      }
    }

    // Charge the credits (subscribers can go negative)
    const { error: chargeError } = await supabaseAdmin
      .from('credit_ledger')
      .insert({
        owner_type: ownerType,
        owner_id: ownerId,
        amount: -TRANSLATION_COST_CREDITS,
        reason: 'api_usage',
        request_id: requestId
      });

    if (chargeError) {
      console.error('Error charging credits:', chargeError);
      return { ok: false, error: "Failed to process payment", status: 500 };
    }

    const newBalance = await getBalance(ownerType, ownerId);

    // Return without tracking overage - overage should be tracked only after successful operation
    return { ok: true, ownerType, ownerId, userId: userId || undefined, balance: newBalance, previousBalance: currentBalance, isActiveSubscriber };
  }

  // Helper: Refund credits if operation fails
  async function refundCredits(ownerType: 'ANON' | 'USER', ownerId: string, requestId: string): Promise<void> {
    if (!supabaseAdmin) return;
    
    await supabaseAdmin
      .from('credit_ledger')
      .insert({
        owner_type: ownerType,
        owner_id: ownerId,
        amount: TRANSLATION_COST_CREDITS,
        reason: 'refund',
        request_id: `${requestId}:refund`
      });
  }

  // Helper: Track overage for subscribers after successful operation
  // Call this only AFTER the main operation succeeds (not before)
  async function trackOverageIfNeeded(userId: string, previousBalance: number, currentBalance: number): Promise<void> {
    if (!supabaseAdmin) return;

    const oldOverage = Math.max(0, -previousBalance);
    const newOverage = Math.max(0, -currentBalance);
    const addedOverage = newOverage - oldOverage;

    if (addedOverage > 0) {
      const { data: profile } = await supabaseAdmin
        .from('profiles')
        .select('overage_unreported_credits')
        .eq('id', userId)
        .single();

      const currentUnreported = profile?.overage_unreported_credits || 0;
      const newUnreported = currentUnreported + addedOverage;

      await supabaseAdmin
        .from('profiles')
        .update({ overage_unreported_credits: newUnreported })
        .eq('id', userId);

      // Flush to Stripe if threshold reached
      if (newUnreported >= OVERAGE_FLUSH_THRESHOLD) {
        await flushOverageToStripe(userId, newUnreported);
      }
    }
  }

  // POST /api/session/init - Initialize anonymous session
  app.post("/api/session/init", async (req, res) => {
    try {
      if (!supabaseAdmin) {
        return res.status(500).json({ ok: false, error: "Database not configured" });
      }

      let anonId = req.cookies?.anon_id;
      let isNewUser = false;

      if (!anonId) {
        anonId = randomUUID();
        isNewUser = true;

        const { error: insertUserError } = await supabaseAdmin
          .from('anonymous_users')
          .insert({ id: anonId });

        if (insertUserError) {
          console.error('Error creating anonymous user:', insertUserError);
          return res.status(500).json({ ok: false, error: "Failed to create session" });
        }

        const { error: insertCreditsError } = await supabaseAdmin
          .from('credit_ledger')
          .insert({
            owner_type: 'ANON',
            owner_id: anonId,
            amount: ANONYMOUS_FREE_CREDITS,
            reason: 'anon_free_credits'
          });

        if (insertCreditsError) {
          console.error('Error granting free credits:', insertCreditsError);
        }

        const isProduction = process.env.NODE_ENV === 'production';
        res.cookie('anon_id', anonId, {
          httpOnly: true,
          sameSite: 'lax',
          secure: isProduction,
          maxAge: 30 * 24 * 60 * 60 * 1000
        });
      }

      const balance = await getBalance('ANON', anonId);

      return res.json({
        ok: true,
        anon_id: anonId,
        balance,
        requires_signup: balance < TRANSLATION_COST_CREDITS,
        credits_per_translation: TRANSLATION_COST_CREDITS
      });
    } catch (error: unknown) {
      console.error('Session init error:', error);
      return res.status(500).json({ ok: false, error: "Session initialization failed" });
    }
  });

  // Helper: Extract input addresses and names from symbol table for verification
  function extractInputInfo(symbolTable: Record<string, unknown> | string | null): { inputAddresses: string[]; inputNames: string[] } {
    if (!symbolTable) return { inputAddresses: [], inputNames: [] };
    
    let symbols: Record<string, unknown>;
    if (typeof symbolTable === 'string') {
      try {
        symbols = JSON.parse(symbolTable);
      } catch {
        return { inputAddresses: [], inputNames: [] };
      }
    } else {
      symbols = symbolTable;
    }
    
    const inputAddresses: string[] = [];
    const inputNames: string[] = [];
    
    for (const [name, value] of Object.entries(symbols)) {
      const addr = typeof value === 'string' ? value : (value as { address?: string })?.address;
      if (addr && typeof addr === 'string') {
        // Check if this is an input address
        const match = addr.match(/^I\s*(\d+)\.(\d+)$/i);
        if (match) {
          inputAddresses.push(`%I${match[1]}.${match[2]}`);
          inputNames.push(name);
        } else if (addr.startsWith('%I')) {
          inputAddresses.push(addr);
          inputNames.push(name);
        }
      }
    }
    return { inputAddresses, inputNames };
  }

  // Helper: Check if any comments are enabled
  function areCommentsAllowed(prefs: { sectionHeaders?: boolean; logicExplanations?: boolean; warningsAssumptions?: boolean; originalStlLines?: boolean }): boolean {
    return !!(prefs.sectionHeaders || prefs.logicExplanations || prefs.warningsAssumptions || prefs.originalStlLines);
  }

  function buildContextMetaJson(opts: {
    contextMode: "PRIMITIVE" | "SYMBOLS" | "STRUCTURED";
    source: string;
    target: string;
    commentPrefs: CommentPrefs;
    dbHandlingMode?: DbHandlingMode;
  }): string {
    const allowComments = areCommentsAllowed(opts.commentPrefs);
    const allowedPrefixes: string[] = [];
    if (allowComments) {
      if (opts.commentPrefs.sectionHeaders) allowedPrefixes.push("// ---");
      if (opts.commentPrefs.logicExplanations) allowedPrefixes.push("// WHY:");
      if (opts.commentPrefs.warningsAssumptions) {
        allowedPrefixes.push("// WARN:");
        allowedPrefixes.push("// ASSUME:");
      }
      if (opts.commentPrefs.originalStlLines) allowedPrefixes.push("// STL:");
    }
    const enabledCount = [
      opts.commentPrefs.sectionHeaders,
      opts.commentPrefs.logicExplanations,
      opts.commentPrefs.warningsAssumptions,
      opts.commentPrefs.originalStlLines,
    ].filter(Boolean).length;

    return JSON.stringify({
      contextMode: opts.contextMode,
      sourceDialect: opts.source === "s7-300" ? "STL300" : "STL400",
      targetCpu: opts.target === "s7-1200" ? "S7-1200" : "S7-1500",
      dbHandlingMode: opts.dbHandlingMode ?? "unchanged",
      commentPolicy: {
        allowComments,
        allowedPrefixes,
        requireEachEnabledPrefixAtLeastOnce: enabledCount > 1,
      },
      strictSymbolFidelity: true,
    });
  }

  // POST /api/translate - Translation with credit charging
  app.post("/api/translate", async (req, res) => {
    try {
      if (!supabaseAdmin) {
        return res.status(500).json({ ok: false, error: "Database not configured" });
      }

      const { request_id, stlCode, stlSource = "s7-300", sclTarget = "s7-1500" } = req.body;

      if (!request_id || typeof request_id !== 'string') {
        return res.status(400).json({ ok: false, error: "request_id is required for idempotency" });
      }

      if (!stlCode || typeof stlCode !== 'string' || stlCode.trim().length === 0) {
        return res.status(400).json({ ok: false, error: "stlCode is required" });
      }

      let ownerType: 'ANON' | 'USER' = 'ANON';
      let ownerId: string | null = null;
      let userId: string | null = null;

      const authHeader = req.headers.authorization;
      if (authHeader?.startsWith('Bearer ') && supabasePublic) {
        const token = authHeader.slice(7);
        const { data: { user }, error } = await supabasePublic.auth.getUser(token);
        if (!error && user) {
          ownerType = 'USER';
          ownerId = user.id;
          userId = user.id;
        }
      }

      if (!ownerId) {
        ownerId = req.cookies?.anon_id;
        if (!ownerId) {
          return res.status(401).json({ ok: false, error: "No session. Call /api/session/init first.", requires_signup: true });
        }
        ownerType = 'ANON';
      }

      const { data: existingCharge } = await supabaseAdmin
        .from('credit_ledger')
        .select('id')
        .eq('request_id', request_id)
        .eq('owner_type', ownerType)
        .eq('owner_id', ownerId)
        .single();

      if (existingCharge) {
        const balance = await getBalance(ownerType, ownerId);
        return res.json({
          ok: true,
          cost: 0,
          balance,
          owner: ownerType === 'ANON' ? 'anon' : 'user',
          requires_signup: false,
          message: "Already processed (idempotent)"
        });
      }

      const currentBalance = await getBalance(ownerType, ownerId);

      if (ownerType === 'ANON') {
        if (currentBalance < TRANSLATION_COST_CREDITS) {
          return res.status(402).json({ ok: false, requires_signup: true });
        }
      } else if (userId) {
        let { data: profile, error: profileError } = await supabaseAdmin
          .from('profiles')
          .select('plan_status, overage_unreported_credits')
          .eq('id', userId)
          .single();

        if (profileError || !profile) {
          const { error: createProfileError } = await supabaseAdmin
            .from('profiles')
            .insert({ id: userId, plan_status: 'free', overage_unreported_credits: 0 });
          
          if (createProfileError) {
            console.error('Error creating profile:', createProfileError);
          }
          profile = { plan_status: 'free', overage_unreported_credits: 0 };
        }

        if (profile.plan_status !== 'active' && currentBalance < TRANSLATION_COST_CREDITS) {
          return res.status(402).json({ ok: false, requires_subscription: true });
        }
      }

      const { error: chargeError } = await supabaseAdmin
        .from('credit_ledger')
        .insert({
          owner_type: ownerType,
          owner_id: ownerId,
          amount: -TRANSLATION_COST_CREDITS,
          reason: 'translation_usage',
          request_id
        });

      if (chargeError) {
        console.error('Error charging credits:', chargeError);
        return res.status(500).json({ ok: false, error: "Failed to process payment" });
      }

      let translationResult;
      try {
        const apiKey = process.env.OPENAI_API_KEY;
        if (!apiKey) {
          throw new Error("API key not configured");
        }

        const systemPrompt = loadPrompt(stlSource, sclTarget);
        const sourceLabel = stlSource.toUpperCase();
        const targetLabel = sclTarget.toUpperCase();

        const { text: sclText } = await callLLMWithBackoff({
          model: "gpt-5-mini",
          max_completion_tokens: 8192,
          temperature: 0,
          system: systemPrompt,
          messages: [{
            role: "user",
            content: `Convert the following ${sourceLabel} STL code to ${targetLabel} SCL code:\n\n${stlCode}`,
          }],
        });

        if (!sclText) {
          throw new Error("Invalid AI response");
        }

        translationResult = { sclCode: sclText };
      } catch (translationError) {
        console.error('Translation failed:', translationError);

        await supabaseAdmin
          .from('credit_ledger')
          .insert({
            owner_type: ownerType,
            owner_id: ownerId,
            amount: TRANSLATION_COST_CREDITS,
            reason: 'refund',
            request_id: `${request_id}:refund`
          });

        return res.status(500).json({ ok: false, error: "Translation failed, credits refunded" });
      }

      const newBalance = await getBalance(ownerType, ownerId);

      if (userId) {
        await supabaseAdmin
          .from('usage_events')
          .insert({
            user_id: userId,
            credits_used: TRANSLATION_COST_CREDITS,
            request_id,
            meta: { stlSource, sclTarget }
          });

        const oldOverage = Math.max(0, -currentBalance);
        const newOverage = Math.max(0, -newBalance);
        const addedOverage = newOverage - oldOverage;

        if (addedOverage > 0) {
          const { data: profile } = await supabaseAdmin
            .from('profiles')
            .select('overage_unreported_credits')
            .eq('id', userId)
            .single();

          const currentUnreported = profile?.overage_unreported_credits || 0;
          const newUnreported = currentUnreported + addedOverage;

          await supabaseAdmin
            .from('profiles')
            .update({ overage_unreported_credits: newUnreported })
            .eq('id', userId);

          if (newUnreported >= OVERAGE_FLUSH_THRESHOLD) {
            await flushOverageToStripe(userId, newUnreported);
          }
        }
      }

      return res.json({
        ok: true,
        cost: TRANSLATION_COST_CREDITS,
        balance: newBalance,
        owner: ownerType === 'ANON' ? 'anon' : 'user',
        requires_signup: false,
        ...translationResult
      });
    } catch (error: unknown) {
      console.error('Translate error:', error);
      return res.status(500).json({ ok: false, error: "Translation failed" });
    }
  });

  // POST /api/auth/merge-anon - Merge anonymous credits to signed-in user
  app.post("/api/auth/merge-anon", async (req, res) => {
    try {
      if (!supabaseAdmin || !supabasePublic) {
        return res.status(500).json({ ok: false, error: "Database not configured" });
      }

      const authHeader = req.headers.authorization;
      if (!authHeader?.startsWith('Bearer ')) {
        return res.status(401).json({ ok: false, error: "unauthorized" });
      }

      const token = authHeader.slice(7);
      const { data: { user }, error: authError } = await supabasePublic.auth.getUser(token);
      
      if (authError || !user) {
        return res.status(401).json({ ok: false, error: "unauthorized" });
      }

      const userId = user.id;

      const { data: existingProfile } = await supabaseAdmin
        .from('profiles')
        .select('id')
        .eq('id', userId)
        .single();

      if (!existingProfile) {
        await supabaseAdmin
          .from('profiles')
          .insert({ id: userId, plan: 'free', plan_status: 'inactive', overage_unreported_credits: 0 });
      }

      const anonId = req.cookies?.anon_id;
      if (!anonId) {
        return res.json({ ok: true, merged: false, reason: "no_anon_cookie" });
      }

      const { data: anonUser } = await supabaseAdmin
        .from('anonymous_users')
        .select('id, merged_to')
        .eq('id', anonId)
        .single();

      if (!anonUser) {
        return res.json({ ok: true, merged: false, reason: "anon_not_found" });
      }

      if (anonUser.merged_to) {
        return res.json({ ok: true, merged: false, reason: "already_merged", merged_to: anonUser.merged_to });
      }

      const anonBalance = await getBalance('ANON', anonId);

      if (anonBalance <= 0) {
        await supabaseAdmin
          .from('anonymous_users')
          .update({ merged_to: userId })
          .eq('id', anonId);

        res.clearCookie('anon_id');
        return res.json({ ok: true, merged: true, transferred: 0 });
      }

      const mergeRequestId = `merge:${anonId}:${userId}`;

      const { data: existingMerge } = await supabaseAdmin
        .from('credit_ledger')
        .select('id')
        .eq('request_id', mergeRequestId)
        .single();

      if (!existingMerge) {
        await supabaseAdmin
          .from('credit_ledger')
          .insert({
            owner_type: 'USER',
            owner_id: userId,
            amount: anonBalance,
            reason: 'anon_merge_in',
            request_id: mergeRequestId
          });

        await supabaseAdmin
          .from('credit_ledger')
          .insert({
            owner_type: 'ANON',
            owner_id: anonId,
            amount: -anonBalance,
            reason: 'anon_merge_out'
          });
      }

      await supabaseAdmin
        .from('anonymous_users')
        .update({ merged_to: userId })
        .eq('id', anonId);

      res.clearCookie('anon_id');

      return res.json({
        ok: true,
        merged: true,
        anon_id: anonId,
        user_id: userId,
        transferred: anonBalance
      });
    } catch (error: unknown) {
      console.error('Merge anon error:', error);
      const message = error instanceof Error ? error.message : 'Unknown error';
      return res.status(500).json({ ok: false, error: message });
    }
  });

  // GET /api/balance - Get current credit balance
  app.get("/api/balance", async (req, res) => {
    try {
      if (!supabaseAdmin) {
        return res.json({ ok: true, owner: 'none', balance: 0, credits_per_translation: TRANSLATION_COST_CREDITS });
      }

      const authHeader = req.headers.authorization;
      const anonId = req.cookies?.anon_id;
      
      if (authHeader?.startsWith('Bearer ') && supabasePublic) {
        const token = authHeader.slice(7);
        const { data: { user }, error: authError } = await supabasePublic.auth.getUser(token);
        
        if (!authError && user) {
          const userId = user.id;
          
          // Ensure profile exists
          const { data: existingProfile } = await supabaseAdmin
            .from('profiles')
            .select('id, plan, plan_status, overage_unreported_credits')
            .eq('id', userId)
            .maybeSingle();
          
          let profile = existingProfile;
          if (!existingProfile) {
            await supabaseAdmin
              .from('profiles')
              .insert({ id: userId, plan: 'free', plan_status: 'inactive', overage_unreported_credits: 0 });
            profile = { id: userId, plan: 'free', plan_status: 'inactive', overage_unreported_credits: 0 };
          }
          
          // Check and grant signup bonus if not already granted (using upsert with request_id for idempotency)
          const { data: existingBonus } = await supabaseAdmin
            .from('credit_ledger')
            .select('id')
            .eq('owner_type', 'USER')
            .eq('owner_id', userId)
            .eq('reason', 'signup_bonus')
            .maybeSingle();
          
          if (!existingBonus) {
            const SIGNUP_BONUS_AMOUNT = 10000;
            const bonusRequestId = `signup_bonus:${userId}`;
            
            // Use upsert with request_id to prevent duplicate grants from concurrent requests
            const { error: insertError } = await supabaseAdmin
              .from('credit_ledger')
              .upsert({
                owner_type: 'USER',
                owner_id: userId,
                amount: SIGNUP_BONUS_AMOUNT,
                reason: 'signup_bonus',
                request_id: bonusRequestId
              }, { onConflict: 'request_id', ignoreDuplicates: true });
            
            if (!insertError) {
              console.log(`Granted signup bonus of ${SIGNUP_BONUS_AMOUNT} credits to user ${userId}`);
            }
          }
          
          const balance = await getBalance('USER', userId);
          
          return res.json({
            ok: true,
            owner: 'user',
            balance,
            credits_per_translation: TRANSLATION_COST_CREDITS,
            plan: profile?.plan || 'free',
            plan_status: profile?.plan_status || 'inactive'
          });
        }
      }

      if (anonId) {
        const balance = await getBalance('ANON', anonId);
        return res.json({
          ok: true,
          owner: 'anon',
          balance,
          credits_per_translation: TRANSLATION_COST_CREDITS
        });
      }

      return res.json({
        ok: true,
        owner: 'none',
        balance: 0,
        credits_per_translation: TRANSLATION_COST_CREDITS
      });
    } catch (error: unknown) {
      console.error('Balance error:', error);
      return res.json({ ok: true, owner: 'none', balance: 0, credits_per_translation: TRANSLATION_COST_CREDITS });
    }
  });

  // POST /api/auth/signup-bonus - Grant one-time signup bonus
  app.post("/api/auth/signup-bonus", async (req, res) => {
    try {
      if (!supabaseAdmin || !supabasePublic) {
        return res.status(500).json({ ok: false, error: "Database not configured" });
      }

      const authHeader = req.headers.authorization;
      if (!authHeader?.startsWith('Bearer ')) {
        return res.status(401).json({ ok: false, error: "unauthorized" });
      }

      const token = authHeader.slice(7);
      const { data: { user }, error: authError } = await supabasePublic.auth.getUser(token);
      
      if (authError || !user) {
        return res.status(401).json({ ok: false, error: "unauthorized" });
      }

      const userId = user.id;

      const { data: existingProfile } = await supabaseAdmin
        .from('profiles')
        .select('id')
        .eq('id', userId)
        .single();

      if (!existingProfile) {
        await supabaseAdmin
          .from('profiles')
          .insert({ id: userId, plan: 'free', plan_status: 'inactive', overage_unreported_credits: 0 });
      }

      const bonusRequestId = `signup_bonus:${userId}`;
      
      const { data: existingBonus } = await supabaseAdmin
        .from('credit_ledger')
        .select('id')
        .eq('owner_type', 'USER')
        .eq('owner_id', userId)
        .eq('reason', 'signup_bonus')
        .single();

      if (existingBonus) {
        return res.json({ ok: true, granted: false, reason: "already_granted" });
      }

      const SIGNUP_BONUS_AMOUNT = 10000;

      await supabaseAdmin
        .from('credit_ledger')
        .insert({
          owner_type: 'USER',
          owner_id: userId,
          amount: SIGNUP_BONUS_AMOUNT,
          reason: 'signup_bonus',
          request_id: bonusRequestId
        });

      return res.json({
        ok: true,
        granted: true,
        amount: SIGNUP_BONUS_AMOUNT
      });
    } catch (error: unknown) {
      console.error('Signup bonus error:', error);
      const message = error instanceof Error ? error.message : 'Unknown error';
      return res.status(500).json({ ok: false, error: message });
    }
  });

  // POST /api/stripe/checkout - Create Stripe Checkout Session
  app.post("/api/stripe/checkout", async (req, res) => {
    try {
      if (!supabaseAdmin || !supabasePublic) {
        return res.status(500).json({ ok: false, error: "Database not configured" });
      }

      if (!stripe) {
        return res.status(500).json({ ok: false, error: "Stripe not configured" });
      }

      const authHeader = req.headers.authorization;
      if (!authHeader?.startsWith('Bearer ')) {
        return res.status(401).json({ ok: false, error: "unauthorized" });
      }

      const token = authHeader.slice(7);
      const { data: { user }, error: authError } = await supabasePublic.auth.getUser(token);
      
      if (authError || !user) {
        return res.status(401).json({ ok: false, error: "unauthorized" });
      }

      const userId = user.id;
      const { plan } = req.body as { plan?: string };

      if (!plan || !['starter', 'pro'].includes(plan)) {
        return res.status(400).json({ ok: false, error: "Invalid plan. Must be 'starter' or 'pro'" });
      }

      // Ensure profile exists
      const { data: existingProfile } = await supabaseAdmin
        .from('profiles')
        .select('id, stripe_customer_id')
        .eq('id', userId)
        .single();

      let stripeCustomerId = existingProfile?.stripe_customer_id;

      // Create or get Stripe customer
      if (!stripeCustomerId) {
        const customer = await stripe.customers.create({
          email: user.email,
          metadata: { user_id: userId },
        });
        stripeCustomerId = customer.id;

        if (existingProfile) {
          await supabaseAdmin
            .from('profiles')
            .update({ stripe_customer_id: stripeCustomerId })
            .eq('id', userId);
        } else {
          await supabaseAdmin
            .from('profiles')
            .insert({
              id: userId,
              stripe_customer_id: stripeCustomerId,
              plan: 'free',
              plan_status: 'inactive',
              overage_unreported_credits: 0,
            });
        }
      }

      // Get the appropriate price ID
      const priceId = plan === 'starter' 
        ? process.env.STRIPE_PRICE_STARTER 
        : process.env.STRIPE_PRICE_PRO;
      const overagePriceId = process.env.STRIPE_PRICE_OVERAGE;

      if (!priceId || !overagePriceId) {
        return res.status(500).json({ ok: false, error: "Stripe prices not configured" });
      }

      // Determine success/cancel URLs from request headers with resilient fallbacks
      const referer = req.get("referer");
      const refererOrigin = referer ? new URL(referer).origin : null;
      const origin = req.get("origin") 
        || refererOrigin
        || (process.env.REPLIT_DEV_DOMAIN ? `https://${process.env.REPLIT_DEV_DOMAIN}` : null)
        || 'https://plcflow.com';

      // Create Checkout Session with subscription + metered overage
      const session = await stripe.checkout.sessions.create({
        mode: 'subscription',
        customer: stripeCustomerId,
        client_reference_id: userId,
        metadata: { user_id: userId, plan },
        line_items: [
          { price: priceId, quantity: 1 },
          { price: overagePriceId }, // Metered usage - no quantity needed
        ],
        success_url: `${origin}/subscribe?success=1`,
        cancel_url: `${origin}/subscribe?canceled=1`,
      });

      return res.json({ ok: true, url: session.url });
    } catch (error: unknown) {
      const err = error as { message?: string; type?: string; raw?: { message?: string } };
      console.error('stripe checkout error', err.type, err.message, err.raw?.message);
      return res.status(500).json({ 
        ok: false, 
        error: "stripe_error", 
        message: err.message || 'Unknown Stripe error',
        raw: err.raw?.message
      });
    }
  });

  // GET /api/stripe/debug - Debug Stripe configuration
  app.get("/api/stripe/debug", (_req, res) => {
    return res.json({
      ok: true,
      key_mode: process.env.STRIPE_SECRET_KEY?.startsWith("sk_test_") ? "test" : "live",
      hasStarter: !!process.env.STRIPE_PRICE_STARTER,
      hasPro: !!process.env.STRIPE_PRICE_PRO,
      hasOverage: !!process.env.STRIPE_PRICE_OVERAGE
    });
  });

  // GET /api/prices - Fetch live pricing from Stripe
  app.get("/api/prices", async (_req, res) => {
    try {
      if (!stripe) {
        return res.status(500).json({ ok: false, error: "Stripe not configured" });
      }

      const starterPriceId = process.env.STRIPE_PRICE_STARTER;
      const proPriceId = process.env.STRIPE_PRICE_PRO;
      const overagePriceId = process.env.STRIPE_PRICE_OVERAGE;

      if (!starterPriceId || !proPriceId || !overagePriceId) {
        return res.status(500).json({ ok: false, error: "Price IDs not configured" });
      }

      const [starterPrice, proPrice, overagePrice] = await Promise.all([
        stripe.prices.retrieve(starterPriceId),
        stripe.prices.retrieve(proPriceId),
        stripe.prices.retrieve(overagePriceId, { expand: ['tiers'] }),
      ]);

      let overageUnitAmount = overagePrice.unit_amount;
      if (overageUnitAmount === null && overagePrice.tiers && overagePrice.tiers.length > 0) {
        overageUnitAmount = overagePrice.tiers[0].unit_amount;
      }
      const overageDecimal = overagePrice.unit_amount_decimal
        ? overagePrice.unit_amount_decimal
        : overageUnitAmount !== null ? String(overageUnitAmount) : null;

      return res.json({
        ok: true,
        starter: {
          unit_amount: starterPrice.unit_amount,
          currency: starterPrice.currency,
          interval: starterPrice.recurring?.interval || 'month',
        },
        pro: {
          unit_amount: proPrice.unit_amount,
          currency: proPrice.currency,
          interval: proPrice.recurring?.interval || 'month',
        },
        overage: {
          unit_amount: overageUnitAmount,
          unit_amount_decimal: overageDecimal,
          currency: overagePrice.currency,
        },
      });
    } catch (error) {
      console.error("[API /api/prices] Error fetching prices:", error);
      return res.status(500).json({ ok: false, error: "Failed to fetch prices" });
    }
  });

  // POST /api/stripe/portal - Create Stripe Billing Portal session
  app.post("/api/stripe/portal", async (req, res) => {
    try {
      if (!supabaseAdmin || !supabasePublic) {
        return res.status(500).json({ ok: false, error: "Database not configured" });
      }

      if (!stripe) {
        return res.status(500).json({ ok: false, error: "Stripe not configured" });
      }

      const authHeader = req.headers.authorization;
      if (!authHeader?.startsWith('Bearer ')) {
        return res.status(401).json({ ok: false, error: "unauthorized" });
      }

      const token = authHeader.slice(7);
      const { data: { user }, error: authError } = await supabasePublic.auth.getUser(token);
      
      if (authError || !user) {
        return res.status(401).json({ ok: false, error: "unauthorized" });
      }

      const userId = user.id;

      // Get stripe customer ID from profile
      const { data: profile, error: profileError } = await supabaseAdmin
        .from('profiles')
        .select('stripe_customer_id')
        .eq('id', userId)
        .single();

      if (profileError || !profile?.stripe_customer_id) {
        return res.status(400).json({ 
          ok: false, 
          error: "No subscription found. Please subscribe first." 
        });
      }

      // Determine return URL from request headers with resilient fallbacks
      const referer = req.get("referer");
      const refererOrigin = referer ? new URL(referer).origin : null;
      const origin = req.get("origin") 
        || refererOrigin
        || (process.env.REPLIT_DEV_DOMAIN ? `https://${process.env.REPLIT_DEV_DOMAIN}` : null)
        || 'https://plcflow.com';

      // Create billing portal session
      const session = await stripe.billingPortal.sessions.create({
        customer: profile.stripe_customer_id,
        return_url: `${origin}/subscribe`,
      });

      return res.json({ ok: true, url: session.url });
    } catch (error: unknown) {
      console.error('Stripe portal error:', error);
      const stripeError = error as { message?: string; type?: string; code?: string };
      console.error('Stripe portal error details:', { 
        message: stripeError.message, 
        type: stripeError.type,
        code: stripeError.code 
      });
      
      // Check if billing portal is not configured
      if (stripeError.code === 'portal_customers_require_payment_method' || 
          stripeError.message?.includes('billing portal')) {
        return res.status(400).json({
          ok: false,
          error: "billing_portal_not_configured",
          message: "The billing portal is not configured in Stripe. Please enable it in your Stripe Dashboard under Settings > Billing > Customer portal."
        });
      }
      
      return res.status(500).json({ 
        ok: false, 
        error: "stripe_error", 
        message: stripeError.message || 'Unknown Stripe error'
      });
    }
  });

  // POST /api/convert - Convert STL to SCL using OpenAI
  app.post("/api/convert", async (req, res) => {
    try {
      const { stlCode, stlSource = "s7-300", sclTarget = "s7-1500" } = req.body;

      if (!stlCode || typeof stlCode !== "string") {
        return res.status(400).json({
          error: "Invalid request",
          message: "STL code is required and must be a string",
        });
      }

      if (stlCode.trim().length === 0) {
        return res.status(400).json({
          error: "Invalid request",
          message: "STL code cannot be empty",
        });
      }

      // Validate source and target types
      const validSources = ["s7-300", "s7-400"];
      const validTargets = ["s7-1200", "s7-1500"];
      
      if (!validSources.includes(stlSource)) {
        return res.status(400).json({
          error: "Invalid request",
          message: `Invalid STL source type. Must be one of: ${validSources.join(", ")}`,
        });
      }
      
      if (!validTargets.includes(sclTarget)) {
        return res.status(400).json({
          error: "Invalid request",
          message: `Invalid SCL target type. Must be one of: ${validTargets.join(", ")}`,
        });
      }

      const apiKey = process.env.OPENAI_API_KEY;
      if (!apiKey) {
        return res.status(500).json({
          error: "Configuration error",
          message: "API key not configured. Please contact the administrator.",
        });
      }

      // Load the appropriate prompt file based on selection
      let systemPrompt: string;
      try {
        systemPrompt = loadPrompt(stlSource, sclTarget);
      } catch (error) {
        console.error("Failed to load prompt file:", error);
        return res.status(500).json({
          error: "Configuration error",
          message: "Failed to load conversion prompt.",
        });
      }

      // Format source/target for user message
      const sourceLabel = stlSource.toUpperCase().replace("-", "-");
      const targetLabel = sclTarget.toUpperCase().replace("-", "-");

      const { text: textContent } = await callLLMWithBackoff({
        model: "gpt-5-mini",
        max_completion_tokens: 8192,
        temperature: 0,
        system: systemPrompt,
        messages: [
          {
            role: "user",
            content: `Convert the following ${sourceLabel} STL code to ${targetLabel} SCL code:\n\n${stlCode}`,
          },
        ],
      });

      if (!textContent) {
        return res.status(500).json({
          error: "Conversion error",
          message: "Failed to get a valid response from the AI model.",
        });
      }

      return res.json({
        sclCode: textContent,
      });
    } catch (error: unknown) {
      console.error("Conversion error:", error);

      if (error && typeof error === "object" && "retryable" in error) {
        return res.status(503).json({
          error: "API overloaded",
          message: (error as any).message || "The AI service is temporarily overloaded. Please try again.",
          request_id: (error as any).request_id,
        });
      }

      return res.status(500).json({
        error: "Server error",
        message: "An unexpected error occurred during conversion.",
      });
    }
  });

  // POST /api/scl-rename - Rename identifiers in SCL code
  app.post("/api/scl-rename", async (req, res) => {
    try {
      const parseResult = sclRenameRequestSchema.safeParse(req.body);
      if (!parseResult.success) {
        return res.status(400).json({
          error: "Invalid request",
          message: parseResult.error.errors[0]?.message || "Invalid request body",
        });
      }

      const { scl, renameMap } = parseResult.data;

      const result = renameSclIdentifiers(scl, renameMap);

      if (!result.ok) {
        return res.status(400).json({
          error: "Rename error",
          errors: result.errors,
          warnings: result.warnings,
        });
      }

      return res.json({
        scl: result.scl,
        warnings: result.warnings,
      });
    } catch (error: unknown) {
      console.error("SCL rename error:", error);
      return res.status(500).json({
        error: "Server error",
        message: "An unexpected error occurred during renaming.",
      });
    }
  });

  // POST /api/contact - Contact form submission
  app.post("/api/contact", async (req, res) => {
    try {
      const parseResult = contactRequestSchema.safeParse(req.body);
      if (!parseResult.success) {
        return res.status(400).json({
          error: "Invalid request",
          message: parseResult.error.errors[0]?.message || "Invalid request body",
        });
      }

      const { name, email, subject, message } = parseResult.data;

      // Get Resend client
      let resendClient;
      try {
        resendClient = await getResendClient();
      } catch (error) {
        console.error("Failed to get Resend client:", error);
        return res.status(500).json({
          error: "Email configuration error",
          message: "Email service is not properly configured. Please try again later.",
        });
      }

      const { client, fromEmail } = resendClient;

      // Send email to contact address
      try {
        const result = await client.emails.send({
          from: fromEmail || 'onboarding@resend.dev',
          to: 'asgermolgaard@gmail.com',
          subject: `[plcflow Contact] ${subject}`,
          html: `
            <h2>New Contact Form Submission</h2>
            <p><strong>Name:</strong> ${name}</p>
            <p><strong>Email:</strong> ${email}</p>
            <p><strong>Subject:</strong> ${subject}</p>
            <hr />
            <p><strong>Message:</strong></p>
            <p>${message.replace(/\n/g, '<br />')}</p>
          `,
          replyTo: email,
        });

        // Verify that the email was sent successfully by checking for the message ID
        if (!result.data?.id) {
          console.error("Resend returned no message ID:", result);
          return res.status(500).json({
            error: "Email error",
            message: "Failed to send your message. Please try again.",
          });
        }

        return res.json({
          success: true,
          message: "Your message has been sent successfully!",
        });
      } catch (emailError) {
        console.error("Resend email send error:", emailError);
        return res.status(500).json({
          error: "Email error",
          message: "Failed to send your message. Please try again.",
        });
      }
    } catch (error: unknown) {
      console.error("Contact form error:", error);
      return res.status(500).json({
        error: "Server error",
        message: "An unexpected error occurred. Please try again.",
      });
    }
  });

  // ==========================================
  // STL WIZARD ENDPOINTS (3-tier workflow)
  // ==========================================

  // POST /api/stl/analyze - Step 1: Analyze STL code to extract data structure
  app.post("/api/stl/analyze", async (req, res) => {
    try {
      const { stlCode, source, target } = req.body;

      if (!stlCode || typeof stlCode !== "string" || stlCode.trim().length === 0) {
        return res.status(400).json({ error: "STL code is required" });
      }

      // Validate and normalize source/target
      const params = validateWizardParams(source, target);
      if (!params.valid) {
        return res.status(400).json({ error: params.error });
      }

      let systemPrompt: string;
      try {
        systemPrompt = loadWizardPrompt(params.source!, params.target!, "data_structure");
      } catch (error) {
        console.error("Failed to load data structure prompt:", error);
        return res.status(500).json({ error: "Failed to load analysis prompt" });
      }

      const { text: textContent } = await callLLMWithBackoff({
        model: "gpt-5-mini",
        max_completion_tokens: 4096,
        temperature: 0,
        system: systemPrompt.replace("{INSERT_RAW_STL_CODE_HERE}", stlCode),
        messages: [{ role: "user", content: stlCode }],
      });

      if (!textContent) {
        return res.status(500).json({ error: "Failed to analyze code" });
      }

      let parsedResult;
      try {
        let jsonText = textContent.trim();
        if (jsonText.startsWith("```json")) jsonText = jsonText.slice(7);
        else if (jsonText.startsWith("```")) jsonText = jsonText.slice(3);
        if (jsonText.endsWith("```")) jsonText = jsonText.slice(0, -3);
        parsedResult = JSON.parse(jsonText.trim());
      } catch (parseError) {
        console.error("Failed to parse analysis JSON:", textContent);
        return res.status(500).json({ error: "Failed to parse analysis result" });
      }

      return res.json({
        ok: true,
        dataStructure: parsedResult,
      });
    } catch (error: unknown) {
      console.error("STL analysis error:", error);
      return res.status(500).json({ error: "Analysis failed" });
    }
  });

  // POST /api/stl/translate-raw - Path 1: Quick & dirty translation (no symbols)
  app.post("/api/stl/translate-raw", async (req, res) => {
    const requestId = req.body.request_id || `stl-raw-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    let chargeResult: Awaited<ReturnType<typeof chargeCredits>> | null = null;

    try {
      const { stlCode, source, target, commentPrefs: rawCommentPrefs } = req.body;

      if (!stlCode || typeof stlCode !== "string" || stlCode.trim().length === 0) {
        return res.status(400).json({ error: "STL code is required" });
      }

      // Validate and normalize source/target
      const params = validateWizardParams(source, target);
      if (!params.valid) {
        return res.status(400).json({ error: params.error });
      }

      // Parse comment preferences (Path 1 = primitive mode)
      const commentPrefs = parseCommentPrefs(rawCommentPrefs);
      const ctx: PromptContext = { isPrimitive: true, hasDataStructure: false };

      chargeResult = await chargeCredits(req, requestId);
      if (!chargeResult.ok) {
        return res.status(chargeResult.status || 500).json({
          error: chargeResult.error,
          requires_signup: chargeResult.requires_signup,
          requires_subscription: chargeResult.requires_subscription,
        });
      }

      let systemPrompt: string;
      try {
        systemPrompt = loadWizardPrompt(params.source!, params.target!, "prompt_1");
      } catch (error) {
        console.error("Failed to load prompt_1:", error);
        throw new Error("Failed to load translation prompt");
      }

      // Build and inject output instructions block
      const outputInstructions = buildOutputInstructionsBlock(commentPrefs, ctx);
      systemPrompt = systemPrompt
        .replace("{INSERT_RAW_STL_CODE_HERE}", stlCode)
        .replace("{OUTPUT_INSTRUCTIONS_BLOCK}", outputInstructions);

      const { text: textContent } = await callLLMWithBackoff({
        model: "gpt-5.2",
        max_completion_tokens: 8192,
        temperature: 0,
        system: systemPrompt,
        messages: [{ role: "user", content: stlCode }],
      });

      if (!textContent) {
        throw new Error("Failed to translate code");
      }

      // Sanitize output based on comment preferences
      const sanitizedScl = sanitizeSclOutput(textContent, commentPrefs, ctx);

      // Run semantic verify+repair loop (deterministic + LLM stages)
      const allowComments = areCommentsAllowed(commentPrefs);
      const commentPolicy = { mode: allowComments ? "comments_allowed" : "no_comments" };
      const contextMetaJson = buildContextMetaJson({ contextMode: "PRIMITIVE", source: params.source!, target: params.target!, commentPrefs });
      const sourceDialect = params.source === "s7-300" ? "STL300" : "STL400" as const;
      const targetCpuLabel = params.target === "s7-1200" ? "S7-1200" : "S7-1500" as const;
      const translationContextBlock = buildTranslationContextBlock(sourceDialect, targetCpuLabel, "unchanged");
      
      const verifyResult = await verifyRepairSemanticLoop({
        originalStl: stlCode,
        dataStructureJson: "{}",
        dbSourcesJson: "[]",
        initialScl: sanitizedScl,
        commentPolicyJson: JSON.stringify(commentPolicy),
        allowComments,
        inputNames: [],
        inputAddresses: [],
        maxAttempts: 3,
        contextMetaJson,
        translationContextBlock,
        outputInstructionsBlock: outputInstructions,
        userSymbolJson: "[]",
        userDbStructures: "",
        commentPrefsForSanitizer: commentPrefs,
        promptContextForSanitizer: ctx,
      });

      if (!verifyResult.ok) {
        // Refund credits on verification failure
        if (chargeResult?.ok && chargeResult.ownerType && chargeResult.ownerId) {
          await refundCredits(chargeResult.ownerType, chargeResult.ownerId, requestId);
        }
        return res.status(422).json({
          ok: false,
          error: "SCL verification failed after 3 repair attempts",
          scl_current: verifyResult.scl_current,
          deterministic_report: verifyResult.deterministic_report,
          attempt: verifyResult.attempt,
          max_attempts: verifyResult.max_attempts,
          llmVerifier: verifyResult.llmVerifier,
        });
      }

      if (chargeResult.userId && chargeResult.isActiveSubscriber && chargeResult.previousBalance !== undefined) {
        await trackOverageIfNeeded(chargeResult.userId, chargeResult.previousBalance, chargeResult.balance || 0);
      }

      const targetCpu = params.target === "s7-1200" ? "S7-1200" : "S7-1500";
      const functionalitySummary = await generateFunctionalitySummary({
        targetCpu,
        sclCode: verifyResult.scl_final,
        originalStl: stlCode,
      }).catch(() => null);

      const sclCodeWithWarnAssume = injectWarnAssumeComments(
        verifyResult.scl_final,
        [],
        functionalitySummary as any,
      );

      return res.json({
        ok: true,
        sclCode: verifyResult.scl_final,
        sclCodeWithWarnAssume,
        balance: chargeResult.balance,
        cost: TRANSLATION_COST_CREDITS,
        attempts_used: verifyResult.attempts_used,
        deterministic_report: verifyResult.deterministic_report_final,
        functionalitySummary,
        llmVerifier: verifyResult.llmVerifier,
      });
    } catch (error: unknown) {
      console.error("STL raw translation error:", error);
      // Refund credits on any failure after charging
      if (chargeResult?.ok && chargeResult.ownerType && chargeResult.ownerId) {
        await refundCredits(chargeResult.ownerType, chargeResult.ownerId, requestId);
      }
      const message = error instanceof Error ? error.message : "Translation failed";
      return res.status(500).json({ error: message });
    }
  });

  // POST /api/stl/translate-mixed - Path 2: Translation with symbol names (no DB variables)
  app.post("/api/stl/translate-mixed", async (req, res) => {
    const requestId = req.body.request_id || `stl-mixed-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    let chargeResult: Awaited<ReturnType<typeof chargeCredits>> | null = null;

    try {
      const { stlCode, symbolTable, symbolTypes: rawSymbolTypes, source, target, commentPrefs: rawCommentPrefs, issues: rawIssues } = req.body;

      if (!stlCode || typeof stlCode !== "string" || stlCode.trim().length === 0) {
        return res.status(400).json({ error: "STL code is required" });
      }

      if (!symbolTable) {
        return res.status(400).json({ error: "Symbol table is required" });
      }

      // Validate and normalize source/target
      const params = validateWizardParams(source, target);
      if (!params.valid) {
        return res.status(400).json({ error: params.error });
      }

      // Parse comment preferences (Path 2 = has data structure)
      const commentPrefs = parseCommentPrefs(rawCommentPrefs);
      const ctx: PromptContext = { isPrimitive: false, hasDataStructure: true };
      
      // Parse issues array from data structure analysis
      const issues = Array.isArray(rawIssues) ? rawIssues : [];
      
      // Parse symbol types map (address/name → type, user-chosen types)
      const symbolTypes: Record<string, string> = (rawSymbolTypes && typeof rawSymbolTypes === "object") ? rawSymbolTypes : {};

      chargeResult = await chargeCredits(req, requestId);
      if (!chargeResult.ok) {
        return res.status(chargeResult.status || 500).json({
          error: chargeResult.error,
          requires_signup: chargeResult.requires_signup,
          requires_subscription: chargeResult.requires_subscription,
        });
      }

      let systemPrompt: string;
      try {
        systemPrompt = loadWizardPrompt(params.source!, params.target!, "prompt_2");
      } catch (error) {
        console.error("Failed to load prompt_2:", error);
        throw new Error("Failed to load translation prompt");
      }

      // Build and inject output instructions block
      const outputInstructions = buildOutputInstructionsBlock(commentPrefs, ctx);
      const symbolTableStr = typeof symbolTable === 'string' ? symbolTable : JSON.stringify(symbolTable, null, 2);
      
      // Build issues JSON for WARN/ASSUME placement (only if ! toggle is enabled)
      const issuesJson = commentPrefs.warningsAssumptions && issues.length > 0
        ? JSON.stringify(issues, null, 2)
        : "[]";
      
      systemPrompt = systemPrompt
        .replace("{INSERT_USER_FILLED_JSON_OR_CSV_HERE}", symbolTableStr)
        .replace("{INSERT_RAW_STL_CODE_HERE}", stlCode)
        .replace("{OUTPUT_INSTRUCTIONS_BLOCK}", outputInstructions)
        .replace("{ISSUES_JSON}", issuesJson);

      const { text: textContent } = await callLLMWithBackoff({
        model: "gpt-5.2",
        max_completion_tokens: 8192,
        temperature: 0,
        system: systemPrompt,
        messages: [{ role: "user", content: stlCode }],
      });

      if (!textContent) {
        throw new Error("Failed to translate code");
      }

      // Sanitize output based on comment preferences
      const sanitizedScl = sanitizeSclOutput(textContent, commentPrefs, ctx);

      // Run semantic verify+repair loop (deterministic + LLM stages)
      const allowComments = areCommentsAllowed(commentPrefs);
      const commentPolicy = { mode: allowComments ? "comments_allowed" : "no_comments" };
      const { inputAddresses, inputNames } = extractInputInfo(symbolTable);
      const contextMetaJson = buildContextMetaJson({ contextMode: "SYMBOLS", source: params.source!, target: params.target!, commentPrefs });
      const sourceDialect2 = params.source === "s7-300" ? "STL300" : "STL400" as const;
      const targetCpuLabel2 = params.target === "s7-1200" ? "S7-1200" : "S7-1500" as const;
      const translationContextBlock = buildTranslationContextBlock(sourceDialect2, targetCpuLabel2, "unchanged");
      
      const verifyResult = await verifyRepairSemanticLoop({
        originalStl: stlCode,
        dataStructureJson: symbolTableStr,
        dbSourcesJson: "[]",
        initialScl: sanitizedScl,
        commentPolicyJson: JSON.stringify(commentPolicy),
        allowComments,
        inputNames,
        inputAddresses,
        maxAttempts: 3,
        symbolTypes,
        contextMetaJson,
        translationContextBlock,
        outputInstructionsBlock: outputInstructions,
        userSymbolJson: symbolTableStr,
        userDbStructures: "",
        commentPrefsForSanitizer: commentPrefs,
        promptContextForSanitizer: ctx,
      });

      if (!verifyResult.ok) {
        if (chargeResult?.ok && chargeResult.ownerType && chargeResult.ownerId) {
          await refundCredits(chargeResult.ownerType, chargeResult.ownerId, requestId);
        }
        return res.status(422).json({
          ok: false,
          error: "SCL verification failed after 3 repair attempts",
          scl_current: verifyResult.scl_current,
          deterministic_report: verifyResult.deterministic_report,
          attempt: verifyResult.attempt,
          max_attempts: verifyResult.max_attempts,
          llmVerifier: verifyResult.llmVerifier,
        });
      }

      if (chargeResult.userId && chargeResult.isActiveSubscriber && chargeResult.previousBalance !== undefined) {
        await trackOverageIfNeeded(chargeResult.userId, chargeResult.previousBalance, chargeResult.balance || 0);
      }

      const targetCpu = params.target === "s7-1200" ? "S7-1200" : "S7-1500";
      const functionalitySummary = await generateFunctionalitySummary({
        targetCpu,
        sclCode: verifyResult.scl_final,
        symbolTableJson: symbolTableStr,
        originalStl: stlCode,
        issuesJson: issuesJson !== "[]" ? issuesJson : undefined,
      }).catch(() => null);

      const sclCodeWithWarnAssume = injectWarnAssumeComments(
        verifyResult.scl_final,
        issues,
        functionalitySummary as any,
      );

      return res.json({
        ok: true,
        sclCode: verifyResult.scl_final,
        sclCodeWithWarnAssume,
        balance: chargeResult.balance,
        cost: TRANSLATION_COST_CREDITS,
        attempts_used: verifyResult.attempts_used,
        deterministic_report: verifyResult.deterministic_report_final,
        functionalitySummary,
        llmVerifier: verifyResult.llmVerifier,
      });
    } catch (error: unknown) {
      console.error("STL mixed translation error:", error);
      if (chargeResult?.ok && chargeResult.ownerType && chargeResult.ownerId) {
        await refundCredits(chargeResult.ownerType, chargeResult.ownerId, requestId);
      }
      const message = error instanceof Error ? error.message : "Translation failed";
      return res.status(500).json({ error: message });
    }
  });

  // POST /api/stl/translate-full - Path 3: Full translation with symbols AND DB variables
  app.post("/api/stl/translate-full", async (req, res) => {
    const requestId = req.body.request_id || `stl-full-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    let chargeResult: Awaited<ReturnType<typeof chargeCredits>> | null = null;

    try {
      const { stlCode, symbolTable, symbolTypes: rawSymbolTypes2, dbSources, source, target, commentPrefs: rawCommentPrefs, issues: rawIssues, optimizedAccess, dbHandling: rawDbHandling } = req.body;

      if (!stlCode || typeof stlCode !== "string" || stlCode.trim().length === 0) {
        return res.status(400).json({ error: "STL code is required" });
      }

      if (!symbolTable) {
        return res.status(400).json({ error: "Symbol table is required" });
      }

      if (!dbSources || !Array.isArray(dbSources) || dbSources.length === 0) {
        return res.status(400).json({ error: "DB sources are required" });
      }

      // Validate and normalize source/target
      const params = validateWizardParams(source, target);
      if (!params.valid) {
        return res.status(400).json({ error: params.error });
      }

      // Parse comment preferences (Path 3 = has data structure)
      const commentPrefs = parseCommentPrefs(rawCommentPrefs);
      const ctx: PromptContext = { isPrimitive: false, hasDataStructure: true };
      
      // Parse issues array from data structure analysis
      const issues = Array.isArray(rawIssues) ? rawIssues : [];
      
      const symbolTypes: Record<string, string> = (rawSymbolTypes2 && typeof rawSymbolTypes2 === "object") ? rawSymbolTypes2 : {};

      chargeResult = await chargeCredits(req, requestId);
      if (!chargeResult.ok) {
        return res.status(chargeResult.status || 500).json({
          error: chargeResult.error,
          requires_signup: chargeResult.requires_signup,
          requires_subscription: chargeResult.requires_subscription,
        });
      }

      let prompt3: string;
      let dbTranslatorPrompt: string;
      try {
        prompt3 = loadWizardPrompt(params.source!, params.target!, "prompt_3");
        dbTranslatorPrompt = loadWizardPrompt(params.source!, params.target!, "db_translator");
      } catch (error) {
        console.error("Failed to load prompts:", error);
        throw new Error("Failed to load translation prompts");
      }

      // Format DB structures for prompt 3
      const dbStructuresStr = dbSources.map((db: { dbName: string; dbSource: string }) => 
        `DB Name: ${db.dbName}\nSource:\n${db.dbSource}`
      ).join("\n\n---\n\n");

      const symbolTableStr = typeof symbolTable === 'string' ? symbolTable : JSON.stringify(symbolTable, null, 2);

      // Build and inject output instructions block
      const outputInstructions = buildOutputInstructionsBlock(commentPrefs, ctx);
      
      // Build issues JSON for WARN/ASSUME placement (only if ! toggle is enabled)
      const issuesJson = commentPrefs.warningsAssumptions && issues.length > 0
        ? JSON.stringify(issues, null, 2)
        : "[]";
      
      // Run Prompt 3 for main SCL translation
      let systemPrompt3 = prompt3
        .replace("{INSERT_USER_SYMBOL_JSON}", symbolTableStr)
        .replace("{INSERT_USER_DB_STRUCTURES}", dbStructuresStr)
        .replace("{INSERT_RAW_STL_CODE}", stlCode)
        .replace("{OUTPUT_INSTRUCTIONS_BLOCK}", outputInstructions)
        .replace("{ISSUES_JSON}", issuesJson);

      const { text: mainText } = await callLLMWithBackoff({
        model: "gpt-5.2",
        max_completion_tokens: 8192,
        temperature: 0,
        system: systemPrompt3,
        messages: [{ role: "user", content: stlCode }],
      });

      if (!mainText) {
        throw new Error("Failed to translate main code");
      }

      // Translate each DB using db_translator prompt
      const translatedDBs: Array<{ dbName: string; translatedCode: string }> = [];
      
      // Determine optimized access value (default to TRUE if not specified)
      const optimizedAccessValue = optimizedAccess === false ? "FALSE" : "TRUE";
      
      // Validation helper for DB conversion output
      const validateDbConversion = (output: string, dbName: string): { valid: boolean; errors: string[] } => {
        const errors: string[] = [];
        if (!output.includes('DATA_BLOCK "')) errors.push('Missing DATA_BLOCK "<name>" format');
        if (!output.includes('S7_Optimized_Access')) errors.push('Missing S7_Optimized_Access attribute');
        if (!output.includes('VAR')) errors.push('Missing VAR section');
        if (!output.includes('END_VAR')) errors.push('Missing END_VAR');
        if (!output.includes('END_DATA_BLOCK')) errors.push('Missing END_DATA_BLOCK');
        return { valid: errors.length === 0, errors };
      };
      
      for (const db of dbSources as Array<{ dbName: string; dbSource: string }>) {
        const dbPrompt = dbTranslatorPrompt
          .replace(/\{INSERT_DB_SYMBOL_NAME\}/g, db.dbName)
          .replace("{INSERT_OLD_DB_SOURCE_CODE}", db.dbSource)
          .replace(/\{INSERT_OPTIMIZED_ACCESS_TRUE_OR_FALSE\}/g, optimizedAccessValue);

        // Verify placeholders were replaced correctly
        if (dbPrompt.includes("{INSERT_DB_SYMBOL_NAME}") || 
            dbPrompt.includes("{INSERT_OLD_DB_SOURCE_CODE}") || 
            dbPrompt.includes("{INSERT_OPTIMIZED_ACCESS_TRUE_OR_FALSE}")) {
          console.error("[DB-translate] Placeholder injection failed for DB:", db.dbName);
          throw new Error(`DB conversion failed: placeholder injection incomplete for ${db.dbName}`);
        }

        const { text: dbText } = await callLLMWithBackoff({
          model: "gpt-5-mini",
          max_completion_tokens: 4096,
          temperature: 0,
          system: dbPrompt,
          messages: [{ role: "user", content: db.dbSource }],
        });

        if (dbText) {
          const validation = validateDbConversion(dbText, db.dbName);
          if (!validation.valid) {
            console.error(`[DB-translate] Validation failed for ${db.dbName}:`, validation.errors);
            console.error("[DB-translate] Response snippet:", dbText.substring(0, 200));
            throw new Error(`DB conversion failed for ${db.dbName}: ${validation.errors.join(', ')}`);
          }
          translatedDBs.push({ dbName: db.dbName, translatedCode: dbText });
        } else {
          throw new Error(`DB conversion failed: no response for ${db.dbName}`);
        }
      }

      // Sanitize output based on comment preferences
      const sanitizedScl = sanitizeSclOutput(mainText, commentPrefs, ctx);

      // Run semantic verify+repair loop (deterministic + LLM stages)
      const allowComments = areCommentsAllowed(commentPrefs);
      const commentPolicy = { mode: allowComments ? "comments_allowed" : "no_comments" };
      const { inputAddresses, inputNames } = extractInputInfo(symbolTable);
      const dbHandlingMode3: DbHandlingMode = (rawDbHandling === "optimized" || rawDbHandling === "classic" || rawDbHandling === "unchanged") ? rawDbHandling : "unchanged";
      const contextMetaJson = buildContextMetaJson({ contextMode: "STRUCTURED", source: params.source!, target: params.target!, commentPrefs, dbHandlingMode: dbHandlingMode3 });
      const sourceDialect3 = params.source === "s7-300" ? "STL300" : "STL400" as const;
      const targetCpuLabel3 = params.target === "s7-1200" ? "S7-1200" : "S7-1500" as const;
      const translationContextBlock = buildTranslationContextBlock(sourceDialect3, targetCpuLabel3, dbHandlingMode3);
      
      const verifyResult = await verifyRepairSemanticLoop({
        originalStl: stlCode,
        dataStructureJson: symbolTableStr,
        dbSourcesJson: dbStructuresStr,
        initialScl: sanitizedScl,
        commentPolicyJson: JSON.stringify(commentPolicy),
        allowComments,
        inputNames,
        inputAddresses,
        maxAttempts: 3,
        symbolTypes,
        contextMetaJson,
        translationContextBlock,
        outputInstructionsBlock: outputInstructions,
        userSymbolJson: symbolTableStr,
        userDbStructures: dbStructuresStr,
        commentPrefsForSanitizer: commentPrefs,
        promptContextForSanitizer: ctx,
      });

      if (!verifyResult.ok) {
        if (chargeResult?.ok && chargeResult.ownerType && chargeResult.ownerId) {
          await refundCredits(chargeResult.ownerType, chargeResult.ownerId, requestId);
        }
        return res.status(422).json({
          ok: false,
          error: "SCL verification failed after 3 repair attempts",
          scl_current: verifyResult.scl_current,
          deterministic_report: verifyResult.deterministic_report,
          attempt: verifyResult.attempt,
          max_attempts: verifyResult.max_attempts,
          llmVerifier: verifyResult.llmVerifier,
        });
      }

      if (chargeResult.userId && chargeResult.isActiveSubscriber && chargeResult.previousBalance !== undefined) {
        await trackOverageIfNeeded(chargeResult.userId, chargeResult.previousBalance, chargeResult.balance || 0);
      }

      const targetCpu = params.target === "s7-1200" ? "S7-1200" : "S7-1500";
      const functionalitySummary = await generateFunctionalitySummary({
        targetCpu,
        sclCode: verifyResult.scl_final,
        symbolTableJson: symbolTableStr,
        dbDefinitionsText: dbStructuresStr,
        originalStl: stlCode,
        issuesJson: issuesJson !== "[]" ? issuesJson : undefined,
      }).catch(() => null);

      const sclCodeWithWarnAssume = injectWarnAssumeComments(
        verifyResult.scl_final,
        issues,
        functionalitySummary as any,
      );

      return res.json({
        ok: true,
        sclCode: verifyResult.scl_final,
        sclCodeWithWarnAssume,
        translatedDBs,
        balance: chargeResult.balance,
        cost: TRANSLATION_COST_CREDITS,
        attempts_used: verifyResult.attempts_used,
        deterministic_report: verifyResult.deterministic_report_final,
        functionalitySummary,
        llmVerifier: verifyResult.llmVerifier,
      });
    } catch (error: unknown) {
      console.error("STL full translation error:", error);
      if (chargeResult?.ok && chargeResult.ownerType && chargeResult.ownerId) {
        await refundCredits(chargeResult.ownerType, chargeResult.ownerId, requestId);
      }
      const message = error instanceof Error ? error.message : "Translation failed";
      return res.status(500).json({ error: message });
    }
  });

  // POST /api/scl/update - Incremental SCL edit endpoint
  app.post("/api/scl/update", async (req, res) => {
    const requestId = req.body.request_id || `scl-update-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    let chargeResult: Awaited<ReturnType<typeof chargeCredits>> | null = null;

    try {
      const {
        changeRequest,
        currentScl,
        symbolTableJson,
        symbolTypes: rawSymbolTypes3,
        dbDefinitionsText,
        originalStl,
        source,
        target,
        commentPrefs: rawCommentPrefs,
        previousSummaryJson,
        dbHandling: rawDbHandlingUpdate,
      } = req.body;
      const symbolTypes: Record<string, string> = (rawSymbolTypes3 && typeof rawSymbolTypes3 === "object") ? rawSymbolTypes3 : {};

      if (!changeRequest || typeof changeRequest !== "string" || changeRequest.trim().length === 0) {
        return res.status(400).json({ error: "Change request is required" });
      }
      if (!currentScl || typeof currentScl !== "string" || currentScl.trim().length === 0) {
        return res.status(400).json({ error: "Current SCL code is required" });
      }

      const params = validateWizardParams(source, target);
      if (!params.valid) {
        return res.status(400).json({ error: params.error });
      }

      const commentPrefs = parseCommentPrefs(rawCommentPrefs);
      const ctx: PromptContext = {
        isPrimitive: !symbolTableJson || symbolTableJson === "{}",
        hasDataStructure: !!symbolTableJson && symbolTableJson !== "{}",
      };

      chargeResult = await chargeCredits(req, requestId);
      if (!chargeResult.ok) {
        return res.status(chargeResult.status || 500).json({
          error: chargeResult.error,
          requires_signup: chargeResult.requires_signup,
          requires_subscription: chargeResult.requires_subscription,
        });
      }

      const promptTemplate = readFileSync(resolvePromptPath("incremental_update_scl.prompt"), "utf-8");
      const targetCpu = params.target === "s7-1200" ? "S7-1200" : "S7-1500";
      const outputInstructions = buildOutputInstructionsBlock(commentPrefs, ctx);
      const dbHandlingModeUpdate: DbHandlingMode = (rawDbHandlingUpdate === "optimized" || rawDbHandlingUpdate === "classic" || rawDbHandlingUpdate === "unchanged") ? rawDbHandlingUpdate : "unchanged";
      const sourceDialectUpdate = params.source === "s7-300" ? "STL300" : "STL400" as const;
      const targetCpuLabelUpdate = params.target === "s7-1200" ? "S7-1200" : "S7-1500" as const;
      const translationContextBlockUpdate = buildTranslationContextBlock(sourceDialectUpdate, targetCpuLabelUpdate, dbHandlingModeUpdate);

      const filledPrompt = promptTemplate
        .replace(/{INSERT_TARGET_CPU}/g, targetCpu)
        .replace("{INSERT_USER_CHANGE_REQUEST}", changeRequest)
        .replace("{INSERT_CURRENT_SCL_CODE}", currentScl)
        .replace("{INSERT_USER_SYMBOL_JSON}", symbolTableJson || "{}")
        .replace("{INSERT_USER_DB_STRUCTURES}", dbDefinitionsText || "")
        .replace("{INSERT_RAW_STL_CODE_OR_EMPTY}", originalStl || "")
        .replace(/{OUTPUT_INSTRUCTIONS_BLOCK}/g, outputInstructions)
        .replace("{TRANSLATION_CONTEXT_BLOCK}", translationContextBlockUpdate);

      const { text: textContent } = await callLLMWithBackoff({
        model: "gpt-5.2",
        max_completion_tokens: 8192,
        temperature: 0,
        system: filledPrompt,
        messages: [{ role: "user", content: changeRequest }],
      });

      if (!textContent) {
        throw new Error("Failed to generate update");
      }

      let raw = textContent.trim();
      if (raw.startsWith("```json")) raw = raw.slice(7);
      else if (raw.startsWith("```")) raw = raw.slice(3);
      if (raw.endsWith("```")) raw = raw.slice(0, -3);
      raw = raw.trim();

      const parsed = JSON.parse(raw);

      if (!parsed.ok) {
        if (chargeResult?.ok && chargeResult.ownerType && chargeResult.ownerId) {
          await refundCredits(chargeResult.ownerType, chargeResult.ownerId, requestId);
        }
        return res.status(422).json({
          ok: false,
          error: parsed.rejected_request_reason || "Change could not be applied safely",
          sclCode: currentScl,
        });
      }

      const updatedScl = sanitizeSclOutput(parsed.updated_scl, commentPrefs, ctx);

      const allowComments = areCommentsAllowed(commentPrefs);
      const commentPolicy = { mode: allowComments ? "comments_allowed" : "no_comments" };
      const { inputAddresses, inputNames } = symbolTableJson
        ? extractInputInfo(typeof symbolTableJson === "string" ? JSON.parse(symbolTableJson) : symbolTableJson)
        : { inputAddresses: [] as string[], inputNames: [] as string[] };

      const hasDbStructures = !!dbDefinitionsText && dbDefinitionsText !== "" && dbDefinitionsText !== "[]";
      const updateContextMode = hasDbStructures ? "STRUCTURED" : (symbolTableJson && symbolTableJson !== "{}" ? "SYMBOLS" : "PRIMITIVE");
      const contextMetaJson = buildContextMetaJson({ contextMode: updateContextMode as "PRIMITIVE" | "SYMBOLS" | "STRUCTURED", source: params.source!, target: params.target!, commentPrefs, dbHandlingMode: dbHandlingModeUpdate });

      const verifyResult = await verifyRepairSemanticLoop({
        originalStl: originalStl || "",
        dataStructureJson: symbolTableJson || "{}",
        dbSourcesJson: dbDefinitionsText || "[]",
        initialScl: updatedScl,
        commentPolicyJson: JSON.stringify(commentPolicy),
        allowComments,
        inputNames,
        inputAddresses,
        maxAttempts: 3,
        symbolTypes,
        userEditRequest: changeRequest,
        preEditScl: currentScl,
        contextMetaJson,
        translationContextBlock: translationContextBlockUpdate,
        outputInstructionsBlock: outputInstructions,
        userSymbolJson: symbolTableJson || "[]",
        userDbStructures: dbDefinitionsText || "",
        commentPrefsForSanitizer: commentPrefs,
        promptContextForSanitizer: ctx,
      });

      if (!verifyResult.ok) {
        if (chargeResult?.ok && chargeResult.ownerType && chargeResult.ownerId) {
          await refundCredits(chargeResult.ownerType, chargeResult.ownerId, requestId);
        }
        return res.status(422).json({
          ok: false,
          error: "SCL verification failed after update",
          sclCode: verifyResult.scl_current,
          deterministic_report: verifyResult.deterministic_report,
          llmVerifier: verifyResult.llmVerifier,
        });
      }

      if (chargeResult.userId && chargeResult.isActiveSubscriber && chargeResult.previousBalance !== undefined) {
        await trackOverageIfNeeded(chargeResult.userId, chargeResult.previousBalance, chargeResult.balance || 0);
      }

      let updatedSummary: Record<string, unknown> | null = null;
      if (previousSummaryJson) {
        const prevSummaryStr = typeof previousSummaryJson === "string"
          ? previousSummaryJson
          : JSON.stringify(previousSummaryJson);
        updatedSummary = await generateIncrementalSummary({
          targetCpu,
          previousSummaryJson: prevSummaryStr,
          symbolTableJson: symbolTableJson || "{}",
          dbDefinitionsText: dbDefinitionsText || "",
          newSclCode: verifyResult.scl_final,
          oldSclCode: currentScl,
          userEditNote: changeRequest,
        }).catch(() => null);
      }

      const sclCodeWithWarnAssume = injectWarnAssumeComments(
        verifyResult.scl_final,
        [],
        updatedSummary as any,
      );

      return res.json({
        ok: true,
        sclCode: verifyResult.scl_final,
        sclCodeWithWarnAssume,
        changeLog: parsed.change_log || [],
        balance: chargeResult.balance,
        cost: TRANSLATION_COST_CREDITS,
        attempts_used: verifyResult.attempts_used,
        deterministic_report: verifyResult.deterministic_report_final,
        functionalitySummary: updatedSummary,
        llmVerifier: verifyResult.llmVerifier,
        editRevertedByRepair: verifyResult.editRevertedByRepair || false,
      });
    } catch (error: unknown) {
      console.error("SCL update error:", error);
      if (chargeResult?.ok && chargeResult.ownerType && chargeResult.ownerId) {
        await refundCredits(chargeResult.ownerType, chargeResult.ownerId, requestId);
      }
      const message = error instanceof Error ? error.message : "Update failed";
      return res.status(500).json({ error: message });
    }
  });

  // ==========================================
  // END STL WIZARD ENDPOINTS
  // ==========================================

  // POST /api/chat - PLCflow Assistant chat endpoint
  app.post("/api/chat", async (req, res) => {
    try {
      const parseResult = chatRequestSchema.safeParse(req.body);
      if (!parseResult.success) {
        return res.status(400).json({
          error: "Invalid request",
          message: parseResult.error.errors[0]?.message || "Invalid request body",
        });
      }

      const { messages } = parseResult.data;

      if (messages.length === 0) {
        return res.status(400).json({
          error: "Invalid request",
          message: "At least one message is required",
        });
      }

      const requestId = req.body.request_id || `chat-${Date.now()}-${Math.random().toString(36).slice(2)}`;

      // Charge credits
      const chargeResult = await chargeCredits(req, requestId);
      if (!chargeResult.ok) {
        return res.status(chargeResult.status || 500).json({
          error: chargeResult.error,
          message: chargeResult.error,
          requires_signup: chargeResult.requires_signup,
          requires_subscription: chargeResult.requires_subscription,
        });
      }

      // Load the PLCflow Assistant prompt
      let systemPrompt: string;
      try {
        const promptPath = resolvePromptPath("plcflow_assistant.prompt");
        systemPrompt = readFileSync(promptPath, "utf-8");
      } catch (error) {
        console.error("Failed to load PLCflow Assistant prompt:", error);
        return res.status(500).json({
          error: "Configuration error",
          message: "Failed to load assistant prompt.",
        });
      }

      // Convert messages to LLM format
      const llmMessages = messages.map((msg) => ({
        role: msg.role as "user" | "assistant",
        content: msg.content,
      }));

      const { text: textContent } = await callLLMWithBackoff({
        model: "gpt-5-mini",
        max_completion_tokens: 4096,
        temperature: 0,
        system: systemPrompt,
        messages: llmMessages,
      });

      if (!textContent) {
        return res.status(500).json({
          error: "Chat error",
          message: "Failed to get a valid response from the AI model.",
        });
      }

      // Track overage for subscribers after successful operation
      if (chargeResult.userId && chargeResult.isActiveSubscriber && chargeResult.previousBalance !== undefined) {
        await trackOverageIfNeeded(chargeResult.userId, chargeResult.previousBalance, chargeResult.balance || 0);
      }

      return res.json({
        message: {
          role: "assistant",
          content: textContent,
        },
        balance: chargeResult.balance,
        owner: chargeResult.ownerType === 'ANON' ? 'anon' : 'user',
        cost: TRANSLATION_COST_CREDITS,
        usage: {
          inputTokens: message.usage.input_tokens,
          outputTokens: message.usage.output_tokens,
        },
      });
    } catch (error: unknown) {
      console.error("Chat error:", error);

      if (error && typeof error === "object" && "retryable" in error) {
        return res.status(503).json({
          error: "API overloaded",
          message: (error as any).message || "The AI service is temporarily overloaded.",
          request_id: (error as any).request_id,
        });
      }

      return res.status(500).json({
        error: "Server error",
        message: "An unexpected error occurred during chat.",
      });
    }
  });

  return httpServer;
}

// Register Stripe webhook route with raw body parsing (must be called before express.json)
export function registerStripeWebhook(app: Express): void {
  app.post(
    "/api/stripe/webhook",
    express.raw({ type: "application/json" }),
    async (req, res) => {
      const sig = req.headers["stripe-signature"] as string;
      const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

      if (!sig || !webhookSecret) {
        console.error("[Stripe Webhook] Missing signature or webhook secret");
        return res.status(400).json({ error: "Webhook configuration error" });
      }

      if (!stripe) {
        console.error("[Stripe Webhook] Stripe not configured");
        return res.status(500).json({ error: "Stripe not configured" });
      }

      if (!supabaseAdmin) {
        console.error("[Stripe Webhook] Supabase not configured");
        return res.status(500).json({ error: "Database not configured" });
      }

      let event: Stripe.Event;

      try {
        event = stripe.webhooks.constructEvent(req.body, sig, webhookSecret);
      } catch (err) {
        const message = err instanceof Error ? err.message : "Unknown error";
        console.error("[Stripe Webhook] Signature verification failed:", message);
        return res.status(400).json({ error: `Webhook signature verification failed: ${message}` });
      }

      console.log(`[Stripe Webhook] Received event: ${event.type}`);

      try {
        // Helper function to extract plan info from subscription
        const extractSubscriptionInfo = (subscription: Stripe.Subscription) => {
          const starterPriceId = process.env.STRIPE_PRICE_STARTER;
          const proPriceId = process.env.STRIPE_PRICE_PRO;
          const overagePriceId = process.env.STRIPE_PRICE_OVERAGE;

          let plan = "free";
          let overageSubscriptionItemId: string | null = null;

          for (const item of subscription.items.data) {
            const priceId = item.price.id;
            if (priceId === starterPriceId) {
              plan = "starter";
            } else if (priceId === proPriceId) {
              plan = "pro";
            } else if (priceId === overagePriceId) {
              overageSubscriptionItemId = item.id;
            }
          }

          let planStatus: string;
          switch (subscription.status) {
            case "active":
            case "trialing":
              planStatus = "active";
              break;
            case "past_due":
              planStatus = "past_due";
              break;
            default:
              planStatus = "inactive";
          }

          return { plan, planStatus, overageSubscriptionItemId };
        };

        switch (event.type) {
          case "checkout.session.completed": {
            const session = event.data.object as Stripe.Checkout.Session;
            const userId = session.client_reference_id || session.metadata?.user_id;
            const planFromMetadata = session.metadata?.plan;
            
            if (!userId) {
              console.error("[Stripe Webhook] No user ID in checkout session");
              break;
            }

            console.log(`[Stripe Webhook] checkout.session.completed: userId=${userId}, customer=${session.customer}, subscription=${session.subscription}, plan=${planFromMetadata}`);

            // Fetch the full subscription to get all details
            const subscriptionId = session.subscription as string;
            if (!subscriptionId) {
              console.error("[Stripe Webhook] No subscription ID in checkout session");
              // Still update customer ID even without subscription
              await supabaseAdmin
                .from("profiles")
                .upsert({
                  id: userId,
                  stripe_customer_id: session.customer as string,
                }, { onConflict: 'id' });
              break;
            }

            const subscription = await stripe.subscriptions.retrieve(subscriptionId);
            const { plan, planStatus, overageSubscriptionItemId } = extractSubscriptionInfo(subscription);

            const updateData: Record<string, unknown> = {
              id: userId,
              stripe_customer_id: session.customer as string,
              stripe_subscription_id: subscriptionId,
              plan,
              plan_status: planStatus,
              current_period_end: new Date(subscription.current_period_end * 1000).toISOString(),
            };

            if (overageSubscriptionItemId) {
              updateData.stripe_overage_subscription_item_id = overageSubscriptionItemId;
            }

            const { error: upsertError } = await supabaseAdmin
              .from("profiles")
              .upsert(updateData, { onConflict: 'id' });

            if (upsertError) {
              console.error("[Stripe Webhook] Failed to update profile:", upsertError);
            } else {
              console.log(`[Stripe Webhook] Profile updated via checkout.session.completed: userId=${userId}, plan=${plan}, planStatus=${planStatus}, overageItemId=${overageSubscriptionItemId}`);
            }
            break;
          }

          case "customer.subscription.created":
          case "customer.subscription.updated": {
            const subscription = event.data.object as Stripe.Subscription;
            const customerId = subscription.customer as string;

            console.log(`[Stripe Webhook] ${event.type}: customerId=${customerId}, subscriptionId=${subscription.id}, status=${subscription.status}`);

            // Find user by stripe_customer_id
            let profile = await supabaseAdmin
              .from("profiles")
              .select("id")
              .eq("stripe_customer_id", customerId)
              .single()
              .then(r => r.data);

            // Fallback: try to find by subscription metadata user_id
            if (!profile && subscription.metadata?.user_id) {
              const metadataUserId = subscription.metadata.user_id;
              console.log(`[Stripe Webhook] Profile not found by customer, trying metadata user_id: ${metadataUserId}`);
              profile = await supabaseAdmin
                .from("profiles")
                .select("id")
                .eq("id", metadataUserId)
                .single()
                .then(r => r.data);
            }

            if (!profile) {
              console.error(`[Stripe Webhook] No profile found for customer: ${customerId} (will be handled by checkout.session.completed)`);
              break;
            }

            const userId = profile.id;
            const { plan, planStatus, overageSubscriptionItemId } = extractSubscriptionInfo(subscription);

            const updateData: Record<string, unknown> = {
              stripe_subscription_id: subscription.id,
              stripe_customer_id: customerId,
              plan,
              plan_status: planStatus,
              current_period_end: new Date(subscription.current_period_end * 1000).toISOString(),
            };

            if (overageSubscriptionItemId) {
              updateData.stripe_overage_subscription_item_id = overageSubscriptionItemId;
            }

            const { error: updateError } = await supabaseAdmin
              .from("profiles")
              .update(updateData)
              .eq("id", userId);

            if (updateError) {
              console.error("[Stripe Webhook] Failed to update profile:", updateError);
            } else {
              console.log(`[Stripe Webhook] Profile updated via ${event.type}: userId=${userId}, plan=${plan}, planStatus=${planStatus}, subscriptionStatus=${subscription.status}`);
            }
            break;
          }

          case "customer.subscription.deleted": {
            const subscription = event.data.object as Stripe.Subscription;
            const customerId = subscription.customer as string;

            const { data: profile } = await supabaseAdmin
              .from("profiles")
              .select("id")
              .eq("stripe_customer_id", customerId)
              .single();

            if (profile) {
              await supabaseAdmin
                .from("profiles")
                .update({ plan_status: "inactive" })
                .eq("id", profile.id);

              console.log(`[Stripe Webhook] Subscription deleted for user ${profile.id}`);
            }
            break;
          }

          case "invoice.paid": {
            const invoice = event.data.object as Stripe.Invoice;
            const customerId = invoice.customer as string;

            const { data: profile } = await supabaseAdmin
              .from("profiles")
              .select("id, plan")
              .eq("stripe_customer_id", customerId)
              .single();

            if (!profile) {
              console.error("[Stripe Webhook] No profile found for customer:", customerId);
              break;
            }

            const userId = profile.id;
            const plan = profile.plan;

            // Determine credit amount based on plan
            const creditAmount = PLAN_CREDITS[plan] || 0;

            if (creditAmount > 0) {
              // Idempotent credit grant using invoice ID
              const requestId = `monthly_allowance:${userId}:${invoice.id}`;

              const { data: existingGrant } = await supabaseAdmin
                .from("credit_ledger")
                .select("id")
                .eq("request_id", requestId)
                .single();

              if (!existingGrant) {
                await supabaseAdmin
                  .from("credit_ledger")
                  .insert({
                    owner_type: "USER",
                    owner_id: userId,
                    amount: creditAmount,
                    reason: "monthly_allowance",
                    request_id: requestId,
                  });

                console.log(`[Stripe Webhook] Granted ${creditAmount} credits to user ${userId} for plan ${plan}`);
              } else {
                console.log(`[Stripe Webhook] Monthly allowance already granted for invoice ${invoice.id}`);
              }
            }
            break;
          }

          default:
            console.log(`[Stripe Webhook] Unhandled event type: ${event.type}`);
        }

        return res.json({ received: true });
      } catch (error) {
        console.error("[Stripe Webhook] Error processing event:", error);
        return res.status(500).json({ error: "Webhook processing failed" });
      }
    }
  );
}
