import type { ReactNode } from "react";
import type { SectionName } from "../api/cv-types";

interface SectionProps {
    /** The form that edits this part. The preview uses it to scroll here. */
    name: SectionName;
    title: string;
    children: ReactNode;
}

/** A heading with a line below it. */
export function Section({ name, title, children }: SectionProps) {
    return (
        <section data-section={name} className="mt-[1em]">
            {title && (
                <h3 className="mb-[0.4em] border-b border-cv-accent text-[1.2em] font-bold text-cv-accent">
                    {title}
                </h3>
            )}
            {children}
        </section>
    );
}

interface EntryProps {
    title: string;
    date: string;
    subtitle: string;
    lines: string[];
}

/** Bold title on the left, date on the right, then a muted second line. */
export function Entry({ title, date, subtitle, lines }: EntryProps) {
    return (
        <div className="mb-[0.6em]">
            <div className="flex justify-between gap-[1.5em]">
                <h4 className="min-w-0 font-bold">{title}</h4>
                {date && <p className="shrink-0 text-cv-muted">{date}</p>}
            </div>
            {subtitle && <p className="text-cv-muted">{subtitle}</p>}
            <Bullets lines={lines} />
        </div>
    );
}

export function Bullets({ lines }: { lines: string[] }) {
    if (lines.length === 0) return null;
    return (
        <ul className="list-disc pl-[1.2em]">
            {lines.map((line, index) => (
                <li key={index}>{line}</li>
            ))}
        </ul>
    );
}
