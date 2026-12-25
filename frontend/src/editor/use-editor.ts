import { useEffect, useState } from "react";
import { saveCv } from "../api/cvs";
import type { Cv, CvContent, SectionName } from "../api/cv-types";
import { createAutosave, type SaveStatus } from "./autosave";
import { issuesAfterChange, toSaved } from "./content";

/** Holds the content of one CV while it is edited, and saves every change. */
export function useEditor(cv: Cv) {
    const [content, setContent] = useState(cv.content);
    const [issues, setIssues] = useState(cv.issues);
    const [status, setStatus] = useState<SaveStatus>({ step: "saved" });
    const [autosave] = useState(() =>
        createAutosave({
            save: (next: CvContent) => saveCv(cv.id, toSaved(next)),
            onSaved: (saved) => setIssues(saved.issues),
            onStatus: setStatus,
        }),
    );

    useEffect(() => {
        const saveNow = () => void autosave.flush();
        const warn = (event: BeforeUnloadEvent) => {
            if (!autosave.hasUnsaved()) return;
            saveNow();
            event.preventDefault(); // The browser asks whether to leave.
        };
        // Phones often close a page without "beforeunload", but they always hide it first.
        document.addEventListener("visibilitychange", saveNow);
        window.addEventListener("beforeunload", warn);
        return () => {
            document.removeEventListener("visibilitychange", saveNow);
            window.removeEventListener("beforeunload", warn);
            saveNow(); // Going to another page of the app
        };
    }, [autosave]);

    function change<Name extends SectionName>(name: Name, value: CvContent[Name]) {
        const next = { ...content, [name]: value };
        setContent(next);
        setIssues((old) => issuesAfterChange(old, name, content[name], value));
        autosave.change(next);
    }

    return { content, issues, status, change, flush: autosave.flush, discard: autosave.discard };
}
