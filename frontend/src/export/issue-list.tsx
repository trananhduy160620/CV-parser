import { Link } from "react-router";
import type { Cv } from "../api/cv-types";
import { placeOf } from "./issues";

/** Problems that are left. They do not stop the export, because the visitor may want them so. */
export function IssueList({ cv }: { cv: Cv }) {
    if (cv.issues.length === 0) return null;
    return (
        <section
            aria-labelledby="issues-title"
            className="rounded-lg bg-warning-soft px-4 py-3 text-sm"
        >
            <h2 id="issues-title" className="text-base font-medium">
                Check before you send it
            </h2>
            <ul>
                {cv.issues.map((issue) => {
                    const { section, label } = placeOf(issue, cv.content);
                    return (
                        <li key={issue.path + issue.message}>
                            <Link
                                to={`/cvs/${cv.id}?section=${section}`}
                                className="block min-h-11 py-2 wrap-anywhere"
                            >
                                <span className="font-medium underline">{label}</span>
                                <span className="block">{issue.message}</span>
                            </Link>
                        </li>
                    );
                })}
            </ul>
        </section>
    );
}
