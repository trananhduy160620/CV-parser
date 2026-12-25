import { expect, it, vi } from "vitest";
import { request } from "../src/api/client";

const answer = (response: Response) => vi.stubGlobal("fetch", async () => response);

it("passes on the message that the API wrote for the user", async () => {
    const error = { code: "FILE_TOO_LARGE", message: "The file is larger than 5 MB." };
    answer(Response.json({ error }, { status: 413 }));
    await expect(request("/cvs")).rejects.toMatchObject({ status: 413, ...error });
});

it("has its own message when the answer is not from the API", async () => {
    answer(new Response("<h1>Bad gateway</h1>", { status: 502 }));
    await expect(request("/cvs")).rejects.toMatchObject({
        status: 502,
        code: "UNEXPECTED_RESPONSE",
    });
});
