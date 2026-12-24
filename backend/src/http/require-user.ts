import { fromNodeHeaders } from "better-auth/node";
import type { RequestHandler, Response } from "express";
import type { Auth } from "../auth.js";
import { AppError } from "./errors.js";

export function requireUser(auth: Auth): RequestHandler {
    return async (req, res, next) => {
        const session = await auth.api.getSession({ headers: fromNodeHeaders(req.headers) });
        if (!session) {
            throw new AppError(
                401,
                "NO_SESSION",
                "Your session has ended. Reload the page to continue.",
            );
        }
        res.locals.userId = session.user.id;
        next();
    };
}

export function currentUserId(res: Response): string {
    return res.locals.userId as string;
}
