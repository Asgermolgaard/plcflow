import type { Express } from "express";
import { createServer, type Server } from "http";
import Anthropic from "@anthropic-ai/sdk";

// Static prompt for STL to SCL conversion - DO NOT MODIFY
// This prompt is finalized and should only inject the user's STL code
const CONVERSION_SYSTEM_PROMPT = `You are an expert in Siemens PLC programming. Your task is to convert S7-300 STL (Statement List) code to S7-1500 SCL (Structured Control Language) code.

Follow these rules strictly:
1. Maintain the exact same logic and functionality as the original STL code
2. Use proper S7-1500 SCL syntax and best practices
3. Preserve all variable names, data types, and comments
4. Convert all STL operations to their SCL equivalents
5. Structure the output code with proper indentation and formatting
6. Include appropriate type declarations and variable definitions
7. Handle all edge cases like timers, counters, and special functions appropriately
8. If there are any deprecated S7-300 features, use the modern S7-1500 equivalents

STL to SCL conversion reference:
- A (AND) → AND or logical expressions
- O (OR) → OR or logical expressions
- AN (AND NOT) → NOT with AND
- ON (OR NOT) → NOT with OR
- S (SET) → := TRUE or SET statements
- R (RESET) → := FALSE or RESET statements
- = (assign) → := assignment
- L (Load) → := or direct assignment
- T (Transfer) → := assignment to output
- JC/JCN (conditional jump) → IF-THEN-ELSE structures
- CALL → Function/FB calls with proper syntax

Output only the converted SCL code without any explanations or markdown formatting.`;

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
