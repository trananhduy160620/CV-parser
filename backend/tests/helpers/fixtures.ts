import { readFileSync } from "node:fs";
import PDFDocument from "pdfkit";
import type { CvContent } from "../../src/cv/cv.schema.js";
import type { CvDraft } from "../../src/parser/draft.js";

export type FixtureName = "single-column-en" | "two-column-en" | "vietnamese";

export function readFixture(name: FixtureName): Buffer {
    return readFileSync(new URL(`../fixtures/${name}.pdf`, import.meta.url));
}

export function createPdf(
    draw: (doc: PDFKit.PDFDocument) => void,
    options: PDFKit.PDFDocumentOptions = {},
): Promise<Buffer> {
    return new Promise((resolve, reject) => {
        const doc = new PDFDocument(options);
        const chunks: Buffer[] = [];
        doc.on("data", (chunk: Buffer) => chunks.push(chunk));
        doc.on("end", () => resolve(Buffer.concat(chunks)));
        doc.on("error", reject);
        draw(doc);
        doc.end();
    });
}

/** Like a scan: marks on the page but no text. */
export const createScannedPdf = () => createPdf((doc) => doc.rect(50, 50, 300, 400).fill("#ccc"));

/** A correct extraction of the start of the single-column sample. */
export const marcusDraft: CvDraft = {
    contact: {
        fullName: "Marcus Delaney",
        headline: "Senior Backend Engineer",
        email: "marcus.delaney@example.com",
        phone: "+44 7700 900123",
        location: "London, UK",
        links: [],
    },
    summary: "",
    experience: [],
    education: [],
    skills: [],
    projects: [],
    other: [],
};

export const vietnameseCv: CvContent = {
    contact: {
        fullName: "Nguyễn Thị Ánh Tuyết",
        headline: "Kỹ sư phần mềm",
        email: "tuyet@example.com",
        phone: "0900 000 789",
        location: "Đà Nẵng, Việt Nam",
        links: ["https://github.com/tuyet-example"],
    },
    summary: "Kỹ sư với kinh nghiệm xây dựng hệ thống thương mại điện tử.",
    experience: [
        {
            id: "job-1",
            title: "Kỹ sư phần mềm",
            company: "Công ty Cổ phần Biển Xanh",
            location: "Đà Nẵng",
            startDate: "2021-03",
            endDate: "",
            isCurrent: true,
            highlights: [
                "Giảm thời gian phản hồi từ 300 ms → 90 ms.",
                "Hướng dẫn những kỹ sư mới.",
            ],
        },
    ],
    education: [
        {
            id: "school-1",
            school: "Đại học Đà Nẵng",
            degree: "Cử nhân Công nghệ thông tin",
            location: "",
            startDate: "2016",
            endDate: "2020",
            isCurrent: false,
            details: [],
        },
    ],
    skills: [{ id: "skill-1", category: "Ngôn ngữ", items: ["TypeScript", "Go"] }],
    projects: [
        {
            id: "project-1",
            name: "Chợ Quê",
            role: "",
            url: "https://example.com/cho-que",
            startDate: "",
            endDate: "2022",
            isCurrent: false,
            highlights: ["Sàn giao dịch nông sản cho hộ gia đình."],
        },
    ],
    other: [{ id: "other-1", title: "Chứng chỉ", lines: ["IELTS 7.5"] }],
};
