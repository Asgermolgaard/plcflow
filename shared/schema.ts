import { sql } from "drizzle-orm";
import { pgTable, text, varchar } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
});

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;

export const sclGenerateRequestSchema = z.object({
  description: z.string().min(1, "Description is required"),
});

export type SclGenerateRequest = z.infer<typeof sclGenerateRequestSchema>;

export const semanticTagSchema = z.object({
  key: z.string(),
  direction: z.enum(["INPUT", "OUTPUT", "IN_OUT"]),
  type: z.string(),
  meaning: z.string(),
});

export type SemanticTag = z.infer<typeof semanticTagSchema>;

export const sclQuestionSchema = z.object({
  id: z.string(),
  question: z.string(),
  options: z.array(z.string()),
});

export type SclQuestion = z.infer<typeof sclQuestionSchema>;

export const sclGenerateResultSchema = z.object({
  pou: z.object({
    type: z.enum(["FUNCTION_BLOCK", "FUNCTION"]),
    name: z.string(),
    s7_target: z.string(),
  }),
  semantic_tags: z.array(semanticTagSchema),
  scl_code_template: z.string(),
  assumptions: z.array(z.string()),
  questions: z.array(sclQuestionSchema),
});

export type SclGenerateResult = z.infer<typeof sclGenerateResultSchema>;

export const sclRenameRequestSchema = z.object({
  scl: z.string(),
  renameMap: z.record(z.string(), z.string()),
});

export type SclRenameRequest = z.infer<typeof sclRenameRequestSchema>;

// Chat message schema for PLCflow Assistant
export const chatMessageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string(),
});

export type ChatMessage = z.infer<typeof chatMessageSchema>;

export const chatRequestSchema = z.object({
  messages: z.array(chatMessageSchema),
});

export type ChatRequest = z.infer<typeof chatRequestSchema>;

// Contact form schema
export const contactRequestSchema = z.object({
  name: z.string().min(1, "Name is required"),
  email: z.string().email("Valid email is required"),
  subject: z.string().min(1, "Subject is required"),
  message: z.string().min(1, "Message is required"),
});

export type ContactRequest = z.infer<typeof contactRequestSchema>;
