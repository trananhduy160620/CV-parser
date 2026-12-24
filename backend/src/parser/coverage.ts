import type { CvContent } from "../cv/cv.schema.js";
import { findDates } from "./dates.js";
import { matchHeading } from "./headings.js";
import type { PageLine } from "./layout.js";
import { fold, stripBullet } from "./text.js";

/** Letters and digits only, so that spacing and punctuation do not affect a comparison. */
export const squash = (text: string) => fold(text).replace(/[^\p{L}\p{N}]/gu, "");

const toWords = (text: string) => fold(text).match(/[\p{L}\p{N}]+/gu) ?? [];

/** Every text in a value, without ids, dates and flags, which are not copied from the CV. */
export function collectText(value: unknown, key = ""): string[] {
    if (typeof value === "string") {
        return ["id", "startDate", "endDate"].includes(key) || !value ? [] : [value];
    }
    if (Array.isArray(value)) return value.flatMap((item) => collectText(item));
    if (value && typeof value === "object") {
        return Object.entries(value).flatMap(([name, item]) => collectText(item, name));
    }
    return [];
}

/** Share of the words of the CV that are present in the result. Exposes dropped sections. */
export function coverage(content: CvContent, sourceText: string): number {
    const words = sourceText
        .split(/\s+/)
        .map(squash)
        .filter((word) => word.length > 3);
    if (words.length === 0) return 1;
    const result = squash(collectText(content).join(" "));
    return words.filter((word) => result.includes(word)).length / words.length;
}

/** A line counts as kept when the result has at least this share of its words. */
const MIN_WORDS_KEPT = 0.7;

/** Lines of the CV that the result left out, such as a date of birth. */
export function findMissingLines(content: CvContent, lines: PageLine[]): string[] {
    const texts = collectText(content);
    const result = squash(texts.join(" "));
    const resultWords = new Set(toWords(texts.join(" ")));
    const contactValues = collectText(content.contact).map(squash);

    return lines
        .filter((line) => {
            if (matchHeading(line.parts[0] ?? "")) return false;
            // Dates are stored in another format, so compare only the text beside them.
            const text = findDates(line.text)?.rest ?? line.text;
            const words = toWords(text);
            if (words.length === 0 || result.includes(squash(text))) return false;
            // "Phone: 0900 000 123": the value was read, and its label is not needed.
            const squashed = squash(text);
            if (contactValues.some((value) => value.length > 3 && squashed.includes(value)))
                return false;
            return (
                words.filter((word) => resultWords.has(word)).length / words.length < MIN_WORDS_KEPT
            );
        })
        .map((line) => stripBullet(line.text));
}
