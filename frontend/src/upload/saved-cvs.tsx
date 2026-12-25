import { useEffect, useState } from "react";
import { Link } from "react-router";
import { listCvs, type CvSummary } from "../api/cvs";

const dateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short" });

/** Lets a returning visitor continue. Shows nothing when there is nothing to continue. */
export function SavedCvs() {
    const [cvs, setCvs] = useState<CvSummary[]>([]);
    const [hasFailed, setHasFailed] = useState(false);

    useEffect(() => {
        let active = true;
        listCvs().then(
            (list) => active && setCvs(list),
            () => active && setHasFailed(true),
        );
        return () => {
            active = false;
        };
    }, []);

    if (hasFailed) {
        return (
            <p className="text-center text-muted">
                Your saved CVs could not be loaded. Reload the page to try again.
            </p>
        );
    }
    if (cvs.length === 0) return null;

    return (
        <section aria-labelledby="saved-title">
            <h2 id="saved-title" className="font-semibold">
                Continue editing
            </h2>
            <ul className="mt-3 divide-y divide-line rounded-xl border border-line bg-white">
                {cvs.map((cv) => (
                    <li key={cv.id}>
                        <Link
                            to={`/cvs/${cv.id}`}
                            className="block rounded-xl px-4 py-3 hover:bg-page"
                        >
                            <span className="block font-medium break-words">{cv.fileName}</span>
                            <span className="text-sm text-muted">
                                Last saved {dateFormat.format(new Date(cv.updatedAt))}
                            </span>
                        </Link>
                    </li>
                ))}
            </ul>
        </section>
    );
}
