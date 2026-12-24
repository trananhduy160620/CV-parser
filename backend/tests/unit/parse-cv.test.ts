import { describe, expect, it, vi } from "vitest";
import { extractPdf } from "../../src/parser/extract-pdf.js";
import { parseCv } from "../../src/parser/parse-cv.js";
import { parseWithRules } from "../../src/parser/parse-with-rules.js";
import {
    createPdf,
    createScannedPdf,
    marcusDraft,
    readFixture,
    vietnameseCv,
} from "../helpers/fixtures.js";
import { renderCvPdf } from "../../src/export/render-pdf.js";

describe("rules parser on the sample CVs", () => {
    it("reads a single-column CV with several roles at one company", async () => {
        const { content, report } = await parseCv(readFixture("single-column-en"));

        expect(content.contact).toEqual({
            fullName: "Marcus Delaney",
            headline: "Senior Backend Engineer",
            email: "marcus.delaney@example.com",
            phone: "+44 7700 900123",
            location: "London, UK",
            // The LinkedIn address exists only as the target of a clickable word.
            links: [
                "github.com/mdelaney-example",
                "https://www.linkedin.com/in/marcus-delaney-example",
            ],
        });
        expect(content.experience).toMatchObject([
            {
                title: "Senior Backend Engineer",
                company: "Northwind Payments Ltd",
                location: "London, UK",
                startDate: "2021-03",
                isCurrent: true,
            },
            {
                title: "Backend Engineer",
                company: "Northwind Payments Ltd",
                startDate: "2019-01",
                endDate: "2021-02",
            },
            {
                title: "Software Developer",
                company: "Harbour Logistics",
                startDate: "2016-09",
                endDate: "2018-12",
            },
        ]);
        expect(content.experience.map((job) => job.highlights.length)).toEqual([2, 2, 1]);
        expect(content.education).toMatchObject([
            { school: "University of Bristol", startDate: "2013", endDate: "2016" },
        ]);
        expect(content.skills.map((group) => group.category)).toEqual([
            "Languages",
            "Infrastructure",
            "Databases",
        ]);
        expect(content.projects.map((project) => project.name)).toEqual([
            "Ledgerlite",
            "Queue Inspector",
        ]);
        expect(content.other).toMatchObject([{ title: "CERTIFICATIONS" }]);
        expect(report.source).toBe("rules");
    });

    it("keeps the columns of a sidebar layout apart", async () => {
        const { content } = await parseCv(readFixture("two-column-en"));

        expect(content.contact).toMatchObject({
            fullName: "Priya Raman",
            email: "priya.raman@example.org",
            location: "San Francisco, CA",
        });
        expect(content.experience.map((job) => [job.title, job.company])).toEqual([
            ["Lead Product Designer", "Clearwell Health"],
            ["Product Designer", "Fernhill Bank"],
            ["Junior Designer", "Studio Quill"],
        ]);
        expect(content.experience[0]!.highlights).toHaveLength(2);
        expect(content.education).toMatchObject([
            { school: "Rhode Island School of Design", degree: "BFA Graphic Design" },
        ]);
        expect(content.skills[0]!.items).toHaveLength(5);
        expect(content.projects).toMatchObject([
            { name: "Contrast Buddy", url: "https://github.com/priya-example/contrast-buddy" },
            { name: "Open Clinic Icons" },
        ]);
    });

    it("reads a Vietnamese CV", async () => {
        const { content } = await parseCv(readFixture("vietnamese"));

        expect(content.contact).toMatchObject({
            fullName: "Trần Thị Mỹ Duyên",
            phone: "0900 000 123",
            location: "Quận 7, TP. Hồ Chí Minh",
        });
        expect(content.experience).toMatchObject([
            {
                title: "Lập trình viên Frontend",
                company: "Công ty Cổ phần Phần mềm Sao Mai",
                startDate: "2022-03",
                isCurrent: true,
            },
            { title: "Thực tập sinh lập trình web", startDate: "2020-07", endDate: "2022-02" },
        ]);
        expect(content.education[0]).toMatchObject({
            school: "Đại học Bách Khoa TP. Hồ Chí Minh",
            degree: "Kỹ sư Khoa học Máy tính",
            details: ["GPA: 3.4/4.0"],
        });
        expect(content.skills[1]).toMatchObject({ category: "Thư viện" });
    });

    it("marks missing sections in the report", async () => {
        const pdf = await createPdf((doc) => {
            doc.fontSize(20).text("Jane Example").fontSize(10).text("jane@example.com");
            doc.moveDown().fontSize(14).text("Education").fontSize(10);
            doc.text("Example University").text("BSc Mathematics, 2015 - 2018");
        });
        const { report } = await parseCv(pdf);
        expect(report.sections.experience.level).toBe("missing");
        expect(report.sections.contact).toMatchObject({
            level: "medium",
            reasons: ["No phone number was found."],
        });
    });
});

describe("PDFs that cannot be read", () => {
    it("explains that a scan has no text", async () => {
        await expect(parseCv(await createScannedPdf())).rejects.toMatchObject({
            code: "NO_TEXT_IN_PDF",
        });
    });

    it("explains that a file is damaged", async () => {
        await expect(parseCv(Buffer.from("%PDF-1.7 broken"))).rejects.toMatchObject({
            code: "PDF_UNREADABLE",
        });
    });

    it("explains that a file is password protected", async () => {
        const pdf = await createPdf((doc) => doc.text("Secret"), { userPassword: "secret" });
        await expect(parseCv(pdf)).rejects.toMatchObject({ code: "PDF_PROTECTED" });
    });
});

describe("LLM result", () => {
    // The exported PDF of a known CV, so that a perfect answer is known too.
    const pdf = renderCvPdf(vietnameseCv, "vi");

    it("is used when it is complete", async () => {
        const llm = vi.fn(async () => structuredClone(vietnameseCv));
        const { content, report } = await parseCv(await pdf, { llm });
        expect(report.source).toBe("llm");
        expect(content.experience[0]!.company).toBe("Công ty Cổ phần Biển Xanh");
        expect(llm).toHaveBeenCalledWith(expect.stringContaining("Biển Xanh"));
    });

    it("keeps a line that the LLM left out", async () => {
        const sample = readFixture("vietnamese");
        const answer = parseWithRules(await extractPdf(sample));
        answer.other = answer.other.filter((section) => section.title !== "Additional information");

        const { content, report } = await parseCv(sample, { llm: async () => answer });
        expect(report.source).toBe("llm");
        expect(content.other.at(-1)).toMatchObject({
            title: "Additional information",
            lines: ["Ngày sinh: 15/08/1998"],
        });
    });

    it.each(["single-column-en", "two-column-en"] as const)(
        "adds nothing when the answer for %s is complete",
        async (name) => {
            const answer = parseWithRules(await extractPdf(readFixture(name)));
            const { content, report } = await parseCv(readFixture(name), {
                llm: async () => answer,
            });
            expect(report.source).toBe("llm");
            expect(content.other).toHaveLength(answer.other.length);
        },
    );

    it("never introduces an email or phone number that is not in the PDF", async () => {
        const answer = structuredClone(vietnameseCv);
        answer.contact.email = "invented@example.com";
        answer.contact.phone = "0123 456 789";
        const { content } = await parseCv(await pdf, { llm: async () => answer });
        expect(content.contact).toMatchObject({
            email: "tuyet@example.com",
            phone: "0900 000 789",
        });
    });

    it("lowers the confidence of a section with invented text", async () => {
        const answer = structuredClone(vietnameseCv);
        answer.experience[0]!.highlights = ["Won an award in Paris.", "Led forty people."];
        const { report } = await parseCv(await pdf, { llm: async () => answer });
        expect(report.source).toBe("llm");
        expect(report.sections.experience.level).not.toBe("high");
    });

    it.each([
        ["fails", () => Promise.reject(new Error("quota"))],
        ["drops most of the CV", () => Promise.resolve(marcusDraft)],
    ])("is replaced by the rules when the LLM %s", async (_case, llm) => {
        const onLlmFailure = vi.fn();
        const { content, report } = await parseCv(await pdf, { llm, onLlmFailure });
        expect(report.source).toBe("rules");
        expect(content.contact.fullName).toBe("Nguyễn Thị Ánh Tuyết");
        expect(onLlmFailure).toHaveBeenCalledOnce();
    });
});
