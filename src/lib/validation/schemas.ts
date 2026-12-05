import { z } from "zod";

export const registerSchema = z
  .object({
    email: z.string().trim().email("A valid email address is required."),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters long.")
      .max(128, "Password must not exceed 128 characters."),
    confirmPassword: z.string().optional(),
    displayName: z
      .string()
      .trim()
      .min(1, "Display name cannot be empty.")
      .max(60, "Display name must not exceed 60 characters.")
      .optional(),
  })
  .refine(
    (data) =>
      data.confirmPassword === undefined ||
      data.confirmPassword === data.password,
    {
      message: "Passwords do not match.",
      path: ["confirmPassword"],
    }
  );

export const loginSchema = z.object({
  email: z.string().trim().email("A valid email address is required."),
  password: z
    .string()
    .min(1, "Password is required.")
    .max(128, "Password is too long."),
});

export const clueDiscoverySchema = z.object({
  missionId: z.string().trim().min(1).max(80),
  sourceType: z.enum(["profile", "post", "message"]),
  sourceId: z.string().trim().min(1).max(80),
  clueId: z.string().trim().min(1).max(80),
});

export const syncProgressSchema = z.object({
  missionId: z.string().trim().min(1).max(80),
  clueIds: z.array(z.string().trim().min(1).max(80)).max(100),
});

export const puzzleSubmitSchema = z.object({
  answer: z.union([
    z.string().trim().min(1, "Answer cannot be empty.").max(500),
    z
      .array(z.string().trim().min(1).max(200))
      .min(1, "At least one option must be selected.")
      .max(20),
  ]),
});

export const puzzleHintSchema = z.object({
  hintIndex: z.number().int().min(0).max(10).optional().default(0),
});

export const aiHintRequestSchema = z.object({
  missionId: z.string().trim().min(1).max(80),
  puzzleId: z.string().trim().min(1).max(80),
  hintLevel: z.union([z.literal(1), z.literal(2), z.literal(3)]).default(1),
});

export const aiChatTurnSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().trim().min(1).max(600),
});

export const aiAssistantRequestSchema = z.object({
  question: z
    .string()
    .trim()
    .min(2, "Please enter a digital-safety question.")
    .max(600, "Question must be 600 characters or fewer."),
  missionId: z.string().trim().min(1).max(80).optional(),
  history: z.array(aiChatTurnSchema).max(6).optional(),
});

export const aiReflectionRequestSchema = z.object({
  missionId: z.string().trim().min(1).max(80),
});
