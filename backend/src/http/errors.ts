import type { ErrorRequestHandler, RequestHandler } from "express";
import multer from "multer";
import { ZodError } from "zod";

/** An expected failure. Its message is written for the end user. */
export class AppError extends Error {
    constructor(
        readonly status: number,
        readonly code: string,
        message: string,
        readonly details?: unknown,
    ) {
        super(message);
        this.name = "AppError";
    }
}

export const notFoundHandler: RequestHandler = () => {
    throw new AppError(404, "NOT_FOUND", "This address does not exist.");
};

/** Turns library errors into AppErrors. Returns undefined for anything unexpected. */
function toAppError(error: unknown): AppError | undefined {
    if (error instanceof AppError) return error;

    if (error instanceof ZodError) {
        const details = error.issues.map(({ path, message }) => ({
            path: path.join("."),
            message,
        }));
        return new AppError(400, "INVALID_REQUEST", "Some of the data sent is not valid.", details);
    }

    if (error instanceof multer.MulterError) {
        return error.code === "LIMIT_FILE_SIZE"
            ? new AppError(
                  413,
                  "FILE_TOO_LARGE",
                  "The file is larger than 5 MB. Choose a smaller PDF.",
              )
            : new AppError(400, "INVALID_UPLOAD", 'Upload one PDF in the "file" field.');
    }

    // Errors from express.json() and similar carry a 4xx status.
    if (error instanceof Error && "status" in error && typeof error.status === "number") {
        if (error.status === 413)
            return new AppError(413, "BODY_TOO_LARGE", "This CV is too large to save.");
        if (error.status >= 400 && error.status < 500)
            return new AppError(error.status, "INVALID_REQUEST", "The request could not be read.");
    }
    return undefined;
}

// Express recognises an error handler by its four parameters.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export const errorHandler: ErrorRequestHandler = (error, req, res, _next) => {
    const appError =
        toAppError(error) ??
        new AppError(500, "INTERNAL_ERROR", "Something went wrong. Please try again.");
    if (appError.status >= 500) req.log.error({ err: error }, "Request failed");

    const { code, message, details } = appError;
    res.status(appError.status).json({ error: { code, message, details } });
};
