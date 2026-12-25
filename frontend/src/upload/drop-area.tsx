import { useEffect, useRef, useState, type DragEvent } from "react";
import { UploadProgress } from "./upload-progress";
import { isBusy, type UploadState } from "./use-upload";

interface Props {
    state: UploadState;
    onFiles: (files: File[]) => void;
    onCancel: () => void;
}

/** A file button that also accepts dropped files. While it is busy, it shows the progress. */
export function DropArea({ state, onFiles, onCancel }: Props) {
    const [isOver, setIsOver] = useState(false);
    const input = useRef<HTMLInputElement>(null);
    const busy = isBusy(state);
    const wasBusy = useRef(false);

    // Without this, a PDF dropped beside the area replaces the app with the PDF.
    useEffect(() => {
        const stop = (event: Event) => event.preventDefault();
        window.addEventListener("dragover", stop);
        window.addEventListener("drop", stop);
        return () => {
            window.removeEventListener("dragover", stop);
            window.removeEventListener("drop", stop);
        };
    }, []);

    // The button was gone during the upload, so give keyboard users their place back.
    useEffect(() => {
        if (state.step === "failed" || wasBusy.current) input.current?.focus();
        wasBusy.current = isBusy(state);
    }, [state]);

    function handleDrop(event: DragEvent) {
        setIsOver(false);
        if (!busy) onFiles([...event.dataTransfer.files]);
    }

    return (
        <div>
            <div
                data-testid="drop-area"
                onDragOver={() => setIsOver(true)}
                onDragLeave={() => setIsOver(false)}
                onDrop={handleDrop}
                className={`grid min-h-88 grid-cols-1 place-items-center rounded-2xl border-2 p-6 text-center ${
                    busy
                        ? "border-accent bg-white shadow-md"
                        : isOver
                          ? "border-dashed border-accent bg-accent/10"
                          : "border-dashed border-muted/60 bg-white"
                }`}
            >
                {busy ? (
                    <UploadProgress state={state} onCancel={onCancel} />
                ) : (
                    <div>
                        <p className="hidden text-lg font-medium sm:block">
                            Drop your PDF here, or
                        </p>
                        <label className="mt-4 inline-flex min-h-12 cursor-pointer items-center rounded-lg bg-accent px-6 font-semibold text-white outline-offset-2 hover:bg-accent-strong has-focus-visible:outline-3 has-focus-visible:outline-accent">
                            Choose a PDF
                            <input
                                ref={input}
                                type="file"
                                accept="application/pdf,.pdf"
                                aria-describedby="upload-hint"
                                className="sr-only"
                                onChange={(event) => {
                                    const files = [...(event.target.files ?? [])];
                                    // Otherwise choosing the same file again does nothing.
                                    event.target.value = "";
                                    onFiles(files);
                                }}
                            />
                        </label>
                        <p id="upload-hint" className="mt-4 text-sm text-muted">
                            Up to 5 MB. The text must be selectable, so a scan will not work.
                        </p>
                    </div>
                )}
            </div>
            {/* The space is reserved, so a message does not push the page down. */}
            <div
                role="alert"
                className="min-h-24 pt-3 text-center sm:min-h-16 font-medium text-danger"
            >
                {state.step === "failed" && state.message}
            </div>
        </div>
    );
}
