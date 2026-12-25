import type { Cv } from "../src/api/cv-types";

const sure = { level: "high" as const, reasons: [] };

/** An invented CV with two jobs. Each call returns a new copy. */
export const sampleCv = (): Cv => ({
    id: "7",
    fileName: "sample.pdf",
    content: {
        contact: {
            fullName: "Lan Pham",
            headline: "",
            email: "lan@example.com",
            phone: "",
            location: "",
            links: [],
        },
        summary: "",
        experience: ["Developer", "Tester"].map((title, index) => ({
            id: `job-${index}`,
            title,
            company: "Example Ltd",
            location: "",
            startDate: "2021-03",
            endDate: "2022",
            isCurrent: false,
            highlights: ["Built things"],
        })),
        education: [],
        skills: [],
        projects: [],
        other: [],
    },
    issues: [],
    parseReport: {
        sections: {
            contact: sure,
            summary: { level: "missing", reasons: ["This section was not found in your CV."] },
            experience: { level: "medium", reasons: ["A job has no description."] },
            education: sure,
            skills: sure,
            projects: sure,
        },
    },
});
