import { z } from "zod";

const optionalText = z
    .string()
    .trim()
    .optional()
    .transform((value) => value || undefined);

const commaSeparated = (defaultValue: string) =>
    z
        .string()
        .default(defaultValue)
        .transform((value) =>
            value
                .split(",")
                .map((item) => item.trim())
                .filter(Boolean),
        );

const envSchema = z.object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    PORT: z.coerce.number().int().positive().default(4000),
    LOG_LEVEL: z
        .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
        .default("info"),
    DATABASE_URL: z.string().min(1),
    BETTER_AUTH_SECRET: z.string().min(32, "must be at least 32 characters"),
    BETTER_AUTH_URL: z.url(),
    CORS_ORIGINS: commaSeparated("http://localhost:3000"),
    /** Number of proxies in front of the app: 1 on Render, 2 when the frontend forwards /api. */
    TRUST_PROXY_HOPS: z.coerce.number().int().min(0).default(1),
    LLM_API_KEY: optionalText,
    LLM_BASE_URL: z.url().default("https://generativelanguage.googleapis.com/v1beta/openai"),
    /** Tried in this order. Free models are often overloaded, so one is not enough. */
    LLM_MODELS: commaSeparated("gemini-4-hydrogen,gemini-helium"),
});

export type Env = z.infer<typeof envSchema>;

/** Validates configuration once at startup, so a missing variable fails the deploy, not a request. */
export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
    const result = envSchema.safeParse(source);
    if (!result.success) {
        throw new Error(`Invalid environment variables:\n${z.prettifyError(result.error)}`);
    }
    return result.data;
}
