import { useCallback, useEffect, useState } from "react";
import { ApiError, messageOf } from "../api/client";
import { exportCv } from "../api/cvs";
import type { Language } from "../preview/labels";

export type PdfState =
    | { status: "loading" }
    | { status: "ready"; url: string }
    | { status: "failed"; message: string; canRetry: boolean };

/** Asks the API for the PDF, and again when the language changes. */
export function usePdf(id: string, lang: Language) {
    const [attempt, setAttempt] = useState(0);
    // Remembers which request the result belongs to, so an old PDF is never shown for a new choice.
    const wanted = `${id} ${lang} ${attempt}`;
    const [result, setResult] = useState<{ for: string; state: PdfState }>();

    useEffect(() => {
        const controller = new AbortController();
        let url: string | undefined;
        const show = (state: PdfState) => {
            if (!controller.signal.aborted) setResult({ for: wanted, state });
        };
        exportCv(id, lang, controller.signal).then(
            (pdf) => {
                if (controller.signal.aborted) return;
                url = URL.createObjectURL(pdf);
                show({ status: "ready", url });
            },
            (error: unknown) =>
                show({
                    status: "failed",
                    message: messageOf(error),
                    // The same content would be refused again.
                    canRetry: !(error instanceof ApiError && error.status === 422),
                }),
        );
        return () => {
            controller.abort();
            if (url) URL.revokeObjectURL(url); // Frees the memory of the file
        };
    }, [id, lang, wanted]);

    const retry = useCallback(() => setAttempt((count) => count + 1), []);
    const state: PdfState = result?.for === wanted ? result.state : { status: "loading" };
    return { state, retry };
}
