import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../src/api/client";
import { exportCv, getCv, listCvs } from "../src/api/cvs";
import { ensureSession } from "../src/api/session";
import { App } from "../src/app";
import { SLOW_AFTER_MS } from "../src/session/use-session";
import { sampleCv } from "./sample-cv";

vi.mock("../src/api/cvs");
vi.mock("../src/api/session");
const connect = vi.mocked(ensureSession);

const open = (path: string) =>
    render(
        <MemoryRouter initialEntries={[path]}>
            <App />
        </MemoryRouter>,
    );

/** Lets time pass and finished promises reach the page. */
const wait = (ms = 0) => act(() => vi.advanceTimersByTimeAsync(ms));

beforeEach(() => {
    vi.useFakeTimers();
    connect.mockReset().mockResolvedValue();
    vi.mocked(listCvs).mockResolvedValue([]);
    vi.mocked(getCv).mockResolvedValue(sampleCv());
    vi.mocked(exportCv).mockReturnValue(new Promise(() => {}));
});

afterEach(() => {
    cleanup();
    vi.useRealTimers();
});

describe("pages", () => {
    it.each([
        ["/", "Upload your CV and edit it now", "Upload"],
        ["/cvs/1", "Review and edit your CV", "Edit"],
        ["/cvs/1/export", "Export your CV", "Export"],
    ])("%s shows its title and marks the current step", async (path, title, step) => {
        open(path);
        await wait();
        expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(title);
        const current = screen
            .getAllByRole("listitem")
            .filter((item) => item.getAttribute("aria-current") === "step");
        expect(current.map((item) => item.textContent)).toEqual([expect.stringContaining(step)]);
    });

    it("offers a way back from an unknown address", async () => {
        open("/nothing-here");
        await wait();
        expect(screen.getByRole("link", { name: "Go to the upload page" })).toBeTruthy();
    });
});

describe("connection", () => {
    it("says nothing when the server answers quickly", async () => {
        open("/");
        await wait(SLOW_AFTER_MS);
        expect(screen.getByRole("status").textContent).toBe("");
    });

    it("explains a slow start until the server answers", async () => {
        let answer = () => {};
        connect.mockReturnValue(new Promise((resolve) => (answer = resolve)));
        open("/");
        await wait(SLOW_AFTER_MS);
        expect(screen.getByRole("status").textContent).toContain("Waking up the server");
        answer();
        await wait();
        expect(screen.getByRole("status").textContent).toBe("");
    });

    it("shows a failure and lets the visitor try again", async () => {
        connect.mockRejectedValueOnce(new ApiError(0, "NO_CONNECTION", "No connection."));
        open("/");
        await wait();
        expect(screen.getByRole("status").textContent).toContain("No connection.");
        fireEvent.click(screen.getByRole("button", { name: "Try again" }));
        await wait();
        expect(connect).toHaveBeenCalledTimes(2);
        expect(screen.getByRole("status").textContent).toBe("");
    });
});
