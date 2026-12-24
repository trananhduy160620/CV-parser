import { describe, expect, it } from "vitest";
import { parseCv } from "../../src/parser/parse-cv.js";
import { createPdf } from "../helpers/fixtures.js";

/** Layouts found in real CVs, rebuilt here with invented people. */

interface Run {
    text: string;
    x: number;
    size?: number;
    bold?: boolean;
    link?: string;
}

/** Each row is a list of texts at exact positions. A number adds empty space. */
async function parseRows(rows: (Run[] | number)[]) {
    const pdf = await createPdf(
        (doc) => {
            let y = 40;
            for (const row of rows) {
                if (typeof row === "number") {
                    y += row;
                    continue;
                }
                for (const { text, x, size = 10, bold = false, link } of row) {
                    doc.font(bold ? "Helvetica-Bold" : "Helvetica").fontSize(size);
                    // Put every size on the same baseline, as a word processor does.
                    doc.text(text, x, y, { lineBreak: false, baseline: "alphabetic" });
                    if (link) doc.link(x, y - size, doc.widthOfString(text), size, link);
                }
                y += 13;
            }
        },
        { size: "A4", margin: 0 },
    );
    return (await parseCv(pdf)).content;
}

const heading = (text: string): Run[] => [{ text, x: 50, size: 13, bold: true }];
const NAME: (Run[] | number)[] = [[{ text: "Robin Example", x: 240, size: 20, bold: true }], 14];

describe("experience", () => {
    it("joins a wrapped item whose bullet is larger than its text", async () => {
        const { experience } = await parseRows([
            ...NAME,
            heading("EXPERIENCE"),
            [{ text: "Developer at Example Labs, 2020 - 2022", x: 50, bold: true }],
            [
                { text: "•", x: 60, size: 10 },
                {
                    text: "Built the booking service used by every branch and moved it to",
                    x: 74,
                    size: 9.5,
                },
            ],
            [{ text: "a new platform.", x: 74, size: 9.5 }],
            [
                { text: "•", x: 60, size: 10 },
                { text: "Wrote the tests.", x: 74, size: 9.5 },
            ],
        ]);
        expect(experience[0]!.highlights).toEqual([
            "Built the booking service used by every branch and moved it to a new platform.",
            "Wrote the tests.",
        ]);
    });
});
