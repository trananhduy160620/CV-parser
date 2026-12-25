import { fileURLToPath } from "node:url";
import PDFDocument from "pdfkit";
import type { CvContent } from "../cv/cv.schema.js";
import { AppError } from "../http/errors.js";
import { describeLinks, type CvLink } from "./links.js";

export type ExportLanguage = "en" | "vi";

const font = (name: string) =>
    fileURLToPath(new URL(`../../assets/fonts/${name}.ttf`, import.meta.url));

/** The PDF base fonts have no Vietnamese letters, so the template embeds its own. */
const FONTS = {
    regular: font("Inter-Regular"),
    bold: font("Inter-Bold"),
};

const LABELS = {
    en: {
        summary: "Summary",
        experience: "Experience",
        education: "Education",
        skills: "Skills",
        projects: "Projects",
        present: "Present",
    },
    vi: {
        summary: "Giới thiệu",
        experience: "Kinh nghiệm làm việc",
        education: "Học vấn",
        skills: "Kỹ năng",
        projects: "Dự án",
        present: "Hiện tại",
    },
} as const;

const MARGIN = 50;
const COLORS = { text: "#1f2933", muted: "#52606d", accent: "#1d4e89" };
const SIZES = { name: 22, headline: 12, heading: 12, body: 10 };
const LINE_GAP = 2;
const BULLET_INDENT = 12;

function formatPeriod(
    entry: { startDate: string; endDate: string; isCurrent: boolean },
    present: string,
): string {
    const format = (date: string) => date.split("-").reverse().join("/"); // 2021-03 -> 03/2021
    const end = entry.isCurrent ? present : format(entry.endDate);
    return [format(entry.startDate), end].filter(Boolean).join(" – ");
}

/** Renders a CV with the single-column template. */
export async function renderCvPdf(content: CvContent, lang: ExportLanguage): Promise<Buffer> {
    const labels = LABELS[lang];
    const doc = new PDFDocument({
        size: "A4",
        margin: MARGIN,
        font: FONTS.regular,
        info: { Title: content.contact.fullName || "CV" },
        lang,
    });
    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    const finished = new Promise<Buffer>((resolve, reject) => {
        doc.on("end", () => resolve(Buffer.concat(chunks)));
        doc.on("error", reject);
    });

    const width = doc.page.width - 2 * MARGIN;
    const bottom = doc.page.height - MARGIN;
    const unsupported = new Set<string>();

    type TextOptions = PDFKit.Mixins.TextOptions & {
        font?: keyof typeof FONTS;
        size?: number;
        color?: string;
        x?: number;
    };

    const write = (value: string, options: TextOptions = {}) => {
        const {
            font: name = "regular",
            size = SIZES.body,
            color = COLORS.text,
            x,
            ...rest
        } = options;
        // One code point per letter: fonts place separately typed accents badly.
        const text = value.normalize("NFC").replace(/\t/g, " ");
        doc.font(FONTS[name]).fontSize(size).fillColor(color);
        for (const char of findMissingGlyphs(doc, text)) unsupported.add(char);
        doc.text(text, x ?? MARGIN, doc.y, { width, lineGap: LINE_GAP, ...rest });
    };

    /** Starts a new page when less than this height is left. */
    const keepTogether = (height: number) => {
        if (doc.y + height > bottom) doc.addPage();
    };

    const heading = (title: string) => {
        keepTogether(70);
        doc.moveDown(0.8);
        write(title, { font: "bold", size: SIZES.heading, color: COLORS.accent });
        doc.moveTo(MARGIN, doc.y)
            .lineTo(MARGIN + width, doc.y)
            .lineWidth(0.7)
            .strokeColor(COLORS.accent)
            .stroke();
        doc.y += 5;
    };

    const bullets = (items: string[]) => {
        for (const item of items) {
            if (!item.trim()) continue;
            keepTogether(16);
            const y = doc.y;
            write("•", { lineBreak: false });
            doc.y = y;
            write(item, { x: MARGIN + BULLET_INDENT, width: width - BULLET_INDENT });
        }
    };

    /** Bold title on the left, date on the right, then a muted second line. */
    const entry = (title: string, date: string, subtitle: string, items: string[]) => {
        keepTogether(45);
        const y = doc.y;
        let dateWidth = 0;
        if (date) {
            write(date, { color: COLORS.muted, align: "right" });
            dateWidth = doc.widthOfString(date) + 15;
        }
        const afterDate = doc.y;
        if (title) {
            doc.y = y;
            write(title, { font: "bold", width: width - dateWidth });
        }
        doc.y = Math.max(doc.y, afterDate);
        if (subtitle) write(subtitle, { color: COLORS.muted });
        bullets(items);
        doc.y += 6;
    };

    const { contact } = content;
    if (contact.fullName) write(contact.fullName, { font: "bold", size: SIZES.name });
    if (contact.headline) write(contact.headline, { size: SIZES.headline, color: COLORS.accent });
    const details: CvLink[] = [
        ...[contact.email, contact.phone, contact.location].map((text) => ({ text })),
        ...describeLinks(contact.links),
    ].filter(({ text }) => text);
    details.forEach(({ text, href }, index) => {
        const isLast = index === details.length - 1;
        // pdfkit repeats the options of the piece before, so turn them off again.
        write(text, {
            color: href ? COLORS.accent : COLORS.muted,
            link: href ?? null,
            underline: !!href,
            continued: !isLast,
        });
        if (!isLast)
            write("  |  ", { color: COLORS.muted, link: null, underline: false, continued: true });
    });

    if (content.summary.trim()) {
        heading(labels.summary);
        write(content.summary);
    }

    if (content.experience.length > 0) {
        heading(labels.experience);
        for (const job of content.experience) {
            entry(
                job.title || job.company,
                formatPeriod(job, labels.present),
                [job.title && job.company, job.location].filter(Boolean).join(" | "),
                job.highlights,
            );
        }
    }

    if (content.projects.length > 0) {
        heading(labels.projects);
        for (const project of content.projects) {
            entry(
                project.name,
                formatPeriod(project, labels.present),
                [project.role, project.url].filter(Boolean).join(" | "),
                project.highlights,
            );
        }
    }

    if (content.education.length > 0) {
        heading(labels.education);
        for (const school of content.education) {
            entry(
                school.school || school.degree,
                formatPeriod(school, labels.present),
                [school.school && school.degree, school.location].filter(Boolean).join(" | "),
                school.details,
            );
        }
    }

    if (content.skills.length > 0) {
        heading(labels.skills);
        for (const { category, items } of content.skills) {
            keepTogether(16);
            const text = items.join(", ");
            if (category)
                write(text ? `${category}: ` : category, { font: "bold", continued: !!text });
            if (!text) continue;
            if (category) doc.font(FONTS.regular).text(text, { continued: false });
            else write(text);
            for (const char of findMissingGlyphs(doc, text)) unsupported.add(char);
        }
    }

    for (const section of content.other) {
        if (!section.title && section.lines.length === 0) continue;
        if (section.title) heading(section.title);
        bullets(section.lines);
    }

    doc.end();
    const pdf = await finished;

    // Better to say so than to print empty boxes in someone's CV.
    if (unsupported.size > 0) {
        const characters = [...unsupported];
        throw new AppError(
            422,
            "UNSUPPORTED_CHARACTERS",
            `The PDF font cannot print these characters: ${characters.join(" ")}. Remove them and export again.`,
            { characters },
        );
    }
    return pdf;
}

function findMissingGlyphs(doc: PDFKit.PDFDocument, text: string): string[] {
    // pdfkit keeps the open fontkit font here, but its types do not include it.
    const { font: fontkitFont } = (
        doc as unknown as { _font: { font: { hasGlyphForCodePoint(code: number): boolean } } }
    )._font;
    return [...text].filter(
        (char) => !/\s/.test(char) && !fontkitFont.hasGlyphForCodePoint(char.codePointAt(0)!),
    );
}
