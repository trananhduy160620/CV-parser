import type { CvContent, CvIssue, SectionName } from "../api/cv-types";
import { ContactForm } from "./sections/contact-form";
import { EducationForm } from "./sections/education-form";
import { ExperienceForm } from "./sections/experience-form";
import { OtherForm } from "./sections/other-form";
import { ProjectsForm } from "./sections/projects-form";
import { SkillsForm } from "./sections/skills-form";
import { SummaryForm } from "./sections/summary-form";
import { errorFinder } from "./sections/types";

interface Props {
    name: SectionName;
    content: CvContent;
    issues: CvIssue[];
    onChange: <Name extends SectionName>(name: Name, value: CvContent[Name]) => void;
}

/** Shows the form of the chosen section. */
export function SectionForm({ name, content, issues, onChange }: Props) {
    const propsFor = <Name extends SectionName>(section: Name) => ({
        value: content[section],
        onChange: (value: CvContent[Name]) => onChange(section, value),
        errorAt: errorFinder(issues, section),
    });

    switch (name) {
        case "contact":
            return <ContactForm {...propsFor("contact")} />;
        case "summary":
            return <SummaryForm {...propsFor("summary")} />;
        case "experience":
            return <ExperienceForm {...propsFor("experience")} />;
        case "education":
            return <EducationForm {...propsFor("education")} />;
        case "skills":
            return <SkillsForm {...propsFor("skills")} />;
        case "projects":
            return <ProjectsForm {...propsFor("projects")} />;
        case "other":
            return <OtherForm {...propsFor("other")} />;
    }
}
