export type Language = "en" | "vi";

/** The headings of the template. They mirror backend/src/export/render-pdf.ts, so change both. */
export const LABELS = {
    en: {
        summary: "Summary",
        experience: "Experience",
        education: "Education",
        skills: "Skills",
        projects: "Projects",
        present: "Present",
    },
    vi: {
        summary: "Giới thiệu",
        experience: "Kinh nghiệm làm việc",
        education: "Học vấn",
        skills: "Kỹ năng",
        projects: "Dự án",
        present: "Hiện tại",
    },
} as const satisfies Record<Language, Record<string, string>>;
