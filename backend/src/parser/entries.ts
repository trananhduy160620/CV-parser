import { findDates, type DateMatch, type Period } from "./dates.js";
import type { PageLine } from "./layout.js";
import { isBullet, stripBullet } from "./text.js";
import { looksLikeDegree, looksLikeLocation, looksLikeSchool } from "./vocabulary.js";

export type EntryKind = "experience" | "education" | "projects";

export interface RawEntry extends Period {
    /** Text from the heading lines, split at separators, without dates. */
    fields: string[];
    /** Bullets and paragraphs. */
    body: string[];
    /** Targets of the clickable links in the entry. */
    links: string[];
}

interface Row {
    line: PageLine;
    type: "item" | "plain";
    dates: DateMatch | undefined;
}

interface Block {
    header: Row[];
    body: Row[];
}

const LABEL = /^[^:]{2,40}:(\s|$)/;
const MAX_HEADER_LENGTH = 110;
/** For a bold name with a list behind it, such as the tools used in a project. */
const MAX_NAMED_HEADER_LENGTH = 160;

/**
 * Splits the lines of a section into entries. A CV has no markers for where a job starts,
 * so this looks for heading lines (a date, bold or larger text) and treats what follows,
 * up to the next heading, as the body.
 */
export function splitEntries(lines: PageLine[], kind: EntryKind): RawEntry[] {
    const rows = classify(lines);
    const bodySize = mostCommonSize(lines);
    const hasItems = rows.some((row) => row.type === "item");
    const blocks: Block[] = [];

    rows.forEach((row, index) => {
        const block = blocks.at(-1);
        const previous = rows[index - 1];
        const inHeader = block !== undefined && block.body.length === 0;

        if (row.type === "plain" && isStrongHeading(row, bodySize, kind)) {
            if (inHeader && belongsToHeader(block, row, kind)) {
                block.header.push(row);
            } else {
                const pulled = row.dates && block ? pullHeadingLines(block, row) : [];
                blocks.push({ header: [...pulled, row], body: [] });
            }
            return;
        }

        const next = rows[index + 1];
        const startsAfterItems =
            row.type === "plain" &&
            hasItems &&
            previous !== undefined &&
            previous.type !== "plain" &&
            isShort(row) &&
            (next?.type === "item" || next?.dates !== undefined);
        if (!block || startsAfterItems) {
            blocks.push({ header: [row], body: [] });
            return;
        }

        if (inHeader && row.type === "plain" && isShort(row) && acceptsPlainLine(block, kind)) {
            block.header.push(row);
        } else {
            block.body.push(row);
        }
    });

    return blocks.map((block) => toEntry(block, kind));
}

/** List items have a bullet, or are indented when the PDF draws its bullets as shapes. */
function classify(lines: PageLine[]): Row[] {
    const left = findTextEdge(lines);
    return lines.map((line) => {
        const dates = isBullet(line.text) ? undefined : headingDates(line);
        const isIndented = line.x > left + 5 && !line.bold && !dates;
        return { line, type: isBullet(line.text) || isIndented ? "item" : "plain", dates };
    });
}

/** Left edge of the headings. Dates in a column of their own on the left do not count. */
function findTextEdge(lines: PageLine[]): number {
    const besideDates = lines
        .filter(({ parts }) => parts.length > 1 && findDates(parts[0]!)?.rest === "")
        .map(({ partX }) => partX[1]!);
    return Math.min(...(besideDates.length > 0 ? besideDates : lines.map(({ x }) => x)));
}

/** Dates count only in short heading-like lines, not in the middle of a sentence. */
function headingDates(line: PageLine): DateMatch | undefined {
    if (line.text.length > MAX_HEADER_LENGTH || LABEL.test(line.text.replace(/^\s*\d/, ""))) {
        return undefined;
    }
    const dates = findDates(line.parts.join("\t"));
    if (!dates) return undefined;
    if (dates.isRange) return dates;
    // A single date must stand at the start or end of the line.
    return dates.rest.includes("\t") && !line.parts.some((part) => findDates(part)?.rest === "")
        ? undefined
        : dates;
}

function isStrongHeading(row: Row, bodySize: number, kind: EntryKind): boolean {
    if (row.dates) return true;
    const { text, startsBold, gapBefore } = row.line;
    if (LABEL.test(text)) return false;
    if (startsBold && gapBefore && text.length <= MAX_NAMED_HEADER_LENGTH && !/[.;:,]$/.test(text))
        return true;
    if (text.length > MAX_HEADER_LENGTH) return false;
    if (kind === "education" && looksLikeSchool(row.line.text)) return true;
    return row.line.bold || row.line.size > bodySize * 1.04;
}

function belongsToHeader(block: Block, row: Row, kind: EntryKind): boolean {
    if (row.dates && block.header.some((other) => other.dates)) return false;
    if (kind === "education" && looksLikeSchool(row.line.text)) {
        return !block.header.some((other) => looksLikeSchool(other.line.text));
    }
    // In a list of projects every bold line is a name of its own.
    return kind !== "projects" || row.dates !== undefined;
}

/** A job or degree needs two fields, such as title and company. A project needs only a name. */
function acceptsPlainLine(block: Block, kind: EntryKind): boolean {
    return kind !== "projects" && countFields(block.header) < 2;
}

function countFields(rows: Row[]): number {
    return rows.flatMap((row) => rowFields(row)).filter((field) => !looksLikeLocation(field))
        .length;
}

/**
 * Handles headings where the date comes last: "Developer", "FPT Software", "2020 - 2021".
 * The first lines were read as the end of the previous entry, so take them back.
 */
function pullHeadingLines(block: Block, dateRow: Row): Row[] {
    if (dateRow.line.gapBefore || countFields([dateRow]) >= 2) return [];

    const source = block.body.length > 0 ? block.body : block.header;
    const dateIndex = source.findIndex((row) => row.dates);
    const pulled: Row[] = [];

    while (pulled.length < 2 && source.length > Math.max(dateIndex + 1, 0)) {
        const last = source.at(-1)!;
        if (last.type !== "plain" || !isShort(last)) break;
        // Below a bold degree with its own date, plain text belongs to the degree above.
        if (dateRow.line.bold && !last.line.bold) break;
        pulled.unshift(last);
        source.pop();
        if (last.line.gapBefore || countFields([...pulled, dateRow]) >= 2) break;
    }
    return pulled;
}

function isShort({ line }: Row): boolean {
    return line.text.length <= 90 && !/[.;:,]$/.test(line.text) && !LABEL.test(line.text);
}

const SEPARATOR = /\t|\s+[|•·–—-]\s+|\s*\|\s*|\s+@\s+|\s+(?:at|tại)\s+/;
/** "UNSW – School of Physics": a short name in front of the school. */
const SCHOOL_PREFIX = /^([A-Z][A-Z-]{2,9})\s+[–—-]\s+(.+)$/;

function rowFields(row: Row, kind?: EntryKind): string[] {
    const text = stripBullet(row.dates ? row.dates.rest : row.line.parts.join("\t"));
    // "Shop App – Online Store | React · Node.js": the bar is the main separator.
    const separator = kind === "projects" && text.includes("|") ? /\t|\s*\|\s*/ : SEPARATOR;
    return text
        .split(kind === "education" ? /\t|\s+[|•·]\s+|\s*\|\s*/ : separator)
        .flatMap((field) => {
            const [, prefix = "", school = ""] = SCHOOL_PREFIX.exec(field) ?? [];
            const isOneName = looksLikeSchool(school) && !looksLikeDegree(prefix);
            return kind === "education" && !isOneName ? field.split(SEPARATOR) : [field];
        })
        .map((field) => field.replace(/^[\s,–—-]+|[\s,–—-]+$/g, ""))
        .filter(Boolean);
}

function toEntry({ header, body }: Block, kind: EntryKind): RawEntry {
    const dates = header.find((row) => row.dates)?.dates;
    return {
        fields: header.flatMap((row) => rowFields(row, kind)),
        startDate: dates?.startDate ?? "",
        endDate: dates?.endDate ?? "",
        isCurrent: dates?.isCurrent ?? false,
        body: bodyText(body),
        links: [...new Set([...header, ...body].flatMap((row) => row.line.links))],
    };
}

const bodyText = (rows: Row[]) => rows.map((row) => stripBullet(row.line.text)).filter(Boolean);

function mostCommonSize(lines: PageLine[]): number {
    const counts = new Map<number, number>();
    for (const { size, text } of lines) {
        const rounded = Math.round(size * 10) / 10;
        counts.set(rounded, (counts.get(rounded) ?? 0) + text.length);
    }
    return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0;
}
