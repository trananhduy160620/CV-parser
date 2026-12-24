import type { SectionName } from "../cv/cv.schema.js";
import { matchHeading, type HeadingKind } from "./headings.js";
import type { Column, PageLine } from "./layout.js";
import { isBullet } from "./text.js";

export interface SplitCv {
    /** Everything before the first heading: name, contact details and sometimes a summary. */
    header: PageLine[];
    sections: Record<Exclude<SectionName, "contact">, PageLine[]>;
    /** Contact lines that have their own heading. */
    contact: PageLine[];
    other: { title: string; lines: PageLine[] }[];
}

/** Assigns every line to a section by walking through the headings. */
export function splitSections(lines: PageLine[]): SplitCv {
    const result: SplitCv = {
        header: [],
        contact: [],
        sections: { summary: [], experience: [], education: [], skills: [], projects: [] },
        other: [],
    };

    // Each column continues its own section. A right column that starts without a heading is
    // part of the page header, not of the last section in the left column.
    const current: Record<Column, PageLine[]> = {
        full: result.header,
        left: result.header,
        right: result.header,
    };

    const open = (kind: HeadingKind, title: string): PageLine[] => {
        if (kind === "contact") return result.contact;
        if (kind !== "other") return result.sections[kind];
        const section = { title, lines: [] };
        result.other.push(section);
        return section.lines;
    };

    const headingStyles = lines.filter(isKnownHeading);
    let skillsTitle: PageLine | undefined;

    for (const line of lines) {
        // "EXPERIENCE     Developer, ABC" when titles stand beside the text.
        const title = line.parts[0] ?? "";
        // "Languages" in smaller text below "SKILLS" is a group of skills, not a section.
        const isSkillGroup =
            skillsTitle !== undefined &&
            current[line.column] === result.sections.skills &&
            matchHeading(title) === "other" &&
            line.size < skillsTitle.size - 0.5;
        const kind = isSkillGroup
            ? undefined
            : isKnownHeading(line)
              ? matchHeading(title)
              : looksLikeHeading(line, headingStyles)
                ? "other"
                : undefined;

        if (!kind) {
            current[line.column].push(line);
            continue;
        }

        if (kind === "skills") skillsTitle = line;
        const section = open(kind, title.replace(/:$/, ""));
        if (line.column === "full") current.left = current.right = section;
        current[line.column] = section;
        current.full = section;

        const rest = line.parts.slice(1);
        if (rest.length > 0) {
            const partX = line.partX.slice(1);
            const partBold = line.partBold.slice(1);
            section.push({
                ...line,
                parts: rest,
                partX,
                partBold,
                x: partX[0]!,
                text: rest.join(" "),
                bold: false,
                startsBold: false,
            });
        }
    }
    return result;
}

function isKnownHeading(line: PageLine): boolean {
    const title = line.parts[0] ?? "";
    if (!matchHeading(title)) return false;
    // "Projects:" in plain text is a label inside an entry, not a section title.
    return !title.endsWith(":") || line.bold || isUpperCase(title);
}

/** An unknown title, such as "MILITARY SERVICE", that is styled exactly like the known ones. */
function looksLikeHeading(line: PageLine, known: PageLine[]): boolean {
    if (known.length < 2 || line.parts.length > 1) return false;
    if (/[\d@,.|]/.test(line.text) || isBullet(line.text) || line.text.split(" ").length > 5)
        return false;
    // Without capitals the style is too close to that of a company or project name.
    if (!isUpperCase(line.text) || !line.gapBefore) return false;
    return known.every(
        (heading) =>
            Math.abs(heading.size - line.size) < 0.2 &&
            heading.bold === line.bold &&
            isUpperCase(heading.text),
    );
}

function isUpperCase(text: string): boolean {
    return /\p{Lu}/u.test(text) && text === text.toUpperCase();
}
