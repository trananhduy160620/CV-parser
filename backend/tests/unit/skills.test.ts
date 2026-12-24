import { expect, it } from "vitest";
import { splitItems } from "../../src/parser/skills.js";

it("splits at separators but keeps brackets together", () => {
    expect(splitItems("AWS (EC2, S3), Docker | Go; CI/CD.")).toEqual([
        "AWS (EC2, S3)",
        "Docker",
        "Go",
        "CI/CD",
    ]);
});
