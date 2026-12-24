import { z } from "zod";

/**
 * Structural rules for a CV. Everything that enters the database must pass this schema:
 * rule-parser output, LLM output and user edits.
 *
 * It checks shape, not quality. An unfinished email must not stop an autosave, so problems
 * the user should fix are reported separately by `findIssues` in cv.validation.ts.
 */
const shortText = z.string().max(500);
const longText = z.string().max(5000);
const lines = z.array(longText).max(200);

/** "2021-03", "2021" when the month is unknown, or "" when there is no date. */
export const cvDateSchema = z
    .string()
    .regex(/^((19|20)\d{2}(-(0[1-9]|1[0-2]))?)?$/, "Use YYYY-MM or YYYY");

const period = {
    startDate: cvDateSchema,
    endDate: cvDateSchema,
    isCurrent: z.boolean(),
};

const id = z.string().min(1).max(64);

export const cvContentSchema = z.strictObject({
    contact: z.strictObject({
        fullName: shortText,
        headline: shortText,
        email: shortText,
        phone: shortText,
        location: shortText,
        links: z.array(shortText).max(20),
    }),
    summary: longText,
    experience: z
        .array(
            z.strictObject({
                id,
                title: shortText,
                company: shortText,
                location: shortText,
                ...period,
                highlights: lines,
            }),
        )
        .max(50),
    education: z
        .array(
            z.strictObject({
                id,
                school: shortText,
                degree: shortText,
                location: shortText,
                ...period,
                details: lines,
            }),
        )
        .max(50),
    skills: z
        .array(z.strictObject({ id, category: shortText, items: z.array(shortText).max(200) }))
        .max(50),
    projects: z
        .array(
            z.strictObject({
                id,
                name: shortText,
                role: shortText,
                url: shortText,
                ...period,
                highlights: lines,
            }),
        )
        .max(50),
    /** Certifications, languages, awards and so on, kept so that no part of the CV is lost. */
    other: z.array(z.strictObject({ id, title: shortText, lines })).max(30),
});

export type CvContent = z.infer<typeof cvContentSchema>;

export const SECTION_NAMES = [
    "contact",
    "summary",
    "experience",
    "education",
    "skills",
    "projects",
] as const;
export type SectionName = (typeof SECTION_NAMES)[number];

export interface SectionConfidence {
    /** 0 to 1. */
    score: number;
    level: "high" | "medium" | "low" | "missing";
    /** Plain-language reasons the user should check this section. */
    reasons: string[];
}

export interface ParseReport {
    source: "llm" | "rules";
    sections: Record<SectionName, SectionConfidence>;
}
