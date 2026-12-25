import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import type { Cv } from "../api/cv-types";
import { CvPreview } from "../preview/cv-preview";
import { Button, buttonStyle } from "../ui/button";
import { IssueList } from "./issue-list";
import { LanguageChoice } from "./language-choice";
import { usePdf } from "./use-pdf";

/** Phones and tablets show only the first page of a PDF inside a page, or download it at once. */
const canShowPdf = () =>
    navigator.pdfViewerEnabled && matchMedia("(min-width: 768px) and (pointer: fine)").matches;

const fileNameOf = ({ content }: Cv) =>
    `${content.contact.fullName.replace(/[\\/:*?"<>|]/g, "").trim() || "CV"}.pdf`;

export function ExportView({ cv }: { cv: Cv }) {
    const [params, setParams] = useSearchParams();
    const lang = params.get("lang") === "vi" ? "vi" : "en";
    const { state, retry } = usePdf(cv.id, lang);
    const [showsPdf] = useState(canShowPdf);

    return (
        <div className="mt-6 grid items-start gap-6 md:grid-cols-[18rem_minmax(0,1fr)]">
            <div className="space-y-5">
                <LanguageChoice
                    value={lang}
                    onChange={(next) => setParams({ lang: next }, { replace: true })}
                />

                {state.status === "ready" ? (
                    <a
                        href={state.url}
                        download={fileNameOf(cv)}
                        className={buttonStyle("primary", "w-full")}
                    >
                        Download PDF
                    </a>
                ) : (
                    <Button look="primary" className="w-full" disabled>
                        {state.status === "loading" ? "Preparing your PDF…" : "Download PDF"}
                    </Button>
                )}
                {state.status === "failed" && (
                    <div role="alert" className="space-y-3">
                        <p className="wrap-anywhere text-danger">{state.message}</p>
                        {state.canRetry && <Button onClick={retry}>Try again</Button>}
                    </div>
                )}

                <IssueList cv={cv} />

                <div className="grid gap-3">
                    <Link to={`/cvs/${cv.id}`} className={buttonStyle("secondary")}>
                        Back to editing
                    </Link>
                    <Link to="/" className={buttonStyle("quiet")}>
                        Upload another CV
                    </Link>
                </div>
            </div>

            {showsPdf && state.status !== "failed" ? (
                <div className="h-[80dvh] min-h-96 overflow-hidden rounded-sm border border-line bg-white shadow-md">
                    {state.status === "ready" && (
                        // Without the toolbar, because its download button would use a random name.
                        <iframe
                            title="Your CV as a PDF"
                            src={`${state.url}#toolbar=0&view=FitH`}
                            className="size-full"
                        />
                    )}
                </div>
            ) : (
                <section aria-label="Preview" className="min-w-0">
                    <p className="mb-2 text-sm text-muted">
                        This is a preview. Lines and pages can break differently in the PDF.
                    </p>
                    <div className="rounded-sm border border-line bg-white p-5 shadow-md sm:p-10">
                        <CvPreview content={cv.content} lang={lang} />
                    </div>
                </section>
            )}
        </div>
    );
}
