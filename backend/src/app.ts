import { toNodeHandler } from "better-auth/node";
import cors from "cors";
import express, { type Express } from "express";
import helmet from "helmet";
import type { Logger } from "pino";
import { pinoHttp } from "pino-http";
import type { Auth } from "./auth.js";
import { createCvRepository } from "./cv/cv.repository.js";
import { createCvRouter } from "./cv/cv.routes.js";
import type { Database } from "./db/client.js";
import { errorHandler, notFoundHandler } from "./http/errors.js";
import { signInLimit } from "./http/rate-limits.js";
import { requireUser } from "./http/require-user.js";
import type { LlmParser } from "./parser/llm.js";

export interface AppDependencies {
    db: Database;
    auth: Auth;
    logger: Logger;
    corsOrigins: string[];
    trustProxyHops: number;
    llm?: LlmParser | undefined;
}

/** Builds the app from its dependencies, so tests can pass a test database and a stub LLM. */
export function createApp({
    db,
    auth,
    logger,
    corsOrigins,
    trustProxyHops,
    llm,
}: AppDependencies): Express {
    const app = express();
    // Rate limiting needs the address of the visitor, not that of the nearest proxy.
    app.set("trust proxy", trustProxyHops);

    app.use(
        pinoHttp({
            logger,
            customSuccessMessage: (req, res, responseTime) =>
                `${req.method} ${req.originalUrl} ${res.statusCode} (${responseTime} ms)`,
        }),
    );
    app.use(helmet());
    app.use(
        cors({ origin: corsOrigins, credentials: true, exposedHeaders: ["Content-Disposition"] }),
    );

    // CVs are personal, and the frontend host may cache what it forwards unless told not to.
    app.use("/api", (_req, res, next) => {
        res.set("Cache-Control", "private, no-store");
        next();
    });

    app.get("/api/health", (_req, res) => {
        res.json({ status: "ok" });
    });

    app.post("/api/auth/sign-in/anonymous", signInLimit());
    // better-auth reads the raw body, so it must come before express.json().
    app.all("/api/auth/*path", toNodeHandler(auth));

    app.use(express.json({ limit: "1mb" }));
    app.use(
        "/api/cvs",
        requireUser(auth),
        createCvRouter({ repository: createCvRepository(db), llm }),
    );

    app.use(notFoundHandler);
    app.use(errorHandler);
    return app;
}
