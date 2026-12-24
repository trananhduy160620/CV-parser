import { fold } from "./text.js";

// All patterns run on folded text: lowercase and without accents.

const TITLE =
    /\b(engineer|developer|programmer|manager|intern|internship|lead|leader|head|director|designer|analyst|architect|consultant|specialist|assistant|officer|coordinator|administrator|admin|tester|qa|qc|scientist|researcher|teacher|tutor|lecturer|accountant|executive|supervisor|associate|representative|cto|ceo|cfo|founder|co-founder|freelancer|freelance|writer|editor|marketer|recruiter|trainee|fresher|volunteer|member|owner|scrum master|devops|full-?stack|front-?end|back-?end|ky su|lap trinh vien|nhan vien|chuyen vien|thuc tap sinh|thuc tap|truong phong|truong nhom|pho phong|giam doc|quan ly|ke toan|giao vien|giang vien|tro ly|tro giang|cong tac vien|thiet ke|kiem thu vien|chuyen gia|tu van vien|thanh vien)\b/;
const COMPANY =
    /\b(ltd|llc|inc|corp|corporation|company|co|jsc|plc|gmbh|group|bank|agency|studio|studios|solutions|software|technologies|technology|tech|consulting|labs?|systems|services|holdings|cong ty|tap doan|ngan hang|tong cong ty|trung tam|benh vien|university|dai hoc)\b/;
const SCHOOL =
    /\b(university|college|institute|school|academy|polytechnic|faculty of|dai hoc|hoc vien|cao dang|truong|thpt|trung hoc)\b/;
const DEGREE =
    /\b(bachelors?|masters?|b\.?sc|m\.?sc|b\.?eng|m\.?eng|b\.?a|m\.?b\.?a|ph\.?d|doctor|doctorate|degree|diploma|associate|engineer|major|majored|certificate|high school diploma|cu nhan|ky su|thac si|tien si|bang|chuyen nganh|nganh|he chinh quy)\b/;

const PLACES = new Set([
    ...["ha noi", "hanoi", "ho chi minh", "ho chi minh city", "hcm", "hcmc", "hcm city", "tp hcm"],
    ...["tphcm", "tp ho chi minh", "thanh pho ho chi minh", "sai gon", "saigon", "da nang"],
    ...["danang", "can tho", "hai phong", "hue", "nha trang", "da lat", "vung tau", "quy nhon"],
    ...["binh duong", "dong nai", "bac ninh", "quang ninh", "nghe an", "thanh hoa", "long an"],
    ...["vietnam", "viet nam", "vn", "singapore", "tokyo", "osaka", "japan", "seoul", "korea"],
    ...["south korea", "china", "hong kong", "taiwan", "bangkok", "thailand", "malaysia"],
    ...["kuala lumpur", "indonesia", "jakarta", "philippines", "manila", "india", "bangalore"],
    ...["australia", "sydney", "melbourne", "canada", "toronto", "usa", "us", "united states"],
    ...["new york", "san francisco", "uk", "united kingdom", "london", "germany", "berlin"],
    ...["france", "paris", "netherlands", "amsterdam", "remote", "hybrid", "onsite", "on-site"],
]);

export const looksLikeTitle = (text: string) => TITLE.test(fold(text));
export const looksLikeCompany = (text: string) => COMPANY.test(fold(text));
export const looksLikeSchool = (text: string) => SCHOOL.test(fold(text));
export const looksLikeDegree = (text: string) => DEGREE.test(fold(text));

function isPlace(text: string): boolean {
    return PLACES.has(
        fold(text)
            .replace(/[.()]/g, " ")
            .replace(/\s+/g, " ")
            .replace(/ (city|province)$/, "")
            .trim(),
    );
}

/** "Hanoi", "District 1, Ho Chi Minh City", "Austin, TX", "Geelong, VIC". */
export function looksLikeLocation(text: string): boolean {
    if (text.length > 120) return false;
    const last = text.split(/[,–-]/).at(-1) ?? "";
    return (
        isPlace(text) ||
        isPlace(last) ||
        /^[\p{Lu}][\p{L} .]+, (?:[A-Z]{2}|VIC|NSW|QLD|TAS|ACT)$/u.test(text)
    );
}

/** Separates a place at the end: "FPT Software, Hanoi, Vietnam". */
export function splitTrailingLocation(text: string): { text: string; location: string } {
    const chunks = text.split(/,\s*/);
    let start = chunks.length;
    while (start > 1 && isPlace(chunks[start - 1]!)) start -= 1;
    if (start < chunks.length) {
        return {
            text: chunks.slice(0, start).join(", "),
            location: chunks.slice(start).join(", "),
        };
    }
    const inBrackets = /^(.+?)\s*\(([^()]+)\)$/.exec(text);
    if (inBrackets && isPlace(inBrackets[2]!)) {
        return { text: inBrackets[1]!, location: inBrackets[2]! };
    }
    return { text, location: "" };
}
