import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { CvContent } from "../src/api/cv-types";
import { CvPreview } from "../src/preview/cv-preview";
import { describeLinks } from "../src/preview/links";
import { formatPeriod } from "../src/preview/period";
import { sampleCv } from "./sample-cv";

afterEach(cleanup);

const show = (changes: Partial<CvContent>) =>
    render(<CvPreview content={{ ...sampleCv().content, ...changes }} />);

const job = sampleCv().content.experience[0]!;
const noDates = { startDate: "", endDate: "", isCurrent: false };

describe("formatPeriod", () => {
    it.each([
        [{ startDate: "2021-03", endDate: "2022", isCurrent: false }, "03/2021 – 2022"],
        [{ startDate: "2021-03", endDate: "", isCurrent: true }, "03/2021 – Present"],
        [{ startDate: "", endDate: "2022-01", isCurrent: false }, "01/2022"],
        [noDates, ""],
    ])("prints %o as %s", (period, expected) => {
        expect(formatPeriod(period, "Present")).toBe(expected);
    });
});

describe("describeLinks", () => {
    const textsOf = (...links: string[]) => describeLinks(links).map(({ text }) => text);

    it("names the sites it knows and shortens other addresses", () => {
        expect(
            textsOf("https://www.github.com/lan", "vn.linkedin.com/in/lan", "https://lan.dev/cv/"),
        ).toEqual(["GitHub", "LinkedIn", "lan.dev/cv"]);
    });

    it("tells two links to one site apart", () => {
        expect(textsOf("github.com/lan", "github.com/shop")).toEqual([
            "github.com/lan",
            "github.com/shop",
        ]);
    });

    it("is not fooled by a similar address", () => {
        expect(textsOf("notgithub.com/lan")).toEqual(["notgithub.com/lan"]);
    });

    it("makes only web addresses clickable", () => {
        expect(describeLinks(["github.com/lan", "javascript:alert(1)", "my site"])).toEqual([
            { text: "GitHub", href: "https://github.com/lan" },
            { text: "javascript:alert(1)" },
            { text: "my site" },
        ]);
    });
});

describe("CvPreview", () => {
    it("opens links in a new tab", () => {
        show({ contact: { ...sampleCv().content.contact, links: ["github.com/lan"] } });
        const link = screen.getByRole("link", { name: "GitHub" });
        expect(link.getAttribute("href")).toBe("https://github.com/lan");
        expect(link.getAttribute("target")).toBe("_blank");
    });

    it("can print Vietnamese headings", () => {
        render(<CvPreview content={sampleCv().content} lang="vi" />);
        expect(screen.getByRole("heading", { level: 3 }).textContent).toBe("Kinh nghiệm làm việc");
    });

    it("uses the order of the PDF and leaves out empty sections", () => {
        show({
            summary: "Tester from Huế",
            education: [
                { ...noDates, id: "e", school: "", degree: "BSc", location: "", details: [] },
            ],
            projects: [{ ...noDates, id: "p", name: "Shop", role: "", url: "", highlights: [] }],
            other: [{ id: "o", title: "Languages", lines: ["English"] }],
        });
        const headings = screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent);
        expect(headings).toEqual(["Summary", "Experience", "Projects", "Education", "Languages"]);
    });

    it("uses the company as the title when a job has none", () => {
        show({ experience: [{ ...job, title: "", location: "Hà Nội" }] });
        expect(screen.getByRole("heading", { level: 4 }).textContent).toBe("Example Ltd");
        expect(screen.getByText("Hà Nội")).toBeTruthy();
    });

    it("does not show the blank lines of a list that is being typed", () => {
        show({ experience: [{ ...job, highlights: ["Built things", "", " "] }] });
        expect(screen.getAllByRole("listitem")).toHaveLength(1);
    });

    it("prints skills with and without a category", () => {
        const { container } = show({
            skills: [
                { id: "a", category: "Web", items: ["React", "CSS"] },
                { id: "b", category: "", items: ["Git"] },
                { id: "c", category: "Docker", items: [] },
            ],
        });
        const lines = [...container.querySelectorAll('[data-section="skills"] p')];
        expect(lines.map((p) => p.textContent)).toEqual(["Web: React, CSS", "Git", "Docker"]);
    });

    it("says so when the CV is empty", () => {
        show({
            contact: { ...sampleCv().content.contact, fullName: "", email: "" },
            experience: [],
        });
        expect(screen.getByText(/Your CV is empty/)).toBeTruthy();
    });
});
