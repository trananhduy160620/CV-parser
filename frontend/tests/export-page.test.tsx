import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ApiError } from "../src/api/client";
import { exportCv, getCv } from "../src/api/cvs";
import type { CvIssue } from "../src/api/cv-types";
import { placeOf } from "../src/export/issues";
import { ExportPage } from "../src/pages/export-page";
import { sampleCv } from "./sample-cv";

vi.mock("../src/api/cvs");
const makePdf = vi.mocked(exportCv);

const flush = () => act(async () => {});
const downloadLink = () => screen.queryByRole("link", { name: "Download PDF" });

async function open(address = "/cvs/7/export") {
    const page = render(
        <MemoryRouter initialEntries={[address]}>
            <Routes>
                <Route path="/cvs/:id/export" element={<ExportPage isConnected />} />
            </Routes>
        </MemoryRouter>,
    );
    await flush();
    return page;
}

/** Pretends to be a computer whose browser has a PDF viewer. jsdom has none. */
function withPdfViewer() {
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    Object.defineProperty(navigator, "pdfViewerEnabled", { value: true, configurable: true });
}

let count = 0;

beforeEach(() => {
    count = 0;
    vi.mocked(getCv).mockReset().mockResolvedValue(sampleCv());
    makePdf.mockReset().mockResolvedValue(new Blob(["%PDF-"]));
    URL.createObjectURL = vi.fn(() => `blob:pdf-${++count}`);
    URL.revokeObjectURL = vi.fn();
});

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    Reflect.deleteProperty(navigator, "pdfViewerEnabled");
});

it("shows the PDF and downloads it under the name of the person", async () => {
    withPdfViewer();
    await open();
    expect(screen.getByTitle("Your CV as a PDF").getAttribute("src")).toContain("blob:pdf-1");
    expect(downloadLink()!.getAttribute("href")).toBe("blob:pdf-1");
    expect(downloadLink()!.getAttribute("download")).toBe("Lan Pham.pdf");
});

it("shows the preview where the browser cannot show a PDF", async () => {
    await open();
    expect(screen.queryByTitle("Your CV as a PDF")).toBeNull();
    expect(screen.getByRole("heading", { name: "Experience" })).toBeTruthy();
    expect(downloadLink()).toBeTruthy();
});

it("makes a new PDF for another language and never offers the old one", async () => {
    await open();
    makePdf.mockReturnValue(new Promise(() => {}));
    fireEvent.click(screen.getByLabelText("Tiếng Việt"));
    await flush();
    expect(makePdf).toHaveBeenLastCalledWith("7", "vi", expect.anything());
    expect(downloadLink()).toBeNull();
    expect(screen.getByRole("button", { name: "Preparing your PDF…" })).toBeTruthy();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:pdf-1");
    expect(screen.getByRole("heading", { name: "Kinh nghiệm làm việc" })).toBeTruthy();
});

it("keeps the language of the address", async () => {
    await open("/cvs/7/export?lang=vi");
    expect(makePdf.mock.calls[0]![1]).toBe("vi");
});

it("can repeat a failed request", async () => {
    makePdf.mockRejectedValueOnce(new ApiError(0, "NO_CONNECTION", "No connection."));
    await open();
    expect(screen.getByRole("alert").textContent).toContain("No connection.");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await flush();
    expect(downloadLink()).toBeTruthy();
});

it("explains characters that the font cannot print, without a useless retry", async () => {
    withPdfViewer();
    makePdf.mockRejectedValue(new ApiError(422, "UNSUPPORTED_CHARACTERS", "Remove 🚀."));
    await open();
    expect(screen.getByRole("alert").textContent).toBe("Remove 🚀.");
    expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
    expect(screen.getByRole("region", { name: "Preview" })).toBeTruthy();
});

it("links each problem to its section", async () => {
    const issues: CvIssue[] = [
        { path: "contact.email", message: "Enter a valid email address." },
        { path: "experience.1.endDate", message: "Add an end date." },
    ];
    vi.mocked(getCv).mockResolvedValue({ ...sampleCv(), issues });
    await open();
    expect(screen.getByRole("link", { name: /^Contact/ }).getAttribute("href")).toBe(
        "/cvs/7?section=contact",
    );
    const job = screen.getByRole("link", { name: /Experience: Tester/ });
    expect(job.textContent).toContain("Add an end date.");
    expect(job.getAttribute("href")).toBe("/cvs/7?section=experience");
});

it("names only the section when the entry has no name", () => {
    const { content } = sampleCv();
    expect(placeOf({ path: "projects.0.name", message: "" }, content).label).toBe("Projects");
});

it("says so when the CV does not exist", async () => {
    vi.mocked(getCv).mockRejectedValue(new ApiError(404, "CV_NOT_FOUND", "…"));
    await open();
    expect(screen.getByRole("link", { name: "Upload a CV" })).toBeTruthy();
    expect(makePdf).not.toHaveBeenCalled();
});
