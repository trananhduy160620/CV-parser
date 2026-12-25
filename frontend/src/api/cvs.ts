import { noConnection, request, toApiError } from "./client";
import type { Cv, CvContent } from "./cv-types";

export interface CvSummary {
    id: string;
    fileName: string;
    /** In bytes. */
    fileSize: number;
    createdAt: string;
    updatedAt: string;
}

/** The visitor's saved CVs, the last edited one first. */
export async function listCvs(): Promise<CvSummary[]> {
    const response = await request("/cvs");
    return ((await response.json()) as { cvs: CvSummary[] }).cvs;
}

const readCv = async (response: Response) => ((await response.json()) as { cv: Cv }).cv;

export const getCv = async (id: string): Promise<Cv> =>
    readCv(await request(`/cvs/${encodeURIComponent(id)}`));

/** Browsers refuse larger bodies in requests that outlive the page. */
const KEEPALIVE_LIMIT = 60_000;

/** Replaces the whole content. The answer lists the problems that are left. */
export async function saveCv(id: string, content: CvContent): Promise<Cv> {
    const body = new Blob([JSON.stringify({ content })], { type: "application/json" });
    const response = await request(`/cvs/${encodeURIComponent(id)}`, {
        method: "PUT",
        body,
        // Lets the last save finish when the visitor closes the page.
        keepalive: body.size < KEEPALIVE_LIMIT,
    });
    return readCv(response);
}

export async function deleteCv(id: string): Promise<void> {
    await request(`/cvs/${encodeURIComponent(id)}`, { method: "DELETE" });
}

/** Makes the PDF from the saved content. */
export async function exportCv(id: string, lang: "en" | "vi", signal: AbortSignal): Promise<Blob> {
    const response = await request(`/cvs/${encodeURIComponent(id)}/export?lang=${lang}`, {
        signal,
    });
    return response.blob();
}

interface UploadOptions {
    /** Called with the share that has been sent, from 0 to 1. At 1 the server starts reading. */
    onProgress: (share: number) => void;
    signal: AbortSignal;
}

/**
 * Sends a PDF and waits until the server has parsed and saved it.
 * It uses XMLHttpRequest because `fetch` cannot report how much of a file has been sent.
 */
export function uploadCv(
    file: File,
    { onProgress, signal }: UploadOptions,
): Promise<{ id: string }> {
    return new Promise((resolve, reject) => {
        signal.throwIfAborted();
        const xhr = new XMLHttpRequest();
        xhr.open("POST", "/api/cvs");
        xhr.responseType = "json"; // `response` is null when the answer is not JSON

        xhr.upload.onprogress = ({ loaded, total }) => {
            if (total > 0) onProgress(loaded / total);
        };
        xhr.upload.onload = () => onProgress(1);

        xhr.onload = () => {
            const body = xhr.response as { cv?: { id: string } } | null;
            if (xhr.status === 201 && body?.cv) resolve(body.cv);
            else reject(toApiError(xhr.status, body));
        };
        xhr.onerror = () => reject(noConnection());
        xhr.onabort = () => reject(signal.reason);
        signal.addEventListener("abort", () => xhr.abort(), { once: true });

        const form = new FormData();
        form.append("file", file);
        xhr.send(form);
    });
}
