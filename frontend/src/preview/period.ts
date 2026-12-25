interface Period {
    startDate: string;
    endDate: string;
    isCurrent: boolean;
}

const format = (date: string) => date.split("-").reverse().join("/"); // 2021-03 -> 03/2021

/** The dates of an entry as the PDF prints them, for example "03/2021 – Present". */
export function formatPeriod({ startDate, endDate, isCurrent }: Period, present: string): string {
    const end = isCurrent ? present : format(endDate);
    return [format(startDate), end].filter(Boolean).join(" – ");
}
