import { describe, expect, it } from "vitest";
import { cvContentSchema } from "../../src/cv/cv.schema.js";
import { findIssues, isBefore } from "../../src/cv/cv.validation.js";
import { vietnameseCv } from "../helpers/fixtures.js";

describe("cvContentSchema", () => {
    it("accepts a complete CV", () => {
        expect(cvContentSchema.safeParse(vietnameseCv).success).toBe(true);
    });

    it("rejects unknown fields, wrong types and impossible dates", () => {
        const job = vietnameseCv.experience[0]!;
        const invalid = [
            { ...vietnameseCv, isAdmin: true },
            { ...vietnameseCv, summary: 42 },
            { ...vietnameseCv, experience: [{ ...job, startDate: "2021-13" }] },
        ];
        for (const content of invalid)
            expect(cvContentSchema.safeParse(content).success).toBe(false);
    });
});

describe("findIssues", () => {
    it("finds nothing wrong with a complete CV", () => {
        expect(findIssues(vietnameseCv)).toEqual([]);
    });

    it("reports an invalid email and an end date before the start date by path", () => {
        const cv = structuredClone(vietnameseCv);
        cv.contact.email = "tuyet@";
        Object.assign(cv.experience[0]!, { isCurrent: false, endDate: "2020-01" });
        expect(findIssues(cv).map((issue) => issue.path)).toEqual([
            "contact.email",
            "experience.0.endDate",
        ]);
    });
});

it("compares dates only at the precision they share", () => {
    expect(isBefore("2020", "2020-05")).toBe(false);
    expect(isBefore("2020-04", "2020-05")).toBe(true);
    expect(isBefore("2019", "2020-05")).toBe(true);
});
