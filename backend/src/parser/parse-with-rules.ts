import { parseContact } from "./contact.js";
import { EXTRA_SECTION_TITLE, type CvDraft } from "./draft.js";
import { splitEntries, type RawEntry } from "./entries.js";
import type { ExtractedPdf } from "./extract-pdf.js";
import type { PageLine } from "./layout.js";
import { splitSections } from "./sections.js";
import { parseSkills } from "./skills.js";
import { stripBullet } from "./text.js";
import {
    looksLikeCompany,
    looksLikeDegree,
    looksLikeLocation,
    looksLikeSchool,
    looksLikeTitle,
    splitTrailingLocation,
} from "./vocabulary.js";

export function parseWithRules({ lines, links }: ExtractedPdf): CvDraft {
    const { header, contact: contactLines, sections, other } = splitSections(lines);
    const { contact, leftover } = parseContact(header, contactLines, links);

    const draft: CvDraft = {
        contact,
        summary: toTexts(sections.summary).join("\n"),
        experience: toExperience(splitEntries(sections.experience, "experience")),
        education: splitEntries(sections.education, "education").map(toEducation),
        skills: parseSkills(sections.skills),
        projects: splitEntries(sections.projects, "projects").map(toProject),
        other: other.map(({ title, lines }) => ({ title, lines: toTexts(lines) })),
    };

    // Text under the name with no heading is usually the summary. Otherwise keep it visible.
    if (leftover.length > 0) {
        if (!draft.summary && leftover.join(" ").length > 80) draft.summary = leftover.join("\n");
        else draft.other.push({ title: EXTRA_SECTION_TITLE, lines: leftover });
    }
    return draft;
}

const toTexts = (lines: PageLine[]) => lines.map((line) => stripBullet(line.text)).filter(Boolean);

const period = ({ startDate, endDate, isCurrent }: RawEntry) => ({ startDate, endDate, isCurrent });

/** Takes places out of the fields and splits "Developer, FPT Software" when it stands alone. */
function separateFields(fields: string[]): { fields: string[]; location: string } {
    let location = "";
    let rest: string[] = [];
    for (const field of fields) {
        if (!location && looksLikeLocation(field) && !looksLikeSchool(field) && !hasRole(field)) {
            location = field;
            continue;
        }
        const split = splitTrailingLocation(field);
        // A second, different place stays in the text, so that nothing is lost.
        const isKnown = !location || location.includes(split.location);
        location ||= split.location;
        rest.push(split.location && isKnown ? split.text : field);
    }
    if (rest.length === 1 && rest[0]!.includes(", ")) {
        const [first = "", ...others] = rest[0]!.split(", ");
        rest = [first, others.join(", ")];
    }
    return { fields: rest, location };
}

const hasRole = (field: string) => looksLikeTitle(field) || looksLikeCompany(field);

/** Removes and returns the field with the highest score. Ties go to the first. */
function take(fields: string[], score: (field: string) => number): string {
    if (fields.length === 0) return "";
    const scores = fields.map(score);
    const [field = ""] = fields.splice(scores.indexOf(Math.max(...scores)), 1);
    return field;
}

function toExperience(entries: RawEntry[]): CvDraft["experience"] {
    let previousCompany = "";
    return entries.map((entry) => {
        const { fields, location } = separateFields(entry.fields);
        let title = "";
        let company: string;

        if (fields.length === 1 && !looksLikeTitle(fields[0]!)) {
            company = fields.pop()!;
        } else {
            title = take(
                fields,
                (f) => Number(looksLikeTitle(f)) * 2 - Number(looksLikeCompany(f)),
            );
            company = take(
                fields,
                (f) => Number(looksLikeCompany(f)) * 2 - Number(looksLikeTitle(f)),
            );
            if (fields.length > 0) title = [title, ...fields].join(" - ");
            // Several roles at one employer: only the first repeats the company name.
            company ||= previousCompany;
        }
        previousCompany = company;
        return { title, company, location, ...period(entry), highlights: entry.body };
    });
}

function toEducation(entry: RawEntry): CvDraft["education"][number] {
    const { fields, location } = separateFields(entry.fields);
    const school = take(fields, (f) => Number(looksLikeSchool(f)) * 2 - Number(looksLikeDegree(f)));
    const details = fields.filter((field) => /\b(c?gpa|điểm)\b/i.test(field));
    const degree = fields.filter((field) => !details.includes(field)).join(", ");
    return { school, degree, location, ...period(entry), details: [...details, ...entry.body] };
}

const URL = /(?:https?:\/\/|www\.)\S+|\b(?:github|gitlab)\.com\/\S+/i;

function toProject(entry: RawEntry): CvDraft["projects"][number] {
    const inHeader = entry.fields.find((field) => URL.test(field));
    // "Link: https://..." on its own line. A URL inside a sentence stays there.
    const linkLine = entry.body.find((line) =>
        /^([^:\s]{2,15}:\s*)?(https?:|www\.|git)\S+$/i.test(line),
    );
    const url = URL.exec(inHeader ?? linkLine ?? "")?.[0] ?? "";

    const [name = "", ...rest] = entry.fields
        .map((field) => (field === inHeader ? field.replace(url, "") : field))
        .map((field) => field.replace(/\(\s*\)|[\s:–—-]+$/g, "").trim())
        .filter(Boolean);
    const body = inHeader ? entry.body : entry.body.filter((line) => line !== linkLine);

    const roleLine = body.find((line) => ROLE.test(line));
    const [labelledRole = "", ...besideRole] = (ROLE.exec(roleLine ?? "")?.[1] ?? "").split(
        /\s+[|·]\s+/,
    );
    // "React · Node.js · MongoDB" beside the name is what it was built with, not a role.
    const isTools = (field: string) => field.split(/\s*[·•,]\s*/).length >= 3;
    const tools = rest.filter((field) => labelledRole || isTools(field));
    const role = labelledRole || rest.filter((field) => !isTools(field)).join(" - ");

    const links = entry.links.filter(
        (link) =>
            !link.startsWith("mailto:") && !sameUrl(link, url) && !body.join(" ").includes(link),
    );
    // Words such as "GitHub" that only carry a link are replaced by that link.
    const kept = entry.links.length > 0 ? [] : besideRole;
    const mainUrl = url || (links.shift() ?? "");
    return {
        name,
        role,
        url: mainUrl,
        ...period(entry),
        highlights: [
            ...tools,
            ...body.flatMap((line) => (line === roleLine ? kept : [line])),
            ...links,
        ],
    };
}

const ROLE = /^(?:role|vai trò|vị trí)\s*:\s*(.+)$/i;

function sameUrl(a: string, b: string): boolean {
    const key = (url: string) => url.toLowerCase().replace(/^https?:\/\/|^www\.|\/$/g, "");
    return key(a) === key(b);
}
