import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { betterAuth } from "better-auth";
import { anonymous } from "better-auth/plugins";
import type { Env } from "./config/env.js";
import type { Database } from "./db/client.js";
import * as schema from "./db/schema.js";

const DAY_IN_SECONDS = 60 * 60 * 24;

/**
 * Every visitor gets an anonymous account and a session cookie. There is no sign-up form,
 * but a CV holds personal data, so each one still belongs to exactly one visitor.
 */
export function createAuth(db: Database, env: Env) {
    return betterAuth({
        secret: env.BETTER_AUTH_SECRET,
        baseURL: env.BETTER_AUTH_URL,
        basePath: "/api/auth",
        trustedOrigins: env.CORS_ORIGINS,
        database: drizzleAdapter(db, { provider: "pg", schema }),
        plugins: [anonymous()],
        session: { expiresIn: 30 * DAY_IN_SECONDS, updateAge: DAY_IN_SECONDS },
        // Its limiter ignores forwarded headers with several proxies and then counts all visitors
        // as one. The app limits sign-ins itself, see http/rate-limits.ts.
        rateLimit: { enabled: false },
        telemetry: { enabled: false },
    });
}

export type Auth = ReturnType<typeof createAuth>;
