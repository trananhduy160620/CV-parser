import type { Column, PageLine } from "./layout.js";
import { isBullet } from "./text.js";

/**
 * Joins lines that continue the line above. Many PDFs draw bullets as shapes, so there is
 * often no character that marks a new item. Geometry works in both cases: a line wrapped
 * because the next word did not fit, so a line with room to spare was ended on purpose.
 */
export function joinWrappedLines(lines: PageLine[]): PageLine[] {
    const edges = new Map<Column, { left: number; right: number }>();
    for (const { column, x, right } of lines) {
        const edge = edges.get(column) ?? { left: x, right };
        edges.set(column, { left: Math.min(edge.left, x), right: Math.max(edge.right, right) });
    }

    const result: PageLine[] = [];
    let above: PageLine | undefined;

    for (const line of lines) {
        const target = result.at(-1);
        if (target && above && continues(line, above, target, edges.get(line.column)!)) {
            // "github.com/my-" + "name" and "real-" + "time" keep their hyphen and need no space.
            const text = target.text + (/[\p{L}\d]-$/u.test(target.text) ? "" : " ") + line.text;
            result[result.length - 1] = {
                ...target,
                text,
                parts: [text],
                links: [...new Set([...target.links, ...line.links])],
            };
        } else {
            result.push(line);
        }
        above = line;
    }
    return result;
}

function continues(
    line: PageLine,
    above: PageLine,
    start: PageLine,
    edge: { left: number; right: number },
): boolean {
    if (line.column !== above.column || isBullet(line.text) || /^https?:/.test(line.text))
        return false;
    if (line.parts.length > 1 || above.parts.length > 1) return false;
    if (Math.abs(line.size - above.size) > 0.3) return false;

    // Bullet text hangs to the right of its bullet, whatever the line lengths are.
    if (isBullet(start.text) && line.x > start.x + 3) return !line.gapBefore && !line.bold;

    // The first line of a page always has a gap, so a lowercase start decides there.
    if (line.bold !== above.bold || (line.gapBefore && !/^\p{Ll}/u.test(line.text))) return false;

    // In an indented list without bullet characters, a capital after a finished sentence or a
    // short line starts a new item.
    const isIndented = line.x > edge.left + 5;
    const isFinished = /[.!?;]$/.test(above.text) || above.text.length < 40;
    if (isIndented && isFinished && isAligned(line, above) && /^\p{Lu}/u.test(line.text))
        return false;

    const [firstWord = ""] = line.text.split(" ");
    const wordWidth = ((line.right - line.x) / line.text.length) * (firstWord.length + 1);
    return (
        (isAligned(line, above) || isCentred(line, above)) && above.right + wordWidth > edge.right
    );
}

function isAligned(a: PageLine, b: PageLine): boolean {
    return Math.abs(a.x - b.x) < 3;
}

function isCentred(a: PageLine, b: PageLine): boolean {
    return Math.abs((a.x + a.right) / 2 - (b.x + b.right) / 2) < 3;
}
