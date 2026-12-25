import { useEffect, useRef } from "react";
import type { CvContent, SectionName } from "../api/cv-types";
import { CvPreview } from "./cv-preview";

const SPACE_ABOVE = 40;

interface Props {
    content: CvContent;
    /** The section that is being edited. */
    current: SectionName;
}

/** The sheet of paper. On a wide screen it stays in view and scrolls on its own. */
export function PreviewPanel({ content, current }: Props) {
    const panel = useRef<HTMLElement>(null);

    // Show the part that the visitor is about to edit.
    useEffect(() => {
        const box = panel.current;
        const part = box?.querySelector(`[data-section="${current}"]`);
        if (!box || !part) return;
        // Not scrollIntoView, because that would also move the page.
        const distance = part.getBoundingClientRect().top - box.getBoundingClientRect().top;
        box.scrollTop += distance - SPACE_ABOVE;
    }, [current]);

    return (
        <section
            ref={panel}
            aria-label="Preview"
            tabIndex={0} // So that the arrow keys can scroll it
            className="mx-auto max-w-3xl rounded-sm border border-line bg-white p-5 shadow-md sm:p-10 xl:sticky xl:top-6 xl:max-h-[calc(100dvh-3rem)] xl:overflow-y-auto xl:p-8"
        >
            <CvPreview content={content} />
        </section>
    );
}
