import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../src/api/client";
import { deleteCv, getCv, saveCv } from "../src/api/cvs";
import type { CvIssue } from "../src/api/cv-types";
import { SAVE_DELAY_MS } from "../src/editor/autosave";
import { EditorPage } from "../src/pages/editor-page";
import { sampleCv } from "./sample-cv";

vi.mock("../src/api/cvs");
const save = vi.mocked(saveCv);

const wait = (ms = 0) => act(() => vi.advanceTimersByTimeAsync(ms));
const type = (label: string, value: string) =>
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const form = () => within(screen.getByRole("region", { name: "Experience" }));
const preview = () => within(screen.getByRole("region", { name: "Preview" }));
const titles = () =>
    form()
        .getAllByRole("heading", { level: 3 })
        .map((h) => h.textContent);
const savedContent = () => save.mock.calls.at(-1)![1];

async function open(section = "contact") {
    render(
        <MemoryRouter initialEntries={[`/cvs/7?section=${section}`]}>
            <Routes>
                <Route path="/" element={<p>Upload page</p>} />
                <Route path="/cvs/:id" element={<EditorPage isConnected />} />
                <Route path="/cvs/:id/export" element={<p>Export page</p>} />
            </Routes>
        </MemoryRouter>,
    );
    await wait();
}

/** The API stub accepts every save and reports these problems. */
const answerWith = (issues: CvIssue[]) =>
    save.mockImplementation(async (_id, content) => ({ ...sampleCv(), content, issues }));

beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
    vi.mocked(getCv).mockReset().mockResolvedValue(sampleCv());
    vi.mocked(deleteCv).mockReset().mockResolvedValue();
    save.mockReset();
    answerWith([]);
    // jsdom has no modal dialogs.
    HTMLDialogElement.prototype.showModal = function () {
        this.open = true;
    };
});

afterEach(() => {
    cleanup();
    vi.useRealTimers();
});

describe("saving", () => {
    it("saves an edit and shows when it is done", async () => {
        await open();
        type("Full name", "Phạm Lan");
        expect(screen.getByText("Saving…")).toBeTruthy();
        await wait(SAVE_DELAY_MS);
        expect(savedContent().contact.fullName).toBe("Phạm Lan");
        expect(screen.getByText("✓ Saved")).toBeTruthy();
    });

    it("shows the problems that the API found beside the field", async () => {
        answerWith([{ path: "contact.email", message: "Enter a valid email address." }]);
        await open();
        type("Email", "lan@");
        await wait(SAVE_DELAY_MS);
        const email = screen.getByLabelText("Email");
        expect(email.getAttribute("aria-invalid")).toBe("true");
        const message = document.getElementById(email.getAttribute("aria-describedby")!);
        expect(message?.textContent).toBe("Enter a valid email address.");
    });

    it("explains a failed save and can repeat it", async () => {
        save.mockRejectedValueOnce(new ApiError(0, "NO_CONNECTION", "No connection."));
        await open();
        type("Phone", "0900000000");
        await wait(SAVE_DELAY_MS);
        expect(screen.getByText("Not saved. No connection.")).toBeTruthy();
        click("Try again");
        await wait();
        expect(savedContent().contact.phone).toBe("0900000000");
        expect(screen.getByText("✓ Saved")).toBeTruthy();
    });

    it("saves before it opens the export, and stays here when that fails", async () => {
        save.mockRejectedValueOnce(new ApiError(0, "NO_CONNECTION", "No connection."));
        await open();
        type("Full name", "New");
        click("Export");
        await wait();
        expect(screen.queryByText("Export page")).toBeNull();
        click("Export");
        await wait();
        expect(screen.getByText("Export page")).toBeTruthy();
        expect(save).toHaveBeenCalledTimes(2);
    });
});

describe("links", () => {
    const contact = () => within(screen.getByRole("region", { name: "Contact" }));

    it("shows the name of a link and its address only while editing", async () => {
        await open();
        click("Add a link");
        const input = screen.getByLabelText("Address of link 1");
        expect(document.activeElement).toBe(input);
        type("Address of link 1", "https://github.com/lan");
        fireEvent.submit(input);
        expect(screen.queryByLabelText("Address of link 1")).toBeNull();
        const link = contact().getByRole("link", { name: /^GitHub/ });
        expect(link.getAttribute("href")).toBe("https://github.com/lan");
        expect(document.activeElement).toBe(screen.getByRole("button", { name: "Edit GitHub" }));
        await wait(SAVE_DELAY_MS);
        expect(savedContent().contact.links).toEqual(["https://github.com/lan"]);

        click("Edit GitHub");
        expect(screen.getByLabelText<HTMLInputElement>("Address of link 1").value).toBe(
            "https://github.com/lan",
        );
        click("Remove GitHub");
        expect(contact().queryByRole("link")).toBeNull();
    });

    it("shows a problem at the right link, although blank ones are not saved", async () => {
        answerWith([{ path: "contact.links.0", message: "Enter a valid web address." }]);
        await open();
        click("Add a link");
        click("Add a link");
        type("Address of link 2", "my site");
        await wait(SAVE_DELAY_MS);
        expect(screen.getByLabelText("Address of link 1").getAttribute("aria-invalid")).toBeNull();
        expect(screen.getByLabelText("Address of link 2").getAttribute("aria-invalid")).toBe(
            "true",
        );
    });
});

describe("entries", () => {
    it("adds, moves and removes entries, and can undo a removal", async () => {
        await open("experience");
        click("Move Tester up");
        expect(titles()).toEqual(["Tester", "Developer"]);
        click("Remove Tester");
        expect(titles()).toEqual(["Developer"]);
        click("Undo");
        expect(titles()).toEqual(["Tester", "Developer"]);
        click("Add a job");
        expect(titles()).toEqual(["Tester", "Developer", "New job"]);
        await wait(SAVE_DELAY_MS);
        expect(savedContent().experience.map(({ title }) => title)).toEqual([
            "Tester",
            "Developer",
            "",
        ]);
    });

    it("edits dates and clears the end date of a current job", async () => {
        await open("experience");
        const job = within(screen.getAllByRole("listitem").find((li) => li.querySelector("h3"))!);
        const choose = (label: string, value: string) =>
            fireEvent.change(job.getByLabelText(label), { target: { value } });
        choose("Start: year", "2020");
        choose("End: month", "05");
        await wait(SAVE_DELAY_MS);
        expect(savedContent().experience[0]).toMatchObject({
            startDate: "2020-03",
            endDate: "2022-05",
        });
        fireEvent.click(job.getByLabelText("I work here now"));
        await wait(SAVE_DELAY_MS);
        expect(savedContent().experience[0]).toMatchObject({ endDate: "", isCurrent: true });
    });
});

describe("sections", () => {
    it("marks what the parser was unsure about until the visitor confirms it", async () => {
        await open("experience");
        expect(screen.getByText("A job has no description.")).toBeTruthy();
        click("Looks good");
        expect(screen.queryByText("A job has no description.")).toBeNull();
        expect(screen.getByRole("button", { name: "Experience" })).toBeTruthy();
        expect(localStorage.getItem("checked-sections:7")).toContain("experience");
    });

    it.each(["Contact", "Summary", "Education", "Skills", "Projects", "Additional information"])(
        "opens %s",
        async (label) => {
            await open("experience");
            click(new RegExp(`^${label}`));
            expect(screen.getByRole("heading", { level: 2, name: label })).toBeTruthy();
        },
    );
});

describe("preview", () => {
    it("shows an edit at once, before it is saved", async () => {
        await open();
        type("Full name", "Phạm Lan");
        expect(preview().getByText("Phạm Lan")).toBeTruthy();
        expect(save).not.toHaveBeenCalled();
    });

    it("can take the place of the form on a small screen", async () => {
        await open();
        const pressed = () =>
            screen.getAllByRole("button", { pressed: true }).map((b) => b.textContent);
        expect(pressed()).toEqual(["Edit"]);
        click("Preview");
        expect(pressed()).toEqual(["Preview"]);
    });
});

describe("the CV itself", () => {
    it("is deleted only after a confirmation", async () => {
        await open();
        click("Delete");
        expect(deleteCv).not.toHaveBeenCalled();
        click("Delete CV");
        await wait();
        expect(deleteCv).toHaveBeenCalledWith("7");
        expect(screen.getByText("Upload page")).toBeTruthy();
    });

    it("may not exist", async () => {
        vi.mocked(getCv).mockRejectedValue(new ApiError(404, "CV_NOT_FOUND", "…"));
        await open();
        expect(screen.getByRole("link", { name: "Upload a CV" })).toBeTruthy();
    });

    it("can be loaded again after a failure", async () => {
        vi.mocked(getCv).mockRejectedValueOnce(new ApiError(502, "UNEXPECTED_RESPONSE", "Oops."));
        await open();
        expect(screen.getByRole("alert").textContent).toContain("Oops.");
        click("Try again");
        await wait();
        expect(screen.getByLabelText("Full name")).toBeTruthy();
    });
});
