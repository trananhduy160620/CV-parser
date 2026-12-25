/** The shapes that the API sends. They mirror backend/src/cv/cv.schema.ts, so change both. */

interface Period {
    /** "2021-03", "2021" when the month is unknown, or "" when there is no date. */
    startDate: string;
    endDate: string;
    isCurrent: boolean;
}

export interface Contact {
    fullName: string;
    headline: string;
    email: string;
    phone: string;
    location: string;
    links: string[];
}

export interface Job extends Period {
    id: string;
    title: string;
    company: string;
    location: string;
    highlights: string[];
}

export interface Degree extends Period {
    id: string;
    school: string;
    degree: string;
    location: string;
    details: string[];
}

export interface SkillGroup {
    id: string;
    category: string;
    items: string[];
}

export interface Project extends Period {
    id: string;
    name: string;
    role: string;
    url: string;
    highlights: string[];
}

export interface OtherSection {
    id: string;
    title: string;
    lines: string[];
}

export interface CvContent {
    contact: Contact;
    summary: string;
    experience: Job[];
    education: Degree[];
    skills: SkillGroup[];
    projects: Project[];
    /** Certifications, languages and so on. */
    other: OtherSection[];
}

export type SectionName = keyof CvContent;

/** A problem that the visitor should fix. It never stops saving. */
export interface CvIssue {
    /** Path of the field, for example "experience.0.endDate". */
    path: string;
    message: string;
}

export interface SectionConfidence {
    level: "high" | "medium" | "low" | "missing";
    reasons: string[];
}

export interface Cv {
    id: string;
    fileName: string;
    content: CvContent;
    issues: CvIssue[];
    /** How sure the parser was. "other" has no rating. */
    parseReport: { sections: Record<Exclude<SectionName, "other">, SectionConfidence> };
}
