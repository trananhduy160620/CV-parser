import type { SessionState } from "../session/use-session";

interface Props {
    state: SessionState;
    onRetry: () => void;
}

/** Explains a slow or failed connection. It floats above the page, so the layout never jumps. */
export function SessionNotice({ state, onRetry }: Props) {
    return (
        // The live region is always present, or screen readers miss the first message.
        <div
            role="status"
            className="pointer-events-none fixed inset-x-4 bottom-4 z-10 flex justify-center"
        >
            {state.status === "waking" && (
                <p className="pointer-events-auto rounded-lg bg-ink px-4 py-3 text-white shadow-lg">
                    Waking up the server. This can take up to a minute.
                </p>
            )}
            {state.status === "failed" && (
                <div className="pointer-events-auto flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border border-danger bg-white px-4 py-3 shadow-lg">
                    <p className="text-danger">{state.message}</p>
                    <button
                        type="button"
                        onClick={onRetry}
                        className="min-h-11 rounded-md bg-accent px-4 font-medium text-white hover:bg-accent-strong"
                    >
                        Try again
                    </button>
                </div>
            )}
        </div>
    );
}
