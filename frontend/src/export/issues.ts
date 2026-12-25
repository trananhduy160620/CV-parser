import type { CvContent, CvIssue, SectionName } from "../api/cv-types";
import { SECTIONS } from "../editor/content";

/** What the visitor calls an entry, for example the title of a job. */
function nameOfEntry(content: CvContent, section: SectionName, index: number): string {
    switch (section) {
        case "experience":
            return content.experience[index]?.title || content.experience[index]?.company || "";
        case "education":
            return content.education[index]?.school || content.education[index]?.degree || "";
        case "projects":
            return content.projects[index]?.name ?? "";
        case "skills":
            return content.skills[index]?.category ?? "";
        case "other":
            return content.other[index]?.title ?? "";
        default:
            return "";
    }
}

/** Turns the path "experience.0.endDate" into the section and a text such as "Experience: Tester". */
export function placeOf({ path }: CvIssue, content: CvContent) {
    const [first, index] = path.split(".");
    const section = SECTIONS.find(({ name }) => name === first) ?? SECTIONS[0]!;
    const entry = nameOfEntry(content, section.name, Number(index));
    return { section: section.name, label: entry ? `${section.label}: ${entry}` : section.label };
}
