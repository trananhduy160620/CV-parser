import multer from "multer";
import { AppError } from "./errors.js";

export const MAX_FILE_SIZE = 5 * 1024 * 1024;

const upload = multer({
    // Files are parsed in memory and never written to disk.
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_FILE_SIZE, files: 1 },
    // Browsers send UTF-8 names. The default, latin1, garbles Vietnamese file names.
    defParamCharset: "utf8",
});

export const receivePdf = upload.single("file");

export function assertPdf(file: Express.Multer.File | undefined): Express.Multer.File {
    if (!file) throw new AppError(400, "NO_FILE", "Choose a PDF to upload.");
    if (file.size === 0) throw new AppError(400, "EMPTY_FILE", "This file is empty.");

    // Look at the bytes: the name and MIME type are chosen by the client.
    // The PDF specification allows the marker anywhere in the first 1024 bytes.
    if (!file.buffer.subarray(0, 1024).includes("%PDF-")) {
        throw new AppError(
            415,
            "NOT_A_PDF",
            "This file is not a PDF. Export your CV as a PDF first.",
        );
    }
    return file;
}
