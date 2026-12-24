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

describe("contact line", () => {
    it("reads the suburb and state, and skips user names that belong to a link", async () => {
        const { contact, other } = await parseRows([
            ...NAME,
            [{ text: "Web Developer", x: 250, size: 13 }],
            12,
            [
                { text: "robin@example.com", x: 50 },
                { text: "+61400000123", x: 180 },
                { text: "Geelong, VIC", x: 280 },
                {
                    text: "robin-example-1",
                    x: 370,
                    link: "https://linkedin.com/in/robin-example-1",
                },
                { text: "robinexample", x: 480, link: "https://github.com/robinexample" },
            ],
            12,
            heading("EDUCATION"),
            [{ text: "Example University", x: 50 }],
        ]);
        expect(contact).toMatchObject({
            location: "Geelong, VIC",
            links: ["https://linkedin.com/in/robin-example-1", "https://github.com/robinexample"],
        });
        expect(other).toEqual([]);
    });
});

describe("skills", () => {
    it("keeps two columns of titled lists apart, also when a list wraps", async () => {
        const { skills } = await parseRows([
            ...NAME,
            heading("SKILLS"),
            [
                { text: "Languages", x: 50, bold: true },
                { text: "Practices", x: 310, bold: true },
            ],
            [
                { text: "TypeScript, Kotlin", x: 50 },
                { text: "Code Review, REST API", x: 310 },
            ],
            [{ text: "Design, Testing", x: 310 }],
            [
                { text: "Databases", x: 50, bold: true },
                { text: "Tools", x: 310, bold: true },
            ],
            [
                { text: "PostgreSQL, Redis", x: 50 },
                { text: "Git, Figma", x: 310 },
            ],
        ]);
        expect(skills.map(({ category, items }) => [category, items])).toEqual([
            ["Languages", ["TypeScript", "Kotlin"]],
            ["Databases", ["PostgreSQL", "Redis"]],
            ["Practices", ["Code Review", "REST API Design", "Testing"]],
            ["Tools", ["Git", "Figma"]],
        ]);
    });

    it("still reads a table with titles on the left and lists on the right", async () => {
        const { skills } = await parseRows([
            ...NAME,
            heading("SKILLS"),
            [
                { text: "Languages", x: 50, bold: true },
                { text: "TypeScript, Kotlin", x: 200 },
            ],
            [
                { text: "Databases", x: 50, bold: true },
                { text: "PostgreSQL, Redis", x: 200 },
            ],
        ]);
        expect(skills.map(({ category, items }) => [category, items])).toEqual([
            ["Languages", ["TypeScript", "Kotlin"]],
            ["Databases", ["PostgreSQL", "Redis"]],
        ]);
    });
});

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

describe("projects", () => {
    it("splits projects with a bold name, a list of tools, a role line and links", async () => {
        const project = (name: string, tools: string, role: string, links: string[]) => [
            10,
            [
                { text: name, x: 50, bold: true },
                { text: `| ${tools}`, x: 160, size: 9 },
            ],
            [
                { text: `Role: ${role} ·`, x: 50, size: 9, bold: true },
                ...links.map((link, index) => ({
                    text: index === 0 ? "Web" : "API",
                    x: 125 + index * 25,
                    size: 9,
                    link,
                })),
            ],
            [
                { text: "•", x: 60, size: 10 },
                { text: "Designed the whole application.", x: 74, size: 9.5 },
            ],
        ];
        const longTools =
            "Next.js · Node.js · PostgreSQL · Redis · Docker · Terraform · Example University";
        const { projects } = await parseRows([
            ...NAME,
            heading("PROJECTS"),
            ...project("Garden Planner", "React · Node.js · Redis", "Solo", [
                "https://github.com/robinexample/garden-web",
                "https://github.com/robinexample/garden-api",
            ]),
            ...project("Tide – Boat Rental", longTools, "Tech Lead", ["https://tide.example.com"]),
        ]);
        expect(projects).toMatchObject([
            {
                name: "Garden Planner",
                role: "Solo",
                url: "https://github.com/robinexample/garden-web",
                highlights: [
                    "React · Node.js · Redis",
                    "Designed the whole application.",
                    "https://github.com/robinexample/garden-api",
                ],
            },
            {
                name: "Tide – Boat Rental",
                role: "Tech Lead",
                url: expect.stringContaining("https://tide.example.com") as string,
                highlights: [longTools, "Designed the whole application."],
            },
        ]);
    });
});

describe("education", () => {
    it("separates degrees that each have one date and a school below", async () => {
        const { education } = await parseRows([
            ...NAME,
            heading("EDUCATION"),
            [
                { text: "Bachelor of Science", x: 50, bold: true },
                { text: "Expected Dec 2026", x: 450, bold: true },
            ],
            [{ text: "Example University · Geelong, VIC", x: 50, size: 9.5 }],
            [
                { text: "Associate Degree in Design", x: 50, bold: true },
                { text: "Aug 2022", x: 480, bold: true },
            ],
            [{ text: "ABCD – University of Examples · Hanoi, Vietnam", x: 50, size: 9.5 }],
        ]);
        expect(education).toMatchObject([
            {
                degree: "Bachelor of Science",
                school: "Example University",
                location: "Geelong, VIC",
                endDate: "2026-12",
            },
            {
                degree: "Associate Degree in Design",
                school: "ABCD – University of Examples",
                location: "Hanoi, Vietnam",
                endDate: "2022-08",
            },
        ]);
    });
});
