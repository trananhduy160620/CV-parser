import { describe, expect, it, vi } from "vitest";
import { createLlmParser } from "../../src/parser/llm.js";
import { marcusDraft } from "../helpers/fixtures.js";

const config = {
    apiKey: "test-key",
    baseUrl: "https://llm.example.com/v1/",
    models: ["first-model"],
};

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
            model: "first-model",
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

    it("moves on to the next model when the first is overloaded", async () => {
        const onModelFailure = vi.fn();
        const fetchFn = vi
            .fn<typeof fetch>()
            .mockResolvedValueOnce(new Response("busy", { status: 503 }))
            .mockImplementation(stubFetch(200, JSON.stringify(marcusDraft)));
        const parse = createLlmParser(
            { ...config, models: ["first-model", "second-model"], onModelFailure },
            fetchFn,
        );

        await expect(parse("CV")).resolves.toEqual(marcusDraft);
        expect(JSON.parse(fetchFn.mock.calls[1]![1]!.body as string).model).toBe("second-model");
        expect(onModelFailure).toHaveBeenCalledExactlyOnceWith("first-model", "status 503");
    });

    it("stops at the total time limit when no model answers", async () => {
        const onModelFailure = vi.fn();
        const neverAnswers: typeof fetch = (_url, request) =>
            new Promise((_resolve, reject) => {
                const signal = request!.signal!;
                signal.addEventListener("abort", () => reject(signal.reason));
            });
        const parse = createLlmParser(
            {
                ...config,
                models: ["a", "b", "c", "d", "e"],
                modelTimeoutMs: 100,
                totalTimeoutMs: 150,
                onModelFailure,
            },
            neverAnswers,
        );

        const start = Date.now();
        await expect(parse("CV")).rejects.toThrow("No LLM model gave a usable answer");
        expect(Date.now() - start).toBeLessThan(400);
        expect(onModelFailure).toHaveBeenCalledWith("a", "no answer in time");
        expect(onModelFailure.mock.calls.length).toBeLessThan(5);
    });
});
