import { useCallback, useEffect, useState } from "react";
import { ApiError } from "../api/client";
import { ensureSession } from "../api/session";

/** The free host stops the API when it is idle. After this time it is probably starting up. */
export const SLOW_AFTER_MS = 3000;

export type SessionState =
    | { status: "connecting" }
    | { status: "waking" }
    | { status: "ready" }
    | { status: "failed"; message: string };

/** Connects to the API when the app opens and reports how that is going. */
export function useSession() {
    const [state, setState] = useState<SessionState>({ status: "connecting" });
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        let active = true;
        const slowTimer = setTimeout(() => setState({ status: "waking" }), SLOW_AFTER_MS);

        ensureSession()
            .then(
                (): SessionState => ({ status: "ready" }),
                (error: unknown): SessionState => ({
                    status: "failed",
                    message:
                        error instanceof ApiError
                            ? error.message
                            : "Something went wrong. Please try again.",
                }),
            )
            .then((result) => {
                clearTimeout(slowTimer);
                if (active) setState(result);
            });

        return () => {
            active = false;
            clearTimeout(slowTimer);
        };
    }, [attempt]);

    const retry = useCallback(() => {
        setState({ status: "connecting" });
        setAttempt((count) => count + 1);
    }, []);

    return { state, retry };
}
