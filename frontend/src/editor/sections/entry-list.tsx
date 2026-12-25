import { useState, type ReactNode } from "react";
import { Button } from "../../ui/button";

interface Props<Entry> {
    entries: Entry[];
    onChange: (entries: Entry[]) => void;
    /** What one entry is called, such as "job". */
    noun: string;
    /** Names one entry, such as "Developer". May be empty. */
    titleOf: (entry: Entry) => string;
    create: (id: string) => Entry;
    /** The fields of one entry. `update` changes only the given ones. */
    children: (entry: Entry, update: (changes: Partial<Entry>) => void, index: number) => ReactNode;
}

/** Adds, removes and reorders entries. Every section with several entries uses it. */
export function EntryList<Entry extends { id: string }>({
    entries,
    onChange,
    noun,
    titleOf,
    create,
    children,
}: Props<Entry>) {
    const [removed, setRemoved] = useState<{ entry: Entry; index: number }>();

    const update = (index: number, changes: Partial<Entry>) =>
        onChange(entries.map((entry, i) => (i === index ? { ...entry, ...changes } : entry)));

    function move(index: number, to: number) {
        const next = [...entries];
        next.splice(to, 0, ...next.splice(index, 1));
        onChange(next);
    }

    function remove(entry: Entry, index: number) {
        setRemoved({ entry, index });
        onChange(entries.filter(({ id }) => id !== entry.id));
    }

    function undo() {
        if (!removed) return;
        onChange(entries.toSpliced(removed.index, 0, removed.entry));
        setRemoved(undefined);
    }

    return (
        <div className="space-y-4">
            {entries.length === 0 && (
                <p className="rounded-lg border border-dashed border-muted/60 p-6 text-center text-muted">
                    Nothing here yet. Add a {noun}, or leave this section out of your CV.
                </p>
            )}
            <ol className="space-y-4">
                {entries.map((entry, index) => {
                    const name = titleOf(entry).trim() || `New ${noun}`;
                    return (
                        <li key={entry.id} className="rounded-xl border border-line p-4">
                            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                                <h3 className="min-w-0 font-semibold break-words">{name}</h3>
                                <div className="flex">
                                    <Button
                                        look="quiet"
                                        aria-label={`Move ${name} up`}
                                        disabled={index === 0}
                                        onClick={() => move(index, index - 1)}
                                    >
                                        ↑
                                    </Button>
                                    <Button
                                        look="quiet"
                                        aria-label={`Move ${name} down`}
                                        disabled={index === entries.length - 1}
                                        onClick={() => move(index, index + 1)}
                                    >
                                        ↓
                                    </Button>
                                    <Button
                                        look="quiet"
                                        aria-label={`Remove ${name}`}
                                        onClick={() => remove(entry, index)}
                                    >
                                        Remove
                                    </Button>
                                </div>
                            </div>
                            {children(entry, (changes) => update(index, changes), index)}
                        </li>
                    );
                })}
            </ol>
            <div className="flex flex-wrap items-center gap-3">
                <Button onClick={() => onChange([...entries, create(crypto.randomUUID())])}>
                    Add a {noun}
                </Button>
                {removed && (
                    <p role="status" className="flex items-center gap-1 text-muted">
                        Removed {titleOf(removed.entry).trim() || `the ${noun}`}.
                        {/* The focused button is gone, so the focus moves to the way back. */}
                        <Button
                            key={removed.entry.id}
                            look="quiet"
                            className="underline"
                            autoFocus
                            onClick={undo}
                        >
                            Undo
                        </Button>
                    </p>
                )}
            </div>
        </div>
    );
}
