import type { CvContent, CvIssue, SectionName } from "../../api/cv-types";

export interface FormProps<Name extends SectionName> {
    value: CvContent[Name];
    onChange: (value: CvContent[Name]) => void;
    /** Returns the problem of one field, by its path inside the section, such as "0.title". */
    errorAt: (path: string) => string | undefined;
}

export const errorFinder =
    (issues: CvIssue[], section: SectionName) =>
    (path: string): string | undefined =>
        issues.find((issue) => issue.path === `${section}.${path}`)?.message;
