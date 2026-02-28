import OpenAI from "openai";

const LLM_MAX_ATTEMPTS = parseInt(process.env.LLM_MAX_ATTEMPTS ?? "6", 10);
const LLM_BASE_DELAY_MS = parseInt(process.env.LLM_BASE_DELAY_MS ?? "250", 10);
const LLM_MAX_DELAY_MS = parseInt(process.env.LLM_MAX_DELAY_MS ?? "8000", 10);
const LLM_CONCURRENCY = parseInt(process.env.LLM_CONCURRENCY ?? "4", 10);

console.log(`[OpenAI Config] MAX_ATTEMPTS=${LLM_MAX_ATTEMPTS}, BASE_DELAY_MS=${LLM_BASE_DELAY_MS}, MAX_DELAY_MS=${LLM_MAX_DELAY_MS}, CONCURRENCY=${LLM_CONCURRENCY}`);

class Semaphore {
  private queue: (() => void)[] = [];
  private running = 0;
  constructor(private max: number) {}

  async acquire(): Promise<void> {
    if (this.running < this.max) {
      this.running++;
      return;
    }
    return new Promise<void>((resolve) => {
      this.queue.push(() => {
        this.running++;
        resolve();
      });
    });
  }

  release(): void {
    this.running--;
    const next = this.queue.shift();
    if (next) next();
  }
}

const globalSemaphore = new Semaphore(LLM_CONCURRENCY);

function isRetryableError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;

  const e = err as Record<string, unknown>;

  const status =
    (e as any).status ?? (e as any).statusCode ?? (e as any).httpStatus;
  if (typeof status === "number") {
    if (status === 429 || status === 503 || status === 529) return true;
    if (status >= 500 && status <= 504) return true;
  }

  const msg = String((e as any).message ?? "").toLowerCase();
  if (msg.includes("rate limit") || msg.includes("too many requests") || msg.includes("server_error") || msg.includes("overloaded")) {
    return true;
  }

  const code = (e as any).code;
  if (code === "rate_limit_exceeded" || code === "server_error" || code === "insufficient_quota") {
    return true;
  }

  return false;
}

function extractRequestId(err: unknown): string | undefined {
  if (!err || typeof err !== "object") return undefined;
  const e = err as Record<string, unknown>;
  return (
    (e as any).request_id ??
    (e as any).headers?.["x-request-id"] ??
    undefined
  );
}

function extractRetryAfter(err: unknown): number | undefined {
  if (!err || typeof err !== "object") return undefined;
  const headers = (err as any).headers ?? (err as any).responseHeaders;
  if (!headers) return undefined;
  const ra = headers["retry-after"] ?? headers["Retry-After"];
  if (!ra) return undefined;
  const secs = parseFloat(ra);
  return isNaN(secs) ? undefined : secs * 1000;
}

function jitter(base: number): number {
  return base * (0.5 + Math.random());
}

export type LLMCallParams = {
  model: string;
  max_completion_tokens: number;
  temperature: number;
  system: string;
  messages: Array<{ role: "user" | "assistant"; content: string }>;
};

export type LLMCallResult = {
  text: string;
  request_id?: string;
};

export async function callLLMWithBackoff(
  params: LLMCallParams
): Promise<LLMCallResult> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error("OPENAI_API_KEY not configured");
  }

  const client = new OpenAI({ apiKey });
  let lastError: unknown;

  for (let attempt = 1; attempt <= LLM_MAX_ATTEMPTS; attempt++) {
    await globalSemaphore.acquire();
    try {
      const requestBody: Record<string, unknown> = {
        model: params.model,
        max_completion_tokens: params.max_completion_tokens,
        messages: [
          { role: "system", content: params.system },
          ...params.messages,
        ],
      };
      
      const completion = await client.chat.completions.create(requestBody as any);
      const text = completion.choices?.[0]?.message?.content ?? "";
      return { text, request_id: completion.id };
    } catch (err) {
      lastError = err;
      const requestId = extractRequestId(err);

      if (!isRetryableError(err)) {
        console.error(
          `[OpenAI] Non-retryable error (attempt ${attempt}/${LLM_MAX_ATTEMPTS})${requestId ? ` request_id=${requestId}` : ""}:`,
          (err as any).message ?? err
        );
        throw err;
      }

      if (attempt === LLM_MAX_ATTEMPTS) {
        console.error(
          `[OpenAI] Exhausted all ${LLM_MAX_ATTEMPTS} retry attempts${requestId ? ` request_id=${requestId}` : ""}`
        );
        const wrapped = new Error(
          `OpenAI API overloaded after ${LLM_MAX_ATTEMPTS} retries${requestId ? ` (request_id: ${requestId})` : ""}`
        );
        (wrapped as any).request_id = requestId;
        (wrapped as any).cause = err;
        (wrapped as any).retryable = true;
        throw wrapped;
      }

      const retryAfterMs = extractRetryAfter(err);
      const expDelay = Math.min(
        LLM_BASE_DELAY_MS * Math.pow(2, attempt - 1),
        LLM_MAX_DELAY_MS
      );
      const delay = retryAfterMs ? Math.max(retryAfterMs, expDelay) : jitter(expDelay);

      console.warn(
        `[OpenAI] Retryable error (attempt ${attempt}/${LLM_MAX_ATTEMPTS}), ` +
          `retrying in ${Math.round(delay)}ms` +
          `${requestId ? ` request_id=${requestId}` : ""}:`,
        (err as any).message ?? err
      );

      await new Promise((r) => setTimeout(r, delay));
    } finally {
      globalSemaphore.release();
    }
  }

  throw lastError;
}
