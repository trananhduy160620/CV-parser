import { describe, expect, it } from "vitest";
import type { CvContent } from "../../src/cv/cv.schema.js";
import { renderCvPdf } from "../../src/export/render-pdf.js";
import { extractPdf } from "../../src/parser/extract-pdf.js";
import { parseCv } from "../../src/parser/parse-cv.js";
import { vietnameseCv } from "../helpers/fixtures.js";

/** Ids are new on every parse. */
const withoutIds = (cv: CvContent): unknown =>
    JSON.parse(JSON.stringify(cv, (key, value: unknown) => (key === "id" ? undefined : value)));

describe("renderCvPdf", () => {
    it("prints exactly the content, so parsing the export returns the same CV", async () => {
        const { content } = await parseCv(await renderCvPdf(vietnameseCv, "vi"));
        expect(withoutIds(content)).toEqual(withoutIds(vietnameseCv));
    });

    it("prints accents typed as separate characters", async () => {
        const cv = structuredClone(vietnameseCv);
        cv.contact.fullName = cv.contact.fullName.normalize("NFD");
        const { lines } = await extractPdf(await renderCvPdf(cv, "vi"));
        expect(lines[0]!.text).toBe("Nguyễn Thị Ánh Tuyết");
    });

    it("hides addresses behind clickable names", async () => {
        const cv = structuredClone(vietnameseCv);
        cv.contact.links = [
            "github.com/tuyet-example",
            "https://tuyet.dev/",
            "javascript:alert(1)",
        ];
        const { lines, links } = await extractPdf(await renderCvPdf(cv, "vi"));
        const contact = lines[2]!.text;
        expect(contact).toMatch(/GitHub.*tuyet\.dev.*javascript:alert\(1\)$/);
        expect(contact).not.toContain("github.com");
        expect([...new Set(links)]).toEqual([
            "https://github.com/tuyet-example",
            "https://tuyet.dev/",
        ]);
    });

    it("continues on further pages without losing lines", async () => {
        const cv = structuredClone(vietnameseCv);
        cv.experience[0]!.highlights = Array.from(
            { length: 120 },
            (_, i) => `Kết quả số ${i + 1}.`,
        );
        const { lines } = await extractPdf(await renderCvPdf(cv, "en"));
        const text = lines.map((line) => line.text).join("\n");
        for (const highlight of cv.experience[0]!.highlights) expect(text).toContain(highlight);
    });

    it("refuses characters that the font cannot print", async () => {
        const cv = structuredClone(vietnameseCv);
        cv.summary = "Great 🚀";
        await expect(renderCvPdf(cv, "en")).rejects.toMatchObject({
            code: "UNSUPPORTED_CHARACTERS",
            details: { characters: ["🚀"] },
        });
    });
});
