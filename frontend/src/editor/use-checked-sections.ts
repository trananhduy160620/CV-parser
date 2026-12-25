import { useState } from "react";
import type { SectionName } from "../api/cv-types";

const keyOf = (cvId: string) => `checked-sections:${cvId}`;

/** Remembers, in this browser, which sections the visitor has looked at after parsing. */
export function useCheckedSections(cvId: string) {
    const [checked, setChecked] = useState<SectionName[]>(() => {
        try {
            const stored: unknown = JSON.parse(localStorage.getItem(keyOf(cvId)) ?? "[]");
            return Array.isArray(stored) ? (stored as SectionName[]) : [];
        } catch {
            return []; // Storage can be blocked. The marks then last until the page is closed.
        }
    });

    function markChecked(name: SectionName) {
        if (checked.includes(name)) return;
        const next = [...checked, name];
        setChecked(next);
        try {
            localStorage.setItem(keyOf(cvId), JSON.stringify(next));
        } catch {
            // See above.
        }
    }

    return { checked, markChecked };
}
