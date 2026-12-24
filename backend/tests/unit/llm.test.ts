import { describe, expect, it, vi } from "vitest";
import { createLlmParser } from "../../src/parser/llm.js";
import { marcusDraft } from "../helpers/fixtures.js";

const config = { apiKey: "test-key", baseUrl: "https://llm.example.com/v1/", model: "test-model" };

function stubFetch(status: number, content: string) {
    return vi.fn<typeof fetch>(async () =>
        Response.json({ choices: [{ message: { content } }] }, { status }),
    );
}

describe("createLlmParser", () => {
    it("asks for structured output and returns the validated draft", async () => {
        const fetchFn = stubFetch(200, JSON.stringify(marcusDraft));
        await expect(createLlmParser(config, fetchFn)("CV text")).resolves.toEqual(marcusDraft);

        const [url, request] = fetchFn.mock.calls[0]!;
        expect(url).toBe("https://llm.example.com/v1/chat/completions");
        expect(JSON.parse(request!.body as string)).toMatchObject({
            model: "test-model",
            response_format: { type: "json_schema" },
        });
    });

    it.each([
        ["an HTTP error", 429, "{}"],
        ["text that is not JSON", 200, "Here is the CV:"],
        ["JSON of the wrong shape", 200, '{"contact":{"fullName":1}}'],
    ])("rejects %s", async (_case, status, content) => {
        await expect(createLlmParser(config, stubFetch(status, content))("CV")).rejects.toThrow();
    });
});
