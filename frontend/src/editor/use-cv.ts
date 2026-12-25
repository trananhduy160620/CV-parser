import { useCallback, useEffect, useState } from "react";
import { ApiError, messageOf } from "../api/client";
import { getCv } from "../api/cvs";
import type { Cv } from "../api/cv-types";

export type CvState =
    | { status: "loading" }
    | { status: "ready"; cv: Cv }
    | { status: "missing" }
    | { status: "failed"; message: string };

/** 400 means that the address holds no valid id, which is the same to the visitor. */
const isMissing = (error: unknown) =>
    error instanceof ApiError && (error.status === 404 || error.status === 400);

/** Loads one CV as soon as the visitor has a session. */
export function useCv(id: string, isConnected: boolean) {
    const [state, setState] = useState<CvState>({ status: "loading" });
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        if (!isConnected) return;
        let active = true;
        getCv(id).then(
            (cv) => active && setState({ status: "ready", cv }),
            (error: unknown) =>
                active &&
                setState(
                    isMissing(error)
                        ? { status: "missing" }
                        : { status: "failed", message: messageOf(error) },
                ),
        );
        return () => {
            active = false;
        };
    }, [id, isConnected, attempt]);

    const retry = useCallback(() => {
        setState({ status: "loading" });
        setAttempt((count) => count + 1);
    }, []);

    return { state, retry };
}
