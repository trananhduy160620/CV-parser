import { describe, expect, it } from "vitest";
import { findFileProblem, formatFileSize } from "../src/upload/file";

const file = (size: number, name = "cv.pdf", type = "application/pdf") =>
    new File([new Uint8Array(size)], name, { type });

const LIMIT = 5 * 1024 * 1024;

describe("findFileProblem", () => {
    it.each([
        ["a PDF", file(10)],
        ["exactly 5 MB", file(LIMIT)],
        ["a PDF whose type the browser does not know", file(10, "CV.PDF", "")],
    ])("accepts %s", (_name, input) => expect(findFileProblem(input)).toBeUndefined());

    it.each([
        ["another type", file(10, "cv.docx", "application/msword"), "not a PDF"],
        ["an empty file", file(0), "empty"],
        ["more than 5 MB", file(LIMIT + 1), "larger than 5 MB"],
    ])("rejects %s", (_name, input, message) => expect(findFileProblem(input)).toContain(message));
});

it("formats sizes for people", () => {
    expect([10, 340 * 1024, 1.25 * 1024 * 1024].map(formatFileSize)).toEqual([
        "1 KB",
        "340 KB",
        "1.3 MB",
    ]);
});
