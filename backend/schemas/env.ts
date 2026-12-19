import { z } from "zod";
const envSchema = z.object({
  DATA_MODE: z.enum(["demo", "live"]).default("demo"),
  REPOSITORY: z.enum(["local", "file", "dynamo"]).default("local"),
  PORT: z.coerce.number().int().min(1024).max(65535).default(3001),
  BEDROCK_MODEL_ID: z.string().optional(),
  OPENAQ_API_KEY: z.string().optional(),
  OPENAQ_PARAMETER: z.string().optional(),
});
export function validateEnvironment() {
  return envSchema.parse(process.env);
}
