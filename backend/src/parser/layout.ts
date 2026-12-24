import { matchHeading } from "./headings.js";

/** A piece of text with no wide gap in it. A row such as "Developer      2020" has two. */
export interface TextSegment {
    text: string;
    x: number;
    right: number;
    y: number;
    size: number;
    bold: boolean;
    /** True when at least the first word is bold: "**Shop App** | React, Node.js". */
    startsBold: boolean;
    /** Targets of the clickable links on this text. */
    links: string[];
}

export type Column = "full" | "left" | "right";

export interface PageLine {
    text: string;
    /** The line split at wide gaps. */
    parts: string[];
    /** Left edge of each part. */
    partX: number[];
    partBold: boolean[];
    x: number;
    right: number;
    size: number;
    /** True when the first part is bold. */
    bold: boolean;
    /** True when at least the first word is bold. */
    startsBold: boolean;
    links: string[];
    /** True when there is more space above this line than normal line spacing. */
    gapBefore: boolean;
    column: Column;
}

/**
 * Puts the segments of one page into reading order. PDFs store text by position, so a
 * two-column page read row by row would mix the sidebar into the work experience.
 */
export function layoutPage(
    segments: TextSegment[],
    pageWidth: number,
    previousGutter?: number,
): { lines: PageLine[]; gutter: number | undefined } {
    const columns = findColumns(segments, pageWidth, previousGutter);
    if (!columns) return { lines: toLines(segments, "full"), gutter: undefined };

    const { gutter, top, bottom } = columns;
    const inside = segments.filter((s) => s.y <= top && s.y >= bottom);
    return {
        gutter,
        lines: [
            ...toLines(
                segments.filter((s) => s.y > top),
                "full",
            ),
            ...toLines(
                inside.filter((s) => s.x < gutter),
                "left",
            ),
            ...toLines(
                inside.filter((s) => s.x >= gutter),
                "right",
            ),
            ...toLines(
                segments.filter((s) => s.y < bottom),
                "full",
            ),
        ],
    };
}

interface Columns {
    gutter: number;
    top: number;
    bottom: number;
}

/**
 * Finds a vertical line that separates two columns. Right-aligned dates also leave an empty
 * strip in the middle of a page, so a column only counts when it contains a section heading
 * and its lines share a left edge.
 */
function findColumns(
    segments: TextSegment[],
    pageWidth: number,
    previousGutter?: number,
): Columns | undefined {
    const candidates = segments
        .filter((s) => s.x > 0.22 * pageWidth && s.x < 0.78 * pageWidth && matchHeading(s.text))
        .map((s) => s.x - 2);
    // Page two of a sidebar layout may have no heading on the right side.
    if (previousGutter !== undefined) candidates.push(previousGutter);

    let best: (Columns & { size: number }) | undefined;
    for (const gutter of new Set(candidates)) {
        for (const run of splitAtCrossings(segments, gutter)) {
            const left = run.filter((s) => s.x < gutter);
            const right = run.filter((s) => s.x >= gutter);
            const aligned = right.filter((s) => s.x < gutter + 0.05 * pageWidth);
            const hasHeading = right.some((s) => matchHeading(s.text)) || gutter === previousGutter;
            if (left.length < 3 || right.length < 3 || !hasHeading) continue;
            if (aligned.length < 0.4 * right.length) continue;
            if (best && best.size >= run.length) continue;

            best = {
                gutter,
                top: Math.max(...run.map((s) => s.y)),
                bottom: Math.min(...run.map((s) => s.y)),
                size: run.length,
            };
        }
    }
    return best;
}

/** Splits the page, top to bottom, wherever a line of text runs across the gutter. */
function splitAtCrossings(segments: TextSegment[], gutter: number): TextSegment[][] {
    const runs: TextSegment[][] = [[]];
    for (const segment of [...segments].sort((a, b) => b.y - a.y)) {
        if (segment.x < gutter - 3 && segment.right > gutter + 3) runs.push([]);
        else runs.at(-1)!.push(segment);
    }
    return runs;
}

function toLines(segments: TextSegment[], column: Column): PageLine[] {
    const rows: TextSegment[][] = [];
    for (const segment of [...segments].sort((a, b) => b.y - a.y)) {
        const row = rows.at(-1);
        if (row && Math.abs(row[0]!.y - segment.y) < 0.4 * Math.min(row[0]!.size, segment.size)) {
            row.push(segment);
        } else {
            rows.push([segment]);
        }
    }

    const spacings = rows
        .slice(1)
        .map((row, index) => rows[index]![0]!.y - row[0]!.y)
        .sort((a, b) => a - b);
    // Line spacing inside a paragraph is the most common, and so sits below the median.
    const normalSpacing = spacings[Math.floor(spacings.length * 0.4)] ?? 0;

    return rows.map((row, index) => {
        row.sort((a, b) => a.x - b.x);
        const first = row[0]!;
        const above = rows[index - 1]?.[0];
        const parts = row.map((segment) => segment.text);
        return {
            text: parts.join(" "),
            parts,
            partX: row.map((segment) => segment.x),
            partBold: row.map((segment) => segment.bold),
            x: first.x,
            right: row.at(-1)!.right,
            size: first.size,
            bold: first.bold,
            startsBold: first.startsBold,
            links: row.flatMap((segment) => segment.links),
            gapBefore: !above || above.y - first.y > 1.25 * normalSpacing,
            column,
        };
    });
}
