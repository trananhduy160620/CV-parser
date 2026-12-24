import type { CvDraft } from "./draft.js";
import type { PageLine } from "./layout.js";
import { stripBullet } from "./text.js";

/** Reads "Languages: Java, Go" as a group, and lines without a label as one unnamed group. */
export function parseSkills(lines: PageLine[]): CvDraft["skills"] {
    // Table layout: the label and its values are separated by a wide gap instead of a colon.
    const isTable =
        lines.length > 1 && lines.filter((l) => l.parts.length === 2).length > lines.length / 2;
    const withLabels = lines.map((line) => {
        const [label = "", ...values] = line.parts;
        const isLabelled = isTable && values.join(" ").includes(",") && !label.includes(",");
        const text = isLabelled ? `${label.replace(/:$/, "")}: ${values.join(" ")}` : null;
        return text ? { ...line, text, parts: [text] } : line;
    });

    const groups: CvDraft["skills"] = [];
    let current: CvDraft["skills"][number] | undefined;
    const open = (category: string) => {
        current = { category, items: [] };
        groups.push(current);
        return current;
    };

    for (const text of mergeWrapped(withLabels)) {
        const label = /^([^:,]{2,50}):\s*(.*)$/.exec(text);
        if (label) {
            open(label[1]!.trim()).items.push(...splitItems(label[2]!));
        } else {
            (current ?? open("")).items.push(...splitItems(text));
        }
    }
    return groups.filter((group) => group.items.length > 0 || group.category);
}

/** Joins a list that wraps onto the next line, but keeps one-skill-per-line lists apart. */
function mergeWrapped(lines: PageLine[]): string[] {
    const result: string[] = [];
    let previousRaw = "";
    for (const line of lines) {
        const hasOwnStart = line.text !== stripBullet(line.text) || line.text.includes(":");
        const continues = !hasOwnStart && previousRaw.endsWith(",");
        const text =
            line.bold && !line.text.includes(":") && !line.text.includes(",")
                ? `${line.text}:`
                : line.parts.map(stripBullet).join(line.parts.length > 1 ? " | " : "");
        if (continues && !line.bold && result.length > 0) result[result.length - 1] += ` ${text}`;
        else result.push(text);
        previousRaw = line.text;
    }
    return result;
}

/** Splits at commas and other separators, but not inside brackets: "AWS (EC2, S3)". */
export function splitItems(text: string): string[] {
    const items: string[] = [];
    let depth = 0;
    let item = "";
    for (const char of text) {
        if (char === "(") depth += 1;
        if (char === ")") depth = Math.max(0, depth - 1);
        if (depth === 0 && /[,;|•·]/.test(char)) {
            items.push(item);
            item = "";
        } else {
            item += char;
        }
    }
    items.push(item);
    return items.map((value) => value.trim().replace(/\.$/, "")).filter(Boolean);
}
