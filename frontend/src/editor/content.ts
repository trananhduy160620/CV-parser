import type { CvContent, CvIssue, SectionName } from "../api/cv-types";

export const SECTIONS: { name: SectionName; label: string }[] = [
    { name: "contact", label: "Contact" },
    { name: "summary", label: "Summary" },
    { name: "experience", label: "Experience" },
    { name: "education", label: "Education" },
    { name: "skills", label: "Skills" },
    { name: "projects", label: "Projects" },
    { name: "other", label: "Additional information" },
];

const withoutBlanks = (lines: string[]) => lines.filter((line) => line.trim() !== "");

/** Drops the blank lines that exist only while someone is typing a list. */
export function toSaved(content: CvContent): CvContent {
    const { contact, experience, education, skills, projects, other } = content;
    return {
        ...content,
        contact: { ...contact, links: withoutBlanks(contact.links) },
        experience: experience.map((job) => ({
            ...job,
            highlights: withoutBlanks(job.highlights),
        })),
        education: education.map((degree) => ({
            ...degree,
            details: withoutBlanks(degree.details),
        })),
        skills: skills.map((group) => ({ ...group, items: withoutBlanks(group.items) })),
        projects: projects.map((project) => ({
            ...project,
            highlights: withoutBlanks(project.highlights),
        })),
        other: other.map((section) => ({ ...section, lines: withoutBlanks(section.lines) })),
    };
}

const idsOf = (value: unknown) =>
    Array.isArray(value) ? value.map((entry: { id: string }) => entry.id).join() : "";

/**
 * Issues point at entries by position. When entries are added, moved or removed, the old
 * positions are wrong, so forget the issues of that section until the next save lists them again.
 */
export function issuesAfterChange<Name extends SectionName>(
    issues: CvIssue[],
    name: Name,
    before: CvContent[Name],
    after: CvContent[Name],
): CvIssue[] {
    if (idsOf(before) === idsOf(after)) return issues;
    return issues.filter(({ path }) => !path.startsWith(`${name}.`));
}

export const isEmptySection = (content: CvContent, name: SectionName): boolean =>
    name === "contact"
        ? Object.values(content.contact).every((value) => value.length === 0)
        : content[name].length === 0;
