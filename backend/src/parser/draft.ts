import { randomUUID } from "node:crypto";
import { z } from "zod";
import { cvContentSchema, type CvContent } from "../cv/cv.schema.js";
import { toIsoDate } from "./dates.js";
import { cleanText } from "./text.js";

/**
 * What a parser produces: a CV without ids and with dates not yet checked. Both the rules
 * and the LLM return this shape, and `finaliseDraft` is the only way to turn it into a CV.
 */
const period = { startDate: z.string(), endDate: z.string(), isCurrent: z.boolean() };

export const cvDraftSchema = z.object({
    contact: z.object({
        fullName: z.string(),
        headline: z.string(),
        email: z.string(),
        phone: z.string(),
        location: z.string(),
        links: z.array(z.string()),
    }),
    summary: z.string(),
    experience: z.array(
        z.object({
            title: z.string(),
            company: z.string(),
            location: z.string(),
            ...period,
            highlights: z.array(z.string()),
        }),
    ),
    education: z.array(
        z.object({
            school: z.string(),
            degree: z.string(),
            location: z.string(),
            ...period,
            details: z.array(z.string()),
        }),
    ),
    skills: z.array(z.object({ category: z.string(), items: z.array(z.string()) })),
    projects: z.array(
        z.object({
            name: z.string(),
            role: z.string(),
            url: z.string(),
            ...period,
            highlights: z.array(z.string()),
        }),
    ),
    other: z.array(z.object({ title: z.string(), lines: z.array(z.string()) })),
});

/** Title for text that belongs to no section, so that the user still sees it. */
export const EXTRA_SECTION_TITLE = "Additional information";

export type CvDraft = z.infer<typeof cvDraftSchema>;

const short = (text: string) => cleanText(text).trim().slice(0, 500);
const long = (text: string) => cleanText(text).trim().slice(0, 5000);
const list = (items: string[], clean: (text: string) => string, max: number) =>
    items.map(clean).filter(Boolean).slice(0, max);

function finalisePeriod(entry: { startDate: string; endDate: string; isCurrent: boolean }) {
    return {
        startDate: toIsoDate(entry.startDate),
        endDate: entry.isCurrent ? "" : toIsoDate(entry.endDate),
        isCurrent: entry.isCurrent,
    };
}

/** Adds ids, normalises text and dates, and validates the result against the CV schema. */
export function finaliseDraft(draft: CvDraft): CvContent {
    const { contact } = draft;
    return cvContentSchema.parse({
        contact: {
            fullName: short(contact.fullName),
            headline: short(contact.headline),
            email: short(contact.email),
            phone: short(contact.phone),
            location: short(contact.location),
            links: list(contact.links, short, 20),
        },
        summary: long(draft.summary),
        experience: draft.experience.slice(0, 50).map((job) => ({
            id: randomUUID(),
            title: short(job.title),
            company: short(job.company),
            location: short(job.location),
            ...finalisePeriod(job),
            highlights: list(job.highlights, long, 200),
        })),
        education: draft.education.slice(0, 50).map((entry) => ({
            id: randomUUID(),
            school: short(entry.school),
            degree: short(entry.degree),
            location: short(entry.location),
            ...finalisePeriod(entry),
            details: list(entry.details, long, 200),
        })),
        skills: draft.skills.slice(0, 50).map((group) => ({
            id: randomUUID(),
            category: short(group.category),
            items: list(group.items, short, 200),
        })),
        projects: draft.projects.slice(0, 50).map((project) => ({
            id: randomUUID(),
            name: short(project.name),
            role: short(project.role),
            url: short(project.url),
            ...finalisePeriod(project),
            highlights: list(project.highlights, long, 200),
        })),
        other: draft.other.slice(0, 30).map((section) => ({
            id: randomUUID(),
            title: short(section.title),
            lines: list(section.lines, long, 200),
        })),
    });
}
