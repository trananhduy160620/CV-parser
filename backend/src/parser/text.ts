/** Lowercase, without Vietnamese or other accents: "Kinh nghiệm" becomes "kinh nghiem". */
export function fold(text: string): string {
    return text
        .normalize("NFD")
        .replace(/\p{M}/gu, "")
        .replace(/đ/g, "d")
        .replace(/Đ/g, "D")
        .toLowerCase();
}

/** Symbol-font bullets that Word writes to private-use code points. */
const WORD_BULLETS = /[\uF0B7\uF0A7\uF0D8\uF076\uF0FC\uF02D]/g;
const PRIVATE_USE = /[\uE000-\uF8FF]/g;
const INVISIBLE = /[\u200B-\u200D\u2060\uFEFF\u00AD]/g;
const LIGATURES = /[\uFB00-\uFB06]/g;

export function cleanText(text: string): string {
    return (
        text
            .normalize("NFC")
            .replace(WORD_BULLETS, "•")
            .replace(PRIVATE_USE, "") // icon fonts
            .replace(INVISIBLE, "")
            .replace(LIGATURES, (ligature) => ligature.normalize("NFKC"))
            // eslint-disable-next-line no-control-regex
            .replace(/[\u0000-\u001F\u007F]/g, " ")
            .replace(/\s+/g, " ")
    );
}

const BULLET = /^(?:[•●▪■◦○‣⁃∙·*✓✔➢➤►❖]\s*|[-–—]\s*(?=\p{L})|o\s+(?=\p{Lu}))/u;

export function isBullet(text: string): boolean {
    return BULLET.test(text);
}

export function stripBullet(text: string): string {
    return text.replace(BULLET, "").trim();
}
