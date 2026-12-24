import { describe, expect, it } from "vitest";
import { matchHeading } from "../../src/parser/headings.js";

describe("matchHeading", () => {
    it.each([
        ["WORK EXPERIENCE", "experience"],
        ["E D U C A T I O N", "education"],
        ["Skills & Tools", "skills"],
        ["Kinh nghiệm làm việc", "experience"],
        ["DỰ ÁN", "projects"],
        ["Mục tiêu nghề nghiệp", "summary"],
        ["Certifications", "other"],
    ])("recognises %s", (text, kind) => {
        expect(matchHeading(text)).toBe(kind);
    });

    it.each(["Skills: Java, Go", "Experience with large teams", "Project Manager"])(
        'does not treat "%s" as a heading',
        (text) => {
            expect(matchHeading(text)).toBeUndefined();
        },
    );
});
