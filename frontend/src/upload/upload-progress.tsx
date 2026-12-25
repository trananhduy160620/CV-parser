import { useEffect, useRef, useState } from "react";
import { Button } from "../ui/button";
import { formatFileSize } from "./file";
import type { BusyState } from "./use-upload";

const TEXTS = {
    connecting: {
        title: "Connecting to the server",
        hint: "It sleeps when nobody uses it. Waking it up can take a minute.",
    },
    sending: { title: "Uploading your CV", hint: "Keep this page open." },
    reading: {
        title: "Reading your CV",
        hint: "This usually takes 10 to 30 seconds. The editor opens by itself.",
    },
};
const STILL_READING = "Still working on it. Some CVs take up to a minute.";
const LONG_WAIT_SECONDS = 30;

interface Props {
    state: BusyState;
    onCancel: () => void;
}

/** Shows that something is happening, what it is, and what comes next. */
export function UploadProgress({ state, onCancel }: Props) {
    const { file, step } = state;
    const { title, hint } = TEXTS[step];
    const seconds = useSeconds();
    const heading = useRef<HTMLHeadingElement>(null);

    // The file button is gone, so move the focus here. Screen readers then read the title.
    useEffect(() => heading.current?.focus(), []);

    // Also visible to someone who waits in another tab.
    useEffect(() => {
        const before = document.title;
        document.title = `${title}…`;
        return () => {
            document.title = before;
        };
    }, [title]);

    return (
        <div className="w-full max-w-md">
            <Spinner className="mx-auto size-12 text-accent" />
            <h2
                ref={heading}
                tabIndex={-1}
                role="status"
                className="mt-4 text-xl font-semibold outline-none"
            >
                {title}
            </h2>
            <p className="mt-1 min-h-12 text-balance text-muted">
                {step === "reading" && seconds >= LONG_WAIT_SECONDS ? STILL_READING : hint}
            </p>

            <Bar label={title} share={step === "sending" ? state.share : undefined} />
            <div className="mt-2 flex justify-between gap-4 text-sm text-muted">
                <span className="min-w-0 truncate">
                    {file.name} ({formatFileSize(file.size)})
                </span>
                {/* Proof that the page is not frozen. Reading it out every second would annoy. */}
                <span aria-hidden="true" className="shrink-0 tabular-nums">
                    {step === "sending" ? `${Math.round(state.share * 100)}%` : `${seconds} s`}
                </span>
            </div>

            <Stages isSent={step === "reading"} />
            {/* Once the file has arrived, the server finishes and saves it anyway. */}
            <Button
                look="quiet"
                className={`mt-2 ${step === "reading" ? "invisible" : ""}`}
                onClick={onCancel}
            >
                Cancel
            </Button>
        </div>
    );
}

/** Seconds since the upload began. */
function useSeconds() {
    const [start] = useState(() => Date.now());
    const [seconds, setSeconds] = useState(0);
    useEffect(() => {
        const timer = setInterval(() => setSeconds(Math.floor((Date.now() - start) / 1000)), 1000);
        return () => clearInterval(timer);
    }, [start]);
    return seconds;
}

/** Without a share it keeps moving, because nobody knows how long the server needs. */
function Bar({ label, share }: { label: string; share: number | undefined }) {
    const percent = share === undefined ? undefined : Math.round(share * 100);
    return (
        <div
            role="progressbar"
            aria-label={label}
            aria-valuenow={percent}
            className="mt-4 h-2.5 overflow-hidden rounded-full bg-line"
        >
            {percent === undefined ? (
                <div className="h-full w-2/5 rounded-full bg-accent motion-safe:animate-slide motion-reduce:w-full motion-reduce:opacity-50" />
            ) : (
                <div
                    className="h-full min-w-2.5 rounded-full bg-accent transition-[width]"
                    style={{ width: `${percent}%` }}
                />
            )}
        </div>
    );
}

function Stages({ isSent }: { isSent: boolean }) {
    const stages = [
        { name: "Upload", status: isSent ? "done" : "now" },
        { name: "Read", status: isSent ? "now" : "next" },
        { name: "Edit", status: "next" },
    ];
    return (
        <ol aria-label="Upload steps" className="mt-5 flex justify-center gap-5 text-sm">
            {stages.map(({ name, status }) => (
                <li
                    key={name}
                    aria-current={status === "now" ? "step" : undefined}
                    className={`flex items-center gap-1.5 ${
                        status === "now" ? "font-semibold" : "text-muted"
                    }`}
                >
                    <span
                        aria-hidden="true"
                        className={`grid size-5 place-items-center rounded-full text-xs ${
                            status === "done"
                                ? "bg-accent text-white"
                                : `border-2 ${status === "now" ? "border-accent" : "border-muted/40"}`
                        }`}
                    >
                        {status === "done" && "✓"}
                    </span>
                    {name}
                    {status === "done" && <span className="sr-only"> (done)</span>}
                </li>
            ))}
        </ol>
    );
}

function Spinner({ className }: { className: string }) {
    return (
        <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            className={`motion-safe:animate-spin ${className}`}
        >
            <circle cx="12" cy="12" r="10" opacity="0.2" />
            <path d="M22 12a10 10 0 0 0-10-10" strokeLinecap="round" />
        </svg>
    );
}
