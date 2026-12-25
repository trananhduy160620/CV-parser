import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ApiError } from "../src/api/client";
import { listCvs, uploadCv } from "../src/api/cvs";
import { UploadPage } from "../src/pages/upload-page";

vi.mock("../src/api/session");
vi.mock("../src/api/cvs");
const upload = vi.mocked(uploadCv);

const pdf = new File(["%PDF-1.7"], "My CV.pdf", { type: "application/pdf" });
const flush = () => act(async () => {});

async function open() {
    const page = render(
        <MemoryRouter>
            <Routes>
                <Route path="/" element={<UploadPage isConnected />} />
                <Route path="/cvs/:id" element={<p>Editor</p>} />
            </Routes>
        </MemoryRouter>,
    );
    await flush();
    return page;
}

async function choose(...files: File[]) {
    fireEvent.change(screen.getByLabelText("Choose a PDF"), { target: { files } });
    await flush();
}

beforeEach(() => {
    upload.mockReset();
    vi.mocked(listCvs).mockReset().mockResolvedValue([]);
});
afterEach(cleanup);

it("shows the file, its progress and then opens the editor", async () => {
    let finish: (cv: { id: string }) => void;
    upload.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    await open();
    await choose(pdf);
    expect(screen.getByText("My CV.pdf")).toBeTruthy();

    const { onProgress } = upload.mock.calls[0]![1];
    act(() => onProgress(0.4));
    expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("40");
    act(() => onProgress(1));
    expect(screen.getByRole("status").textContent).toBe("Reading your CV");

    finish!({ id: "7" });
    await flush();
    expect(screen.getByText("Editor")).toBeTruthy();
});

it("accepts a dropped file", async () => {
    upload.mockResolvedValue({ id: "7" });
    await open();
    fireEvent.drop(screen.getByTestId("drop-area"), { dataTransfer: { files: [pdf] } });
    await flush();
    expect(screen.getByText("Editor")).toBeTruthy();
});

it("shows the reason from the API and lets the visitor choose again", async () => {
    upload.mockRejectedValueOnce(new ApiError(422, "NO_TEXT_IN_PDF", "It looks like a scan."));
    await open();
    await choose(pdf);
    expect(screen.getByRole("alert").textContent).toBe("It looks like a scan.");
    expect(document.activeElement).toBe(screen.getByLabelText("Choose a PDF"));
});

it("does not send a wrong file or several files", async () => {
    await open();
    await choose(new File(["x"], "photo.png", { type: "image/png" }));
    expect(screen.getByRole("alert").textContent).toContain("not a PDF");
    await choose(pdf, pdf);
    expect(screen.getByRole("alert").textContent).toContain("one file");
    expect(upload).not.toHaveBeenCalled();
});

it("stops the upload when the visitor leaves the page", async () => {
    upload.mockReturnValue(new Promise(() => {}));
    const page = await open();
    await choose(pdf);
    page.unmount();
    expect(upload.mock.calls[0]![1].signal.aborted).toBe(true);
});

it("links to the saved CVs", async () => {
    const date = "2026-12-25T02:00:00.000Z";
    vi.mocked(listCvs).mockResolvedValue([
        { id: "3", fileName: "Old CV.pdf", fileSize: 1000, createdAt: date, updatedAt: date },
    ]);
    await open();
    expect(screen.getByRole("link", { name: /Old CV\.pdf/ }).getAttribute("href")).toBe("/cvs/3");
});
