import { formatFileSize } from "./file";
import type { UploadState } from "./use-upload";

interface Props {
    state: Extract<UploadState, { step: "sending" | "reading" }>;
}

export function UploadProgress({ state }: Props) {
    const { file } = state;
    const isReading = state.step === "reading";
    const percent = isReading ? 100 : Math.round(state.share * 100);
    const title = isReading ? "Reading your CV" : "Uploading";

    return (
        <div className="w-full max-w-sm">
            <p className="font-medium break-words">{file.name}</p>
            <p className="text-sm text-muted">{formatFileSize(file.size)}</p>
            <div
                role="progressbar"
                aria-label={title}
                // No value means "busy, but nobody knows for how long".
                aria-valuenow={isReading ? undefined : percent}
                className="mt-4 h-2 overflow-hidden rounded-full bg-line"
            >
                <div
                    className={`h-full rounded-full bg-accent transition-[width] ${
                        isReading ? "motion-safe:animate-pulse" : ""
                    }`}
                    style={{ width: `${percent}%` }}
                />
            </div>
            <div className="mt-3 text-sm">
                <p role="status" className="font-medium">
                    {title}
                </p>
                <p className="text-muted">
                    {isReading
                        ? "Finding your sections. This can take up to a minute."
                        : `${percent}% sent`}
                </p>
            </div>
        </div>
    );
}
