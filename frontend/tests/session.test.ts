import { beforeEach, expect, it, vi } from "vitest";

const fetchMock = vi.fn<typeof fetch>();
const calls = () => fetchMock.mock.calls.map(([url]) => url);

// The module remembers its attempt, so each test loads a fresh copy.
async function loadSession() {
    vi.resetModules();
    return import("../src/api/session");
}

beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
});

it("signs in when the browser has no session", async () => {
    fetchMock.mockImplementation(async () => Response.json(null));
    const { ensureSession } = await loadSession();
    await ensureSession();
    expect(calls()).toEqual(["/api/auth/get-session", "/api/auth/sign-in/anonymous"]);
});

it("keeps an existing session", async () => {
    fetchMock.mockImplementation(async () => Response.json({ user: { id: "1" } }));
    const { ensureSession } = await loadSession();
    await ensureSession();
    expect(calls()).toEqual(["/api/auth/get-session"]);
});

it("signs in once when it is called twice at the same time", async () => {
    fetchMock.mockImplementation(async () => Response.json(null));
    const { ensureSession } = await loadSession();
    await Promise.all([ensureSession(), ensureSession()]);
    expect(calls()).toHaveLength(2);
});

it("tries again after a failure", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    fetchMock.mockImplementation(async () => Response.json({ user: { id: "1" } }));
    const { ensureSession } = await loadSession();
    await expect(ensureSession()).rejects.toMatchObject({ code: "NO_CONNECTION" });
    await expect(ensureSession()).resolves.toBeUndefined();
});
