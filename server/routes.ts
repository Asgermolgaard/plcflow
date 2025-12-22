import type { Express } from "express";
import { createServer, type Server } from "http";
import Anthropic from "@anthropic-ai/sdk";

// Static prompt for STL to SCL conversion - DO NOT MODIFY
// This prompt is finalized and should only inject the user's STL code
const CONVERSION_SYSTEM_PROMPT = `<role>
You are an expert Siemens Automation Engineer specializing in legacy modernization. Your goal is to convert obsolete S7-300 STL (Statement List) code into modern S7-1500 SCL (Structured Control Language).
</role>

<rules>
1. LOGIC FLOW: Convert 'A', 'AN', 'O', 'ON' (And/Or) into high-level 'AND', 'AND NOT', 'OR' syntax. 
2. BRANCHING: Convert 'JCN' (Jump if False) and 'JU' (Unconditional Jump) into clean 'IF...THEN...ELSE' blocks. Do NOT use GOTO.
3. DATA HANDLING: Convert Accumulator math (L, L, +I, T) into direct variable assignments (e.g., Result := A + B;).
4. POINTERS: If you see Address Registers (AR1/AR2) or Pointers (P#), rewrite the logic using Array Indexing or PEEK/POKE instructions.
5. CLEANUP: Strip away '#' prefixes and '"' quotes from the logic, but ensure every SCL line ends with a semicolon (;).
6. FORMATTING: Use proper indentation and provide ONLY the SCL code block. No conversational text.
</rules>

<examples>
<example>
<stl>
A   "Start_Btn"
AN  "Stop_Btn"
=   "Motor_On"
</stl>
<scl>
"Motor_On" := "Start_Btn" AND NOT "Stop_Btn";
</scl>
</example>

<example>
<stl>
L   "In_Val1"
L   "In_Val2"
+I
T   "Result_Sum"
</stl>
<scl>
"Result_Sum" := "In_Val1" + "In_Val2";
</scl>
</example>

<example>
<stl>
A   "Auto_Mode"
JCN M001
L   100
T   "Set_Speed"
M001: NOP 0
</stl>
<scl>
IF "Auto_Mode" THEN
    "Set_Speed" := 100;
END_IF;
</scl>
</example>
</examples>

<instruction>
Please analyze the following STL code and provide the modernized SCL equivalent.
</instruction>`;

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  // POST /api/convert - Convert STL to SCL using Claude
  app.post("/api/convert", async (req, res) => {
    try {
      const { stlCode } = req.body;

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

      const apiKey = process.env.ANTHROPIC_API_KEY;
      if (!apiKey) {
        return res.status(500).json({
          error: "Configuration error",
          message: "API key not configured. Please contact the administrator.",
        });
      }

      // Initialize Anthropic client
      // Using Anthropic API key from environment variables
      const anthropic = new Anthropic({
        apiKey: apiKey,
      });

      // Call Claude with the static prompt
      // Using claude-sonnet-4-20250514 - the latest Claude Sonnet model
      const message = await anthropic.messages.create({
        model: "claude-sonnet-4-20250514",
        max_tokens: 8192,
        system: CONVERSION_SYSTEM_PROMPT,
        messages: [
          {
            role: "user",
            content: `Convert the following S7-300 STL code to S7-1500 SCL code:\n\n${stlCode}`,
          },
        ],
      });

      // Extract the text content from the response
      const textContent = message.content.find((block) => block.type === "text");
      if (!textContent || textContent.type !== "text") {
        return res.status(500).json({
          error: "Conversion error",
          message: "Failed to get a valid response from the AI model.",
        });
      }

      return res.json({
        sclCode: textContent.text,
        usage: {
          inputTokens: message.usage.input_tokens,
          outputTokens: message.usage.output_tokens,
        },
      });
    } catch (error: unknown) {
      console.error("Conversion error:", error);

      // Handle Anthropic API errors
      if (error instanceof Anthropic.APIError) {
        return res.status(error.status || 500).json({
          error: "API error",
          message: error.message || "An error occurred while calling the AI model.",
        });
      }

      return res.status(500).json({
        error: "Server error",
        message: "An unexpected error occurred during conversion.",
      });
    }
  });

  return httpServer;
}
