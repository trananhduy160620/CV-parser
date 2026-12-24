import {
    SECTION_NAMES,
    type CvContent,
    type SectionConfidence,
    type SectionName,
} from "../cv/cv.schema.js";
import type { ParseReport } from "../cv/cv.schema.js";
import { findIssues } from "../cv/cv.validation.js";
import { fold } from "./text.js";

/** Letters and digits only, so that spacing and punctuation do not affect a comparison. */
const squash = (text: string) => fold(text).replace(/[^\p{L}\p{N}]/gu, "");

/** Every text in a value, without ids, dates and flags, which are not copied from the CV. */
function collectText(value: unknown, key = ""): string[] {
    if (typeof value === "string") {
        return ["id", "startDate", "endDate"].includes(key) || !value ? [] : [value];
    }
    if (Array.isArray(value)) return value.flatMap((item) => collectText(item));
    if (value && typeof value === "object") {
        return Object.entries(value).flatMap(([name, item]) => collectText(item, name));
    }
    return [];
}

/** Share of the texts in a section that really appear in the CV. Exposes invented content. */
function groundedShare(section: unknown, squashedSource: string): number {
    const texts = collectText(section).flatMap((text) => text.split("\n"));
    if (texts.length === 0) return 1;
    return texts.filter((text) => squashedSource.includes(squash(text))).length / texts.length;
}

/** Share of the words of the CV that are present in the result. Exposes dropped content. */
export function coverage(content: CvContent, sourceText: string): number {
    const words = sourceText
        .split(/\s+/)
        .map(squash)
        .filter((word) => word.length > 3);
    if (words.length === 0) return 1;
    const result = squash(collectText(content).join(" "));
    return words.filter((word) => result.includes(word)).length / words.length;
}

const isEmpty = (value: unknown) => collectText(value).length === 0;

/** What a complete section has. Each unmet check becomes a reason to look at the section. */
function completenessChecks(content: CvContent): Record<SectionName, [boolean, string][]> {
    const { contact, experience, education, projects, skills, summary } = content;
    return {
        contact: [
            [contact.fullName !== "", "No name was found."],
            [contact.email !== "", "No email address was found."],
            [contact.phone !== "", "No phone number was found."],
        ],
        summary: [[summary.length >= 40, "The summary is very short."]],
        experience: [
            [experience.every((job) => job.title), "A job title is missing."],
            [experience.every((job) => job.company), "A company is missing."],
            [experience.every((job) => job.startDate), "A start date is missing."],
            [experience.every((job) => job.highlights.length > 0), "A job has no description."],
        ],
        education: [
            [education.every((entry) => entry.school), "A school is missing."],
            [education.every((entry) => entry.degree), "A degree is missing."],
            [education.every((entry) => entry.endDate || entry.isCurrent), "A date is missing."],
        ],
        skills: [
            [
                skills.flatMap((group) => group.items).every((item) => item.length <= 60),
                "Some skills look like sentences.",
            ],
        ],
        projects: [
            [projects.every((project) => project.name), "A project name is missing."],
            [
                projects.every((project) => project.highlights.length > 0),
                "A project has no description.",
            ],
        ],
    };
}

export function assessConfidence(
    content: CvContent,
    sourceText: string,
): Record<SectionName, SectionConfidence> {
    const source = squash(sourceText);
    const checks = completenessChecks(content);
    const issues = findIssues(content);

    const assess = (name: SectionName): SectionConfidence => {
        if (isEmpty(content[name])) {
            return {
                score: 0,
                level: "missing",
                reasons: ["This section was not found in your CV."],
            };
        }
        const failed = checks[name].filter(([passed]) => !passed).map(([, reason]) => reason);
        let score = 1 - failed.length * 0.25;

        const invalid = issues.filter(
            ({ path, message }) => path.startsWith(`${name}.`) && /valid|before/.test(message),
        );
        score -= invalid.length * 0.25;

        const grounded = groundedShare(content[name], source);
        score *= grounded;

        const reasons = [...failed, ...invalid.map(({ message }) => message)];
        if (grounded < 0.95) reasons.push("Some of the text does not match your PDF exactly.");

        const rounded = Math.round(Math.max(0, score) * 100) / 100;
        const level = rounded >= 0.85 ? "high" : rounded >= 0.6 ? "medium" : "low";
        return { score: rounded, level, reasons: [...new Set(reasons)] };
    };

    return Object.fromEntries(
        SECTION_NAMES.map((name) => [name, assess(name)]),
    ) as ParseReport["sections"];
}
