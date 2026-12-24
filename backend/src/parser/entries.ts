import { findDates, type DateMatch, type Period } from "./dates.js";
import type { PageLine } from "./layout.js";
import { isBullet, stripBullet } from "./text.js";
import { looksLikeLocation, looksLikeSchool } from "./vocabulary.js";

export type EntryKind = "experience" | "education" | "projects";

export interface RawEntry extends Period {
    /** Text from the heading lines, split at separators, without dates. */
    fields: string[];
    /** Bullets and paragraphs. */
    body: string[];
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

    return blocks.map(toEntry);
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
    if (LABEL.test(row.line.text) || row.line.text.length > MAX_HEADER_LENGTH) return false;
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
    return rows.flatMap(rowFields).filter((field) => !looksLikeLocation(field)).length;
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
        pulled.unshift(last);
        source.pop();
        if (last.line.gapBefore || countFields([...pulled, dateRow]) >= 2) break;
    }
    return pulled;
}

function isShort({ line }: Row): boolean {
    return line.text.length <= 90 && !/[.;:,]$/.test(line.text) && !LABEL.test(line.text);
}

function rowFields(row: Row): string[] {
    const text = row.dates ? row.dates.rest : row.line.parts.join("\t");
    return stripBullet(text)
        .split(/\t|\s+[|•·–—-]\s+|\s*\|\s*|\s+@\s+|\s+(?:at|tại)\s+/)
        .map((field) => field.replace(/^[\s,–—-]+|[\s,–—-]+$/g, ""))
        .filter(Boolean);
}

function toEntry({ header, body }: Block): RawEntry {
    const dates = header.find((row) => row.dates)?.dates;
    return {
        fields: header.flatMap(rowFields),
        startDate: dates?.startDate ?? "",
        endDate: dates?.endDate ?? "",
        isCurrent: dates?.isCurrent ?? false,
        body: bodyText(body),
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
