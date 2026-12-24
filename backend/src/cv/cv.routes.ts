import { Router } from "express";
import { z } from "zod";
import { renderCvPdf } from "../export/render-pdf.js";
import { AppError } from "../http/errors.js";
import { uploadLimit } from "../http/rate-limits.js";
import { currentUserId } from "../http/require-user.js";
import { assertPdf, receivePdf } from "../http/upload.js";
import type { LlmParser } from "../parser/llm.js";
import { parseCv } from "../parser/parse-cv.js";
import type { CvRecord, CvRepository } from "./cv.repository.js";
import { cvContentSchema } from "./cv.schema.js";
import { findIssues } from "./cv.validation.js";

interface Dependencies {
    repository: CvRepository;
    llm?: LlmParser | undefined;
}

const paramsSchema = z.object({ id: z.uuid() });
const updateSchema = z.strictObject({ content: cvContentSchema });
const exportSchema = z.object({ lang: z.enum(["en", "vi"]).default("en") });

/** The owner id stays on the server. */
function toResponse(record: CvRecord) {
    const { id, fileName, fileSize, content, parseReport, createdAt, updatedAt } = record;
    const issues = findIssues(content);
    return { cv: { id, fileName, fileSize, content, issues, parseReport, createdAt, updatedAt } };
}

function orNotFound(record: CvRecord | undefined): CvRecord {
    if (!record) throw new AppError(404, "CV_NOT_FOUND", "This CV does not exist.");
    return record;
}

export function createCvRouter({ repository, llm }: Dependencies): Router {
    const router = Router();

    router.post("/", uploadLimit(), receivePdf, async (req, res) => {
        const file = assertPdf(req.file);
        const { content, report } = await parseCv(file.buffer, {
            llm,
            // Log the reason only. The error of a failed validation can quote the CV.
            onLlmFailure: (error) =>
                req.log.warn(
                    { reason: error instanceof z.ZodError ? "invalid output" : String(error) },
                    "LLM parsing failed, used rules",
                ),
        });
        const record = await repository.create(currentUserId(res), {
            fileName: file.originalname.normalize("NFC").slice(0, 255),
            fileSize: file.size,
            content,
            parseReport: report,
        });
        res.status(201).json(toResponse(record));
    });

    router.get("/", async (_req, res) => {
        res.json({ cvs: await repository.list(currentUserId(res)) });
    });

    router.get("/:id", async (req, res) => {
        const { id } = paramsSchema.parse(req.params);
        res.json(toResponse(orNotFound(await repository.find(currentUserId(res), id))));
    });

    router.put("/:id", async (req, res) => {
        const { id } = paramsSchema.parse(req.params);
        const { content } = updateSchema.parse(req.body);
        const record = await repository.updateContent(currentUserId(res), id, content);
        res.json(toResponse(orNotFound(record)));
    });

    router.delete("/:id", async (req, res) => {
        const { id } = paramsSchema.parse(req.params);
        if (!(await repository.remove(currentUserId(res), id))) orNotFound(undefined);
        res.status(204).end();
    });

    router.get("/:id/export", async (req, res) => {
        const { id } = paramsSchema.parse(req.params);
        const { lang } = exportSchema.parse(req.query);
        const { content } = orNotFound(await repository.find(currentUserId(res), id));

        const pdf = await renderCvPdf(content, lang);
        res.attachment(
            `${content.contact.fullName.replace(/[\\/:*?"<>|]/g, "").trim() || "CV"}.pdf`,
        );
        res.type("application/pdf").send(pdf);
    });

    return router;
}
