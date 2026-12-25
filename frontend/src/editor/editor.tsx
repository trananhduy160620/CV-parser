import { useNavigate, useSearchParams } from "react-router";
import { deleteCv } from "../api/cvs";
import type { Cv, SectionName } from "../api/cv-types";
import { Button } from "../ui/button";
import { isEmptySection, SECTIONS } from "./content";
import { DeleteButton } from "./delete-button";
import { SaveIndicator } from "./save-indicator";
import { SectionForm } from "./section-form";
import { SectionList, type Mark } from "./section-list";
import { useCheckedSections } from "./use-checked-sections";
import { useEditor } from "./use-editor";

export function Editor({ cv }: { cv: Cv }) {
    const navigate = useNavigate();
    const [params, setParams] = useSearchParams();
    const { content, issues, status, change, flush, discard } = useEditor(cv);
    const { checked, markChecked } = useCheckedSections(cv.id);

    // The section is part of the address, so a reload or a link opens the same one.
    const current = SECTIONS.find(({ name }) => name === params.get("section")) ?? SECTIONS[0]!;

    /** What the parser was unsure about, until the visitor has looked at it. */
    function doubtsAbout(name: SectionName): string[] {
        if (name === "other" || checked.includes(name)) return [];
        const { level, reasons } = cv.parseReport.sections[name];
        return level === "high" ? [] : reasons;
    }

    function markOf(name: SectionName): Mark {
        if (issues.some(({ path }) => path.startsWith(`${name}.`))) return "check";
        if (isEmptySection(content, name)) return "empty";
        return doubtsAbout(name).length > 0 ? "check" : undefined;
    }

    async function openExport() {
        // The PDF is made from the saved content. After a failure, the message is on this page.
        if (await flush()) navigate(`/cvs/${cv.id}/export`);
    }

    async function remove() {
        await deleteCv(cv.id);
        discard();
        navigate("/");
    }

    const doubts = doubtsAbout(current.name);

    return (
        <>
            <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
                <div className="min-w-0">
                    <h1 className="text-2xl font-bold">Review and edit your CV</h1>
                    <p className="break-words text-muted">{cv.fileName}</p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                    <SaveIndicator status={status} onRetry={() => void flush()} />
                    <DeleteButton fileName={cv.fileName} onDelete={remove} />
                    <Button look="primary" onClick={() => void openExport()}>
                        Export
                    </Button>
                </div>
            </div>

            <div className="mt-6 grid items-start gap-6 md:grid-cols-[14rem_minmax(0,1fr)]">
                <SectionList
                    current={current.name}
                    markOf={markOf}
                    onSelect={(name) => setParams({ section: name }, { replace: true })}
                />
                <section
                    aria-labelledby="section-title"
                    className="min-w-0 rounded-2xl border border-line bg-white p-4 sm:p-6"
                >
                    <h2 id="section-title" className="mb-4 text-xl font-semibold">
                        {current.label}
                    </h2>
                    {doubts.length > 0 && (
                        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-warning-soft px-4 py-3">
                            <div>
                                <p className="font-medium">Please check this section</p>
                                <ul className="text-sm">
                                    {doubts.map((reason) => (
                                        <li key={reason}>{reason}</li>
                                    ))}
                                </ul>
                            </div>
                            <Button onClick={() => markChecked(current.name)}>Looks good</Button>
                        </div>
                    )}
                    <SectionForm
                        key={current.name}
                        name={current.name}
                        content={content}
                        issues={issues}
                        onChange={change}
                    />
                </section>
            </div>
        </>
    );
}
