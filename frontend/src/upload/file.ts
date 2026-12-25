/** The API has the same limit, see MAX_FILE_SIZE in backend/src/http/upload.ts. */
const MAX_FILE_SIZE = 5 * 1024 * 1024;

/**
 * Finds what is wrong with a file before it is sent, so the visitor does not wait for the answer.
 * It is only a shortcut. The API checks the real content, because a name proves nothing.
 */
export function findFileProblem(file: File): string | undefined {
    if (file.type !== "application/pdf" && !/\.pdf$/i.test(file.name)) {
        return "This file is not a PDF. Export your CV as a PDF first.";
    }
    if (file.size === 0) return "This file is empty.";
    if (file.size > MAX_FILE_SIZE) return "The file is larger than 5 MB. Choose a smaller PDF.";
    return undefined;
}

export function formatFileSize(bytes: number): string {
    const megabytes = bytes / 1024 / 1024;
    if (megabytes >= 1) return `${megabytes.toFixed(1)} MB`;
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}
