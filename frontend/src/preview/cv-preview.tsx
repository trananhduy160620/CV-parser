import { Fragment } from "react";
import type { CvContent } from "../api/cv-types";
import { isEmptySection, SECTIONS, toSaved } from "../editor/content";
import { Bullets, Entry, Section } from "./parts";
import { describeLinks, type CvLink } from "./links";
import { LABELS, type Language } from "./labels";
import { formatPeriod } from "./period";

const join = (parts: string[]) => parts.filter(Boolean).join(" | ");

interface Props {
    content: CvContent;
    /** Of the headings. The content stays as it is. */
    lang?: Language;
}

/**
 * Draws the CV like the PDF. The order, the dates and the fallbacks mirror
 * backend/src/export/render-pdf.ts, so change both.
 */
export function CvPreview({ content, lang = "en" }: Props) {
    const labels = LABELS[lang];
    // The PDF is made from the saved content, which has no blank lines.
    const { contact, summary, experience, projects, education, skills, other } = toSaved(content);

    if (SECTIONS.every(({ name }) => isEmptySection(content, name)))
        return <p className="text-muted">Your CV is empty. Fill in a section to see it here.</p>;

    const details: CvLink[] = [
        ...[contact.email, contact.phone, contact.location].map((text) => ({ text })),
        ...describeLinks(contact.links),
    ].filter(({ text }) => text);

    return (
        <article className="text-sm whitespace-pre-line text-cv-text wrap-anywhere">
            <header data-section="contact">
                {contact.fullName && (
                    <p className="text-[2.2em] leading-tight font-bold">{contact.fullName}</p>
                )}
                {contact.headline && (
                    <p className="text-[1.2em] text-cv-accent">{contact.headline}</p>
                )}
                {details.length > 0 && (
                    <p className="text-cv-muted">
                        {details.map(({ text, href }, index) => (
                            <Fragment key={index}>
                                {index > 0 && " | "}
                                {href ? (
                                    <a
                                        href={href}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="text-cv-accent underline"
                                    >
                                        {text}
                                    </a>
                                ) : (
                                    text
                                )}
                            </Fragment>
                        ))}
                    </p>
                )}
            </header>

            {summary.trim() && (
                <Section name="summary" title={labels.summary}>
                    <p>{summary}</p>
                </Section>
            )}

            {experience.length > 0 && (
                <Section name="experience" title={labels.experience}>
                    {experience.map((job) => (
                        <Entry
                            key={job.id}
                            title={job.title || job.company}
                            date={formatPeriod(job, labels.present)}
                            subtitle={join([job.title && job.company, job.location])}
                            lines={job.highlights}
                        />
                    ))}
                </Section>
            )}

            {projects.length > 0 && (
                <Section name="projects" title={labels.projects}>
                    {projects.map((project) => (
                        <Entry
                            key={project.id}
                            title={project.name}
                            date={formatPeriod(project, labels.present)}
                            subtitle={join([project.role, project.url])}
                            lines={project.highlights}
                        />
                    ))}
                </Section>
            )}

            {education.length > 0 && (
                <Section name="education" title={labels.education}>
                    {education.map((entry) => (
                        <Entry
                            key={entry.id}
                            title={entry.school || entry.degree}
                            date={formatPeriod(entry, labels.present)}
                            subtitle={join([entry.school && entry.degree, entry.location])}
                            lines={entry.details}
                        />
                    ))}
                </Section>
            )}

            {skills.length > 0 && (
                <Section name="skills" title={labels.skills}>
                    {skills.map(({ id, category, items }) => (
                        <p key={id}>
                            {category && <b>{items.length > 0 ? `${category}: ` : category}</b>}
                            {items.join(", ")}
                        </p>
                    ))}
                </Section>
            )}

            {other
                .filter(({ title, lines }) => title || lines.length > 0)
                .map(({ id, title, lines }) => (
                    <Section key={id} name="other" title={title}>
                        <Bullets lines={lines} />
                    </Section>
                ))}
        </article>
    );
}
