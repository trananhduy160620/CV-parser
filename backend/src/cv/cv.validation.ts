import { z } from "zod";
import type { CvContent } from "./cv.schema.js";

export interface CvIssue {
    /** Path of the field, for example "experience.0.endDate". */
    path: string;
    message: string;
}

const emailSchema = z.email();

/** Compares at the precision both dates share, so "2020" and "2020-05" are not in conflict. */
export function isBefore(a: string, b: string): boolean {
    const length = Math.min(a.length, b.length);
    return a.slice(0, length) < b.slice(0, length);
}

function isPhone(value: string): boolean {
    const digits = value.replace(/\D/g, "").length;
    return /^[+\d\s().-]+$/.test(value) && digits >= 7 && digits <= 15;
}

export function isWebAddress(value: string): boolean {
    return /^(https?:\/\/)?[\w-]+(\.[\w-]+)+([/?#]\S*)?$/i.test(value);
}

/** Lists problems the user should fix. They are shown inline and never block saving. */
export function findIssues(content: CvContent): CvIssue[] {
    const issues: CvIssue[] = [];
    const add = (path: string, message: string) => issues.push({ path, message });

    const { contact } = content;
    if (!contact.fullName.trim()) add("contact.fullName", "Enter your full name.");
    if (!contact.email.trim()) add("contact.email", "Enter your email address.");
    else if (!emailSchema.safeParse(contact.email).success)
        add("contact.email", "Enter a valid email address.");
    if (contact.phone && !isPhone(contact.phone))
        add("contact.phone", "Enter a valid phone number.");
    contact.links.forEach((link, index) => {
        if (!isWebAddress(link)) add(`contact.links.${index}`, "Enter a valid web address.");
    });

    for (const section of ["experience", "education", "projects"] as const) {
        content[section].forEach((entry, index) => {
            if (
                !entry.isCurrent &&
                entry.startDate &&
                entry.endDate &&
                isBefore(entry.endDate, entry.startDate)
            ) {
                add(`${section}.${index}.endDate`, "End date is before start date.");
            }
        });
    }

    content.experience.forEach((job, index) => {
        if (!job.title.trim()) add(`experience.${index}.title`, "Enter a job title.");
        if (!job.company.trim()) add(`experience.${index}.company`, "Enter a company.");
    });
    content.education.forEach((entry, index) => {
        if (!entry.school.trim()) add(`education.${index}.school`, "Enter a school.");
    });
    content.projects.forEach((project, index) => {
        if (!project.name.trim()) add(`projects.${index}.name`, "Enter a project name.");
        if (project.url && !isWebAddress(project.url))
            add(`projects.${index}.url`, "Enter a valid web address.");
    });

    return issues;
}
