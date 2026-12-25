import { messageOf } from "../api/client";

export type SaveStatus =
    { step: "saved" } | { step: "saving" } | { step: "failed"; message: string };

interface Options<Value, Result> {
    save: (value: Value) => Promise<Result>;
    /** Receives the answer to the newest value only. */
    onSaved: (result: Result) => void;
    onStatus: (status: SaveStatus) => void;
}

export const SAVE_DELAY_MS = 800;

/**
 * Saves the latest value shortly after the last change.
 * Only one save runs at a time. Two at once could arrive in the wrong order and lose an edit.
 */
export function createAutosave<Value, Result>({ save, onSaved, onStatus }: Options<Value, Result>) {
    /** The newest value that is not saved yet. An object, so that any value can be waiting. */
    let waiting: { value: Value } | undefined;
    let running: Promise<void> | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;

    async function saveOnce({ value }: { value: Value }) {
        waiting = undefined;
        onStatus({ step: "saving" });
        try {
            const result = await save(value);
            // With a newer change waiting, this answer is already out of date.
            if (!waiting) {
                onSaved(result);
                onStatus({ step: "saved" });
            }
        } catch (error) {
            // Keep the value for the next attempt, unless there is a newer one.
            waiting ??= { value };
            onStatus({ step: "failed", message: messageOf(error) });
        } finally {
            running = undefined;
        }
    }

    /** Saves now. Resolves to true when nothing is left to save. */
    async function flush(): Promise<boolean> {
        clearTimeout(timer);
        while (running) await running;
        if (waiting) {
            running = saveOnce(waiting);
            await running;
        }
        return waiting === undefined;
    }

    return {
        change(value: Value) {
            waiting = { value };
            onStatus({ step: "saving" });
            clearTimeout(timer);
            timer = setTimeout(() => void flush(), SAVE_DELAY_MS);
        },
        flush,
        /** Forgets what is waiting, for a CV that no longer exists. */
        discard() {
            clearTimeout(timer);
            waiting = undefined;
        },
        hasUnsaved: () => waiting !== undefined || running !== undefined,
    };
}
