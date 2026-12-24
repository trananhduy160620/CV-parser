import "dotenv/config";
import { pino } from "pino";
import { createApp } from "./app.js";
import { createAuth } from "./auth.js";
import { loadEnv } from "./config/env.js";
import { connect } from "./db/client.js";
import { createLlmParser } from "./parser/llm.js";

const env = loadEnv();
const logger = pino({
    level: env.LOG_LEVEL,
    redact: ["req.headers.cookie", "req.headers.authorization", 'res.headers["set-cookie"]'],
});
const { db, pool } = connect(env.DATABASE_URL);
// Free databases close idle connections. Without a listener that error would stop the process.
pool.on("error", (error) => logger.warn({ err: error }, "Idle database connection closed"));

const llm = env.LLM_API_KEY
    ? createLlmParser({
          apiKey: env.LLM_API_KEY,
          baseUrl: env.LLM_BASE_URL,
          models: env.LLM_MODELS,
          onModelFailure: (model, reason) => logger.warn({ model, reason }, "LLM model failed"),
      })
    : undefined;

const app = createApp({
    db,
    auth: createAuth(db, env),
    logger,
    corsOrigins: env.CORS_ORIGINS,
    trustProxyHops: env.TRUST_PROXY_HOPS,
    llm,
});

const server = app.listen(env.PORT, () => {
    logger.info(
        { port: env.PORT, parser: llm ? env.LLM_MODELS.join(", ") : "rules" },
        "API started",
    );
});

process.on("SIGTERM", () => {
    server.close(() => void pool.end());
});
