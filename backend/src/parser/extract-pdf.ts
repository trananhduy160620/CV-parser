import {
    getDocument,
    PasswordException,
    VerbosityLevel,
    type PDFPageProxy,
} from "pdfjs-dist/legacy/build/pdf.mjs";
import { AppError } from "../http/errors.js";
import { layoutPage, type PageLine, type TextSegment } from "./layout.js";
import { cleanText, isBullet } from "./text.js";
import { joinWrappedLines } from "./wrap.js";

export interface ExtractedPdf {
    /** Lines in reading order. */
    lines: PageLine[];
    /** Targets of clickable links, which often appear in the text only as "GitHub". */
    links: string[];
}

const MAX_PAGES = 15;
/** Fewer letters than this across the whole file means the pages are images. */
const MIN_LETTERS = 40;

export async function extractPdf(data: Buffer): Promise<ExtractedPdf> {
    const task = getDocument({
        data: new Uint8Array(data),
        verbosity: VerbosityLevel.ERRORS,
        // Exposes font names, which tell bold text apart.
        fontExtraProperties: true,
    });

    try {
        const document = await task.promise;
        if (document.numPages > MAX_PAGES) {
            throw new AppError(422, "TOO_MANY_PAGES", `This PDF has more than ${MAX_PAGES} pages.`);
        }

        const lines: PageLine[] = [];
        const links: string[] = [];
        let gutter: number | undefined;

        for (let number = 1; number <= document.numPages; number += 1) {
            const page = await document.getPage(number);
            const width = page.getViewport({ scale: 1 }).width;
            const pageLinks = await readLinks(page);
            const layout = layoutPage(await readSegments(page, pageLinks), width, gutter);
            gutter = layout.gutter;
            lines.push(...layout.lines);
            links.push(...pageLinks.map((link) => link.url));
            page.cleanup();
        }

        const letters = lines.reduce((sum, l) => sum + (l.text.match(/\p{L}/gu)?.length ?? 0), 0);
        if (letters < MIN_LETTERS) {
            throw new AppError(
                422,
                "NO_TEXT_IN_PDF",
                "This PDF has no readable text. It looks like a scan or an image. Upload a PDF exported from Word, Google Docs or a CV builder.",
            );
        }
        return { lines: joinWrappedLines(lines.filter((line) => !isPageNumber(line.text))), links };
    } catch (error) {
        if (error instanceof AppError) throw error;
        if (error instanceof PasswordException) {
            throw new AppError(
                422,
                "PDF_PROTECTED",
                "This PDF is password protected. Remove the password and try again.",
            );
        }
        throw new AppError(422, "PDF_UNREADABLE", "This PDF is damaged and could not be opened.");
    } finally {
        await task.destroy();
    }
}

function isPageNumber(text: string): boolean {
    return /^(page|trang)?\s*\d{1,2}\s*((\/|of)\s*\d{1,2})?$/i.test(text);
}

interface Glyphs {
    text: string;
    x: number;
    right: number;
    y: number;
    size: number;
    bold: boolean;
}

/** Joins the small text runs of a page into segments: runs on one row with no wide gap. */
async function readSegments(page: PDFPageProxy, links: PageLink[]): Promise<TextSegment[]> {
    // Loads the fonts, so that their real names, such as "Arial-BoldMT", are available below.
    await page.getOperatorList();
    const content = await page.getTextContent();

    const runs: Glyphs[] = [];
    for (const item of content.items) {
        if (!("str" in item) || !item.str.trim()) continue;
        const [a, b, , , x, y] = item.transform as number[];
        if (a === undefined || b === undefined || x === undefined || y === undefined) continue;
        if (Math.abs(b) > Math.abs(a)) continue; // vertical decoration
        runs.push({
            text: item.str,
            x,
            y,
            right: x + item.width,
            size: Math.hypot(a, b),
            bold: isBoldFont(page, item.fontName),
        });
    }

    return groupIntoRows(runs).flatMap((row) => joinRow(row, links));
}

function isBoldFont(page: PDFPageProxy, fontName: string): boolean {
    if (!page.commonObjs.has(fontName)) return false;
    const font = page.commonObjs.get(fontName) as { name?: string } | null;
    return /bold|black|heavy|-bd/i.test(font?.name ?? "");
}

function groupIntoRows(runs: Glyphs[]): Glyphs[][] {
    const rows: Glyphs[][] = [];
    for (const run of [...runs].sort((a, b) => b.y - a.y)) {
        const row = rows.at(-1);
        const first = row?.[0];
        if (row && first && Math.abs(first.y - run.y) < 0.4 * Math.min(first.size, run.size)) {
            row.push(run);
        } else {
            rows.push([run]);
        }
    }
    return rows;
}

function joinRow(row: Glyphs[], links: PageLink[]): TextSegment[] {
    const groups: Glyphs[][] = [];
    for (const run of row.sort((a, b) => a.x - b.x)) {
        const group = groups.at(-1);
        const previous = group?.at(-1);
        if (!group || !previous) {
            groups.push([run]);
            continue;
        }
        const gap = run.x - previous.right;
        const afterBullet = group.length === 1 && previous.text.trim().length === 1;
        if (gap < 1.2 * run.size || (afterBullet && isBullet(`${cleanText(previous.text)} A`))) {
            group.push(run);
        } else {
            groups.push([run]);
        }
    }

    return groups.flatMap((group) => {
        const first = group[0]!;
        let text = "";
        group.forEach((run, index) => {
            const previous = group[index - 1];
            const spaced = previous !== undefined && run.x - previous.right > 0.15 * run.size;
            const isAccent = /^\p{M}/u.test(run.text); // accent drawn separately from its letter
            text += (spaced && !isAccent ? " " : "") + run.text;
        });
        const cleaned = cleanText(text).trim();
        if (!cleaned) return [];

        const letters = (runs: Glyphs[]) => runs.reduce((sum, run) => sum + run.text.length, 0);
        // Word sets a bullet in another size than its text, so measure only the words.
        const words = group.filter((run) => /[\p{L}\d]/u.test(run.text));
        const measured = words.length > 0 ? words : group;
        const right = Math.max(...group.map((run) => run.right));
        const size = Math.max(...measured.map((run) => run.size));
        return [
            {
                text: cleaned,
                x: first.x,
                right,
                y: first.y,
                size,
                startsBold: measured[0]!.bold,
                links: findLinks(links, { x: first.x, right, y: first.y, size }),
                bold: letters(group.filter((run) => run.bold)) > letters(group) / 2,
            },
        ];
    });
}

interface PageLink {
    url: string;
    /** Left, bottom, right and top edge. */
    rect: [number, number, number, number];
}

async function readLinks(page: PDFPageProxy): Promise<PageLink[]> {
    const annotations = (await page.getAnnotations()) as (Partial<PageLink> & {
        subtype?: string;
    })[];
    return annotations.flatMap(({ subtype, url, rect }) =>
        subtype === "Link" && url && rect ? [{ url, rect }] : [],
    );
}

/** Links drawn over a piece of text. A PDF often repeats one link for every word. */
function findLinks(
    links: PageLink[],
    text: { x: number; right: number; y: number; size: number },
): string[] {
    const urls = links
        .filter(({ rect: [left, bottom, right, top] }) => {
            const middle = (bottom + top) / 2;
            const isOnRow = middle > text.y - 0.3 * text.size && middle < text.y + text.size;
            return isOnRow && left < text.right && right > text.x;
        })
        .map((link) => link.url);
    return [...new Set(urls)];
}
