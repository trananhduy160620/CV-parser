import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { pino } from "pino";
import request from "supertest";
import { createApp } from "../../src/app.js";
import { createAuth } from "../../src/auth.js";
import { loadEnv } from "../../src/config/env.js";
import * as schema from "../../src/db/schema.js";
import type { LlmParser } from "../../src/parser/llm.js";

/** The real app on an in-process Postgres with the real migrations. Only the LLM is a stub. */
export async function createTestApp(llm?: LlmParser) {
    const client = new PGlite();
    const db = drizzle(client, { schema });
    await migrate(db, {
        migrationsFolder: fileURLToPath(new URL("../../drizzle", import.meta.url)),
    });

    const env = loadEnv({
        NODE_ENV: "test",
        DATABASE_URL: "unused",
        BETTER_AUTH_SECRET: "test-secret-that-is-long-enough-for-tests",
        BETTER_AUTH_URL: "http://localhost:4000",
    });
    const app = createApp({
        db,
        auth: createAuth(db, env),
        logger: pino({ level: "silent" }),
        corsOrigins: env.CORS_ORIGINS,
        trustProxyHops: 2,
        llm,
    });

    return {
        app,
        close: () => client.close(),
        /** A browser of its own: signs in anonymously and keeps the session cookie. */
        async visitor() {
            const agent = request.agent(app);
            await agent.post("/api/auth/sign-in/anonymous").send({}).expect(200);
            return agent;
        },
    };
}
