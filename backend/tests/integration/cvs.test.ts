import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { extractPdf } from "../../src/parser/extract-pdf.js";
import type { LlmParser } from "../../src/parser/llm.js";
import { createScannedPdf, readFixture, vietnameseCv } from "../helpers/fixtures.js";
import { createTestApp } from "../helpers/test-app.js";

let llm: LlmParser;
let server: Awaited<ReturnType<typeof createTestApp>>;
let visitor: Awaited<ReturnType<typeof server.visitor>>;

beforeAll(async () => {
    llm = () => Promise.reject(new Error("The LLM is not available"));
    server = await createTestApp((text) => llm(text));
    visitor = await server.visitor();
});
afterAll(() => server.close());

const upload = (file: Buffer, name = "cv.pdf") =>
    visitor
        .post("/api/cvs")
        .attach("file", file, { filename: name, contentType: "application/pdf" });

describe("upload, edit, reload, export", () => {
    it("carries a CV through the whole flow", async () => {
        const uploaded = await upload(readFixture("vietnamese"), "Hồ sơ Duyên.pdf").expect(201);
        const { id, fileName, content, issues, parseReport } = uploaded.body.cv;
        expect(fileName).toBe("Hồ sơ Duyên.pdf");
        expect(content.contact.fullName).toBe("Trần Thị Mỹ Duyên");
        expect(issues).toEqual([]);
        expect(parseReport.source).toBe("rules");
        expect(uploaded.body.cv.userId).toBeUndefined();

        content.contact.fullName = "Trần Mỹ Duyên";
        content.experience.reverse();
        await visitor.put(`/api/cvs/${id}`).send({ content }).expect(200);

        const reloaded = await visitor
            .get(`/api/cvs/${id}`)
            .expect(200)
            .expect("Cache-Control", "private, no-store");
        expect(reloaded.body.cv.content).toEqual(content);

        const exported = await visitor
            .get(`/api/cvs/${id}/export?lang=vi`)
            .responseType("blob")
            .expect(200)
            .expect("Content-Type", "application/pdf");
        const { lines } = await extractPdf(exported.body);
        const text = lines.map((line) => line.text).join("\n");
        expect(lines[0]!.text).toBe("Trần Mỹ Duyên");
        expect(text.indexOf("Ánh Dương")).toBeLessThan(text.indexOf("Sao Mai"));

        const list = await visitor.get("/api/cvs").expect(200);
        expect(list.body.cvs).toMatchObject([{ id, fileName: "Hồ sơ Duyên.pdf" }]);

        await visitor.delete(`/api/cvs/${id}`).expect(204);
        await visitor.get(`/api/cvs/${id}`).expect(404);
    });

    it("uses the LLM result when it covers the CV", async () => {
        const unavailable = llm;
        llm = async () => {
            const { parseWithRules } = await import("../../src/parser/parse-with-rules.js");
            const draft = parseWithRules(await extractPdf(readFixture("single-column-en")));
            return { ...draft, contact: { ...draft.contact, headline: "Backend Engineer" } };
        };
        const response = await upload(readFixture("single-column-en")).expect(201);
        llm = unavailable;
        expect(response.body.cv.parseReport.source).toBe("llm");
        expect(response.body.cv.content.contact.headline).toBe("Backend Engineer");
    });
});

describe("rejected uploads", () => {
    it.each([
        ["another file type", () => Buffer.from("PK just a zip"), 415, "NOT_A_PDF"],
        ["an empty file", () => Buffer.alloc(0), 400, "EMPTY_FILE"],
        ["a file over 5 MB", () => Buffer.alloc(5 * 1024 * 1024 + 1), 413, "FILE_TOO_LARGE"],
        ["a scan", createScannedPdf, 422, "NO_TEXT_IN_PDF"],
    ])("answers %s with a clear error", async (_case, createFile, status, code) => {
        const response = await upload(await createFile()).expect(status);
        expect(response.body.error).toMatchObject({ code, message: expect.any(String) });
    });

    it("asks for a file when there is none", async () => {
        const response = await visitor.post("/api/cvs").expect(400);
        expect(response.body.error.code).toBe("NO_FILE");
    });
});

describe("saving", () => {
    it("saves unfinished input and reports the problems", async () => {
        const { id } = (await upload(readFixture("two-column-en")).expect(201)).body.cv;
        const content = structuredClone(vietnameseCv);
        content.contact.email = "tuyet@";
        const response = await visitor.put(`/api/cvs/${id}`).send({ content }).expect(200);
        expect(response.body.cv.issues).toEqual([
            { path: "contact.email", message: "Enter a valid email address." },
        ]);
    });

    it("rejects content of the wrong shape and names the field", async () => {
        const { id } = (await upload(readFixture("two-column-en")).expect(201)).body.cv;
        const content = { ...vietnameseCv, summary: 42 };
        const response = await visitor.put(`/api/cvs/${id}`).send({ content }).expect(400);
        expect(response.body.error.details[0].path).toBe("content.summary");
    });
});

describe("rate limits", () => {
    const signIn = (address: string) =>
        request(server.app)
            .post("/api/auth/sign-in/anonymous")
            .set("X-Forwarded-For", `${address}, 203.0.113.1`)
            .send({});

    it("counts each visitor behind the proxies separately", async () => {
        for (let i = 0; i < 30; i += 1) await signIn("198.51.100.1").expect(200);
        const response = await signIn("198.51.100.1").expect(429);
        expect(response.body.error.code).toBe("TOO_MANY_SESSIONS");
        await signIn("198.51.100.2").expect(200);
    });
});

describe("access", () => {
    it("requires a session", async () => {
        const response = await request(server.app).get("/api/cvs").expect(401);
        expect(response.body.error.code).toBe("NO_SESSION");
    });

    it("hides one visitor's CV from another", async () => {
        const { id } = (await upload(readFixture("two-column-en")).expect(201)).body.cv;
        const stranger = await server.visitor();
        await stranger.get(`/api/cvs/${id}`).expect(404);
        await stranger.get(`/api/cvs/${id}/export`).expect(404);
        await stranger.put(`/api/cvs/${id}`).send({ content: vietnameseCv }).expect(404);
        await stranger.delete(`/api/cvs/${id}`).expect(404);
        await visitor.get(`/api/cvs/${id}`).expect(200);
    });
});
