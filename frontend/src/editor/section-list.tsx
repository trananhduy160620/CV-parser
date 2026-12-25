import type { SectionName } from "../api/cv-types";
import { SECTIONS } from "./content";

export type Mark = "check" | "empty" | undefined;

interface Props {
    current: SectionName;
    onSelect: (name: SectionName) => void;
    markOf: (name: SectionName) => Mark;
}

/** Beside the form on a wide screen, above it on a phone. */
export function SectionList({ current, onSelect, markOf }: Props) {
    return (
        <nav aria-label="Sections">
            <ul className="grid grid-cols-2 gap-1 md:grid-cols-1">
                {SECTIONS.map(({ name, label }) => {
                    const mark = markOf(name);
                    const isCurrent = name === current;
                    return (
                        <li key={name}>
                            <button
                                type="button"
                                aria-current={isCurrent ? "true" : undefined}
                                onClick={() => onSelect(name)}
                                className={`flex min-h-11 w-full items-center justify-between gap-2 rounded-md px-2 py-2 text-left sm:px-3 ${
                                    isCurrent
                                        ? "bg-accent font-semibold text-white"
                                        : "hover:bg-line/60"
                                }`}
                            >
                                <span className="min-w-0">{label}</span>
                                {mark && (
                                    <span
                                        className={`shrink-0 rounded px-1.5 py-0.5 text-xs font-medium ${
                                            mark === "check"
                                                ? "bg-warning-soft text-warning"
                                                : "bg-line text-muted"
                                        }`}
                                    >
                                        {mark === "check" ? "Check" : "Empty"}
                                    </span>
                                )}
                            </button>
                        </li>
                    );
                })}
            </ul>
        </nav>
    );
}
