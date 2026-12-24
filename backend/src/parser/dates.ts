export interface Period {
    startDate: string;
    endDate: string;
    isCurrent: boolean;
}

export interface DateMatch extends Period {
    /** The text without the date. */
    rest: string;
    isRange: boolean;
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const MONTH =
    "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
const YEAR = "(?:19|20)\\d{2}";
const POINT = [
    `${MONTH}[\\s.,'’/-]*${YEAR}`, // Jan 2020
    `(?:tháng|thg\\.?|th\\.?|t)\\s*\\d{1,2}\\s*[/.,-]?\\s*(?:năm\\s*)?${YEAR}`, // Tháng 1/2020
    `\\d{1,2}[/.-]\\d{1,2}[/.-]${YEAR}`, // 15/01/2020
    `\\d{1,2}\\s*[/.-]\\s*${YEAR}`, // 01/2020
    `${YEAR}[/.-](?:0[1-9]|1[0-2])(?!\\d)`, // 2020-01
    `(?:spring|summer|fall|autumn|winter)\\s+${YEAR}`,
    YEAR,
].join("|");
const PRESENT =
    "(?:đến\\s+)?(?:present|now|current(?:ly)?|today|ongoing|hiện\\s+tại|hiện\\s+nay|nay)";
const TO = "(?:-|–|—|−|~|→|to|until|till|đến|tới)";

const START = "(?<![\\p{L}\\d])";
const END = "(?![\\p{L}\\d])";
const FROM = "(?:(?:from|từ)\\s+)?";

const RANGE = new RegExp(
    `${START}${FROM}(${POINT}|${MONTH})\\s*${TO}\\s*(${POINT}|${PRESENT})${END}`,
    "iu",
);
const SINCE = new RegExp(`${START}(?:since|from|từ)\\s+(${POINT})${END}`, "iu");
/** "Expected Dec 2026": the word belongs to the date, not to the degree. */
const GRADUATION =
    "(?:(?:expected|graduating|graduated|graduation|dự\\s+kiến|tốt\\s+nghiệp)[\\s:]+){0,2}(?:in\\s+)?";
const SINGLE = new RegExp(`${START}${GRADUATION}(${POINT})${END}`, "iu");
/** "2 yrs 3 mos", which LinkedIn prints after a range. */
const DURATION =
    /[(·,]?\s*\d+\s*(?:years?|yrs?|năm)(?:\s*\d+\s*(?:months?|mos?|tháng))?\s*\)?|[(·,]?\s*\d+\s*(?:months?|mos?|tháng)\s*\)?/giu;

/** Converts one written date to "YYYY-MM" or "YYYY". Returns "" when it is not a date. */
export function toIsoDate(text: string): string {
    const year = new RegExp(YEAR).exec(text)?.[0];
    if (!year) return "";

    const name = new RegExp(`${START}${MONTH}`, "iu").exec(text)?.[0];
    if (name) return withMonth(year, MONTHS.indexOf(name.slice(0, 3).toLowerCase()) + 1);

    const numbers = (text.replace(year, " ").match(/\d{1,2}/g) ?? []).map(Number);
    const [first, second] = numbers;
    if (first === undefined) return year;
    if (second === undefined) return withMonth(year, first);
    // With a day, Vietnam writes DD/MM/YYYY. MM/DD/YYYY is only certain when DD is above 12.
    // An ISO date has its year first, so there the month is the first remaining number.
    if (text.trim().startsWith(year) || second > 12) return withMonth(year, first);
    return withMonth(year, second);
}

function withMonth(year: string, month: number): string {
    return month >= 1 && month <= 12 ? `${year}-${String(month).padStart(2, "0")}` : year;
}

/** Finds the date or date range in a header line and returns the line without it. */
export function findDates(text: string): DateMatch | undefined {
    const range = RANGE.exec(text);
    if (range) {
        const [match, from = "", to = ""] = range;
        const isCurrent = new RegExp(`^${PRESENT}$`, "iu").test(to);
        const endDate = isCurrent ? "" : toIsoDate(to);
        // "Jan - Mar 2020": the first month takes its year from the second.
        const startDate = toIsoDate(from) || toIsoDate(`${from} ${endDate.slice(0, 4)}`);
        return { startDate, endDate, isCurrent, rest: removeMatch(text, match), isRange: true };
    }

    const since = SINCE.exec(text);
    if (since) {
        return {
            startDate: toIsoDate(since[1] ?? ""),
            endDate: "",
            isCurrent: true,
            rest: removeMatch(text, since[0]),
            isRange: true,
        };
    }

    const single = SINGLE.exec(text);
    if (!single) return undefined;
    return {
        startDate: "",
        endDate: toIsoDate(single[1] ?? ""),
        isCurrent: false,
        rest: removeMatch(text, single[0]),
        isRange: false,
    };
}

function removeMatch(text: string, match: string): string {
    return text
        .replace(match, "\t")
        .replace(DURATION, " ")
        .replace(/\(\s*\)/g, " ")
        .replace(/[ ]+/g, " ")
        .replace(/^[\s|,·•:–—-]+|[\s|,·•:–—-]+$/g, "");
}
