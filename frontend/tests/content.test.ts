import { expect, it } from "vitest";
import { issuesAfterChange, toSaved } from "../src/editor/content";
import { sampleCv } from "./sample-cv";

it("drops blank lines but changes nothing else", () => {
    const { content } = sampleCv();
    const typed = structuredClone(content);
    typed.experience[0]!.highlights = ["Built things", "", "  "];
    typed.contact.links = [""];
    expect(toSaved(typed)).toEqual(content);
});

it("forgets the issues of a section only when its entries move", () => {
    const { experience } = sampleCv().content;
    const issues = [
        { path: "experience.0.title", message: "Enter a job title." },
        { path: "contact.email", message: "Enter your email address." },
    ];
    const renamed = experience.map((job) => ({ ...job, title: "New" }));
    expect(issuesAfterChange(issues, "experience", experience, renamed)).toEqual(issues);
    const reversed = [...experience].reverse();
    expect(issuesAfterChange(issues, "experience", experience, reversed)).toEqual([issues[1]]);
});
