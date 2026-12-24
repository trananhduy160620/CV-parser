import { rateLimit } from "express-rate-limit";
import { AppError } from "./errors.js";
import { currentUserId } from "./require-user.js";

const common = { standardHeaders: "draft-8", legacyHeaders: false } as const;

/** Per address, because a new visitor has no account yet. Offices share one, so be generous. */
export const signInLimit = () =>
    rateLimit({
        ...common,
        windowMs: 60 * 1000,
        limit: 30,
        handler: () => {
            throw new AppError(
                429,
                "TOO_MANY_SESSIONS",
                "Too many new sessions. Try again in a minute.",
            );
        },
    });

/** Per visitor. Parsing uses CPU and the free LLM quota. */
export const uploadLimit = () =>
    rateLimit({
        ...common,
        windowMs: 10 * 60 * 1000,
        limit: 20,
        keyGenerator: (_req, res) => currentUserId(res),
        handler: () => {
            throw new AppError(
                429,
                "TOO_MANY_UPLOADS",
                "Too many uploads. Try again in 10 minutes.",
            );
        },
    });
