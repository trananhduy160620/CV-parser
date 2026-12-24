import { describe, expect, it } from "vitest";
import { findDates, toIsoDate } from "../../src/parser/dates.js";

describe("toIsoDate", () => {
    it.each([
        ["Jan 2020", "2020-01"],
        ["September 2019", "2019-09"],
        ["03/2021", "2021-03"],
        ["2021-03", "2021-03"],
        ["Tháng 7/2020", "2020-07"],
        ["15/08/1998", "1998-08"],
        ["08/25/2019", "2019-08"],
        ["2018", "2018"],
        ["13/2020", "2020"],
        ["soon", ""],
    ])("reads %s as %s", (text, expected) => {
        expect(toIsoDate(text)).toBe(expected);
    });
});

describe("findDates", () => {
    it.each([
        ["Mar 2021 – Present", "2021-03", "", true],
        ["06/2017 - 05/2020", "2017-06", "2020-05", false],
        ["2019-2021", "2019", "2021", false],
        ["Tháng 3/2022 - Hiện tại", "2022-03", "", true],
        ["Từ 01/2020 đến nay", "2020-01", "", true],
        ["Jan - Mar 2020", "2020-01", "2020-03", false],
        ["Since 2020", "2020", "", true],
    ])("reads the range %s", (text, startDate, endDate, isCurrent) => {
        expect(findDates(text)).toMatchObject({ startDate, endDate, isCurrent, rest: "" });
    });

    it("returns the text around the dates and drops durations", () => {
        expect(findDates("Developer (Jan 2020 - Mar 2021) · 1 yr 3 mos")?.rest).toBe("Developer");
    });

    it("finds nothing in text without a year", () => {
        expect(findDates("Handled 300 orders a day")).toBeUndefined();
    });
});
