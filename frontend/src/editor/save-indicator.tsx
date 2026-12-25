import { Button } from "../ui/button";
import type { SaveStatus } from "./autosave";

export function SaveIndicator({ status, onRetry }: { status: SaveStatus; onRetry: () => void }) {
    return (
        <div role="status" className="flex min-h-11 flex-wrap items-center gap-2 text-sm">
            {status.step === "saved" && <span className="text-accent-strong">✓ Saved</span>}
            {status.step === "saving" && <span className="text-muted">Saving…</span>}
            {status.step === "failed" && (
                <>
                    <span className="text-danger">Not saved. {status.message}</span>
                    <Button onClick={onRetry}>Try again</Button>
                </>
            )}
        </div>
    );
}
