import type { CvDraft } from "./draft.js";
import type { PageLine } from "./layout.js";
import { fold, stripBullet } from "./text.js";
import { looksLikeLocation } from "./vocabulary.js";

const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/;
const PHONE = /(?:\+|\(\+?|\b)\d[\d\s().-]{7,18}\d\b/g;
const LINK =
    /\b(?:https?:\/\/|www\.)[^\s|,]+|\b(?:[\w-]+\.)+(?:com|net|org|io|dev|me|vn|app|co|info|tech|xyz|site|page|ai)(?:\/[^\s|,]*)?/gi;
/** Profile links are useful even when the page shows only the word "GitHub". */
const PROFILE_URL =
    /^https?:\/\/(?:www\.)?(?:linkedin\.com\/in\/[^/]+|(?:github|gitlab)\.com\/[^/]+)\/?$/i;
const LABEL =
    /^(e-?mail|phone|mobile|tel|telephone|cell|address|location|linkedin|github|website|web|portfolio|name|full name|dien thoai|so dien thoai|sdt|dia chi|ho ten|ho va ten|di dong)\s*[:.]?\s*$/;

/** Reads contact details from the page header and returns the lines it did not understand. */
export function parseContact(
    header: PageLine[],
    contactLines: PageLine[],
    linkTargets: string[],
): { contact: CvDraft["contact"]; leftover: string[] } {
    const all = [...header, ...contactLines];
    const text = all.map((line) => line.parts.join("  |  ")).join("\n");

    const mailto = linkTargets.find((url) => url.startsWith("mailto:"));
    const email = EMAIL.exec(text)?.[0] ?? mailto?.replace(/^mailto:|\?.*$/g, "") ?? "";
    const withoutEmail = text.replaceAll(new RegExp(EMAIL, "g"), " ");
    const links = withoutEmail.match(LINK) ?? [];
    const withoutLinks = links.reduce((rest, link) => rest.replace(link, " "), withoutEmail);
    const phone = (withoutLinks.match(PHONE) ?? []).find(isPhone)?.trim() ?? "";

    const profiles = linkTargets.filter((url) => PROFILE_URL.test(url));
    const nameLine = findName(header.length > 0 ? header : contactLines);
    let headline = "";
    let location = "";
    const leftover: PageLine[] = [];

    for (const line of all) {
        if (line === nameLine) {
            headline ||= line.parts
                .slice(1)
                .filter((part) => cleanPiece(part, phone))
                .join(" ");
            continue;
        }
        const pieces = line.parts
            .flatMap((part) => part.split(/\s+[|•·]\s+|\s*\|\s*/))
            .map((piece) => cleanPiece(piece, phone))
            // A user name beside an icon is already part of a profile link.
            .filter((piece) => piece && !profiles.some((url) => endsWithName(url, piece)));
        if (pieces.length === 0) continue;

        const place = pieces.find((piece) => looksLikeLocation(piece) || isAddress(line.text));
        if (place && !location) {
            location = place;
            const others = pieces.filter((piece) => piece !== place);
            if (others.length > 0) leftover.push({ ...line, text: others.join(" ") });
            continue;
        }
        // "name@mail.com, +34 600 000 000, Madrid": what stands beside contact details is a place.
        const hasDetails = EMAIL.test(line.text) || (phone !== "" && line.text.includes(phone));
        if (
            hasDetails &&
            !location &&
            pieces.length === 1 &&
            /^[\p{L} ,.-]{2,40}$/u.test(pieces[0]!)
        ) {
            location = pieces[0]!;
            continue;
        }
        // The job title comes before any other free text and is short.
        if (!headline && leftover.length === 0 && header.includes(line) && line.text.length <= 90) {
            if (
                !/[.!?]$/.test(line.text) &&
                pieces.join("").length > 3 &&
                !line.text.includes(":")
            ) {
                headline = pieces.join(" | ");
                continue;
            }
        }
        leftover.push({ ...line, text: pieces.join(" ") });
    }

    return {
        contact: {
            fullName: nameLine ? toNameCase(cleanPiece(nameLine.parts[0] ?? "", phone)) : "",
            headline,
            email,
            phone,
            location,
            links: uniqueLinks([...links, ...profiles]),
        },
        leftover: leftover.map((line) => line.text),
    };
}

const endsWithName = (url: string, name: string) =>
    url.toLowerCase().replace(/\/$/, "").endsWith(`/${name.toLowerCase()}`);

function isPhone(candidate: string): boolean {
    const digits = candidate.replace(/\D/g, "").length;
    const isDate = /^\d{1,2}[/.-]\d{1,2}[/.-]\d{4}$/.test(candidate.trim());
    return digits >= 9 && digits <= 13 && !isDate;
}

/** The name is the largest line near the top that has only letters. */
function findName(lines: PageLine[]): PageLine | undefined {
    const candidates = lines.slice(0, 12).filter((line) => {
        const first = line.parts[0] ?? "";
        const words = first.replace(/^(full name|name|họ (và )?tên)\s*:\s*/i, "").split(/\s+/);
        return (
            /^[\p{L}\p{M} .,'’()-]+$/u.test(words.join(" ")) &&
            words.length <= 7 &&
            !/^(curriculum vitae|cv|resume|ho so xin viec)$/.test(fold(first)) &&
            !looksLikeLocation(first)
        );
    });
    return candidates.reduce<PageLine | undefined>(
        (best, line) => (!best || line.size > best.size + 0.5 ? line : best),
        undefined,
    );
}

function isAddress(text: string): boolean {
    return /^(address|location|dia chi)\s*:/.test(fold(stripBullet(text)));
}

/** Removes labels, email, phone and links from a piece of a contact line. */
function cleanPiece(piece: string, phone: string): string {
    const rest = stripBullet(piece)
        .replace(new RegExp(EMAIL, "g"), " ")
        .replace(LINK, " ")
        .replace(phone || /$^/, " ")
        .replace(/^(address|location|name|full name|địa chỉ|họ (và )?tên)\s*:\s*/i, "")
        .replace(/^[\s,;|·-]+|[\s,;|·-]+$/g, "")
        .trim();
    return LABEL.test(fold(rest)) || !/[\p{L}\d]/u.test(rest) ? "" : rest;
}

function toNameCase(name: string): string {
    if (name !== name.toUpperCase()) return name;
    return name.toLowerCase().replace(/(^|[\s'’-])(\p{L})/gu, (match) => match.toUpperCase());
}

function uniqueLinks(links: string[]): string[] {
    const seen = new Map<string, string>();
    for (const link of links) {
        const trimmed = link.replace(/[).,;]+$/, "");
        const key = trimmed.toLowerCase().replace(/^https?:\/\/(www\.)?|^www\.|\/$/g, "");
        if (!seen.has(key)) seen.set(key, trimmed);
    }
    return [...seen.values()];
}
