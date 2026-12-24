import type { CvContent, ParseReport } from "../cv/cv.schema.js";
import { assessConfidence } from "./confidence.js";
import { coverage, findMissingLines } from "./coverage.js";
import { EXTRA_SECTION_TITLE, finaliseDraft } from "./draft.js";
import { extractPdf, type ExtractedPdf } from "./extract-pdf.js";
import type { LlmParser } from "./llm.js";
import { parseWithRules } from "./parse-with-rules.js";

export interface ParsedCv {
    content: CvContent;
    report: ParseReport;
}

export interface ParseOptions {
    /** Leave out to use the rules only. */
    llm?: LlmParser | undefined;
    /** Called when the LLM result could not be used and the rules took over. */
    onLlmFailure?: (error: unknown) => void;
}

/** An LLM answer that contains less of the CV than this has dropped whole sections. */
const MIN_COVERAGE = 0.7;
const MAX_LLM_CHARACTERS = 40_000;

/** PDF to CV. Uses the LLM when there is one, and falls back to the rules when it fails. */
export async function parseCv(pdf: Buffer, options: ParseOptions = {}): Promise<ParsedCv> {
    const extracted = await extractPdf(pdf);
    const text = extracted.lines.map((line) => line.parts.join("    ")).join("\n");
    const source = [text, ...extracted.links].join("\n");

    const fromLlm = await tryLlm(extracted, text, source, options);
    const content = fromLlm ?? finaliseDraft(parseWithRules(extracted));
    return {
        content,
        report: {
            source: fromLlm ? "llm" : "rules",
            sections: assessConfidence(content, source),
        },
    };
}

async function tryLlm(
    extracted: ExtractedPdf,
    text: string,
    source: string,
    { llm, onLlmFailure }: ParseOptions,
): Promise<CvContent | undefined> {
    if (!llm || text.length > MAX_LLM_CHARACTERS) return undefined;
    try {
        const draft = await llm(text);
        const content = finaliseDraft(draft);
        const covered = coverage(content, text);
        if (covered < MIN_COVERAGE) {
            throw new Error(`LLM result covers only ${Math.round(covered * 100)}% of the CV`);
        }
        const checked = withCheckedContact(content, extracted, source);
        const missing = findMissingLines(checked, extracted.lines);
        if (missing.length === 0) return checked;

        const extra = { title: EXTRA_SECTION_TITLE, lines: missing };
        return {
            ...checked,
            other: finaliseDraft({ ...draft, other: [...draft.other, extra] }).other,
        };
    } catch (error) {
        onLlmFailure?.(error);
        return undefined;
    }
}

/** An invented email or phone number is the most harmful mistake, so use only ones in the PDF. */
function withCheckedContact(
    content: CvContent,
    extracted: ExtractedPdf,
    source: string,
): CvContent {
    const rules = finaliseDraft(parseWithRules(extracted)).contact;
    const digits = (value: string) => value.replace(/\D/g, "");
    const { email, phone, links } = content.contact;

    return {
        ...content,
        contact: {
            ...content.contact,
            email: email && source.includes(email) ? email : rules.email,
            phone: phone && digits(source).includes(digits(phone)) ? phone : rules.phone,
            links:
                links.length > 0 && links.every((link) => source.includes(link))
                    ? links
                    : rules.links,
        },
    };
}
