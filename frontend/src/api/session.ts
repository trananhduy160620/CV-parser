import { request } from "./client";

async function findOrCreateSession(): Promise<void> {
    const response = await request("/auth/get-session");
    // The API answers `null` when this browser has no session yet.
    if ((await response.json()) !== null) return;

    await request("/auth/sign-in/anonymous", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
    });
}

let pending: Promise<void> | undefined;

/**
 * Gives this browser an anonymous session, and keeps the one it already has.
 * Calls share one attempt, because two sign-ins would create two users. A failure can be retried.
 */
export function ensureSession(): Promise<void> {
    pending ??= findOrCreateSession().catch((error: unknown) => {
        pending = undefined;
        throw error;
    });
    return pending;
}
