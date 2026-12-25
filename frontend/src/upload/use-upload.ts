import { useEffect, useRef, useState } from "react";
import { messageOf } from "../api/client";
import { uploadCv } from "../api/cvs";
import { ensureSession } from "../api/session";
import { findFileProblem } from "./file";

export type BusyState =
    | { step: "connecting"; file: File }
    /** `share` goes from 0 to 1. */
    | { step: "sending"; file: File; share: number }
    | { step: "reading"; file: File };

export type UploadState = { step: "idle" } | BusyState | { step: "failed"; message: string };

export const isBusy = (state: UploadState): state is BusyState => "file" in state;

/** Checks and sends one PDF. `onDone` receives the id of the saved CV. */
export function useUpload(onDone: (id: string) => void) {
    const [state, setState] = useState<UploadState>({ step: "idle" });
    const running = useRef<AbortController>(undefined);

    // Leaving the page stops the upload, or it would open the editor from somewhere else.
    useEffect(() => () => running.current?.abort(), []);

    async function start(files: File[]) {
        const [file] = files;
        if (!file) return;

        const problem = files.length > 1 ? "Choose one file at a time." : findFileProblem(file);
        if (problem) {
            setState({ step: "failed", message: problem });
            return;
        }

        const controller = new AbortController();
        running.current = controller;
        const { signal } = controller;
        setState({ step: "connecting", file });

        try {
            // The server may still be starting up when the visitor chooses a file.
            await ensureSession();
            signal.throwIfAborted();
            setState({ step: "sending", file, share: 0 });
            const { id } = await uploadCv(file, {
                signal,
                onProgress: (share) =>
                    setState(
                        share < 1 ? { step: "sending", file, share } : { step: "reading", file },
                    ),
            });
            onDone(id);
        } catch (error) {
            if (!signal.aborted) setState({ step: "failed", message: messageOf(error) });
        }
    }

    function cancel() {
        running.current?.abort();
        setState({ step: "idle" });
    }

    return { state, start, cancel };
}
