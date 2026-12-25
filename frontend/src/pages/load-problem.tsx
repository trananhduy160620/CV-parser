import { Link } from "react-router";
import type { CvState } from "../editor/use-cv";
import { Button } from "../ui/button";

interface Props {
    state: Extract<CvState, { status: "missing" | "failed" }>;
    onRetry: () => void;
}

/** Shown instead of a CV that could not be loaded. */
export function LoadProblem({ state, onRetry }: Props) {
    if (state.status === "missing")
        return (
            <div className="mt-4">
                <p>This CV does not exist. It may have been deleted.</p>
                <Link
                    to="/"
                    className="inline-flex min-h-11 items-center text-accent-strong underline"
                >
                    Upload a CV
                </Link>
            </div>
        );
    return (
        <div role="alert" className="mt-4 space-y-3">
            <p className="text-danger">{state.message}</p>
            <Button onClick={onRetry}>Try again</Button>
        </div>
    );
}
