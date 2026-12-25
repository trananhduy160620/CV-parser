import { useParams } from "react-router";
import { useCv } from "../editor/use-cv";
import { ExportView } from "../export/export-view";
import { Page } from "../layout/page";
import { LoadProblem } from "./load-problem";

export function ExportPage({ isConnected }: { isConnected: boolean }) {
    const { id = "" } = useParams();
    const { state, retry } = useCv(id, isConnected);

    return (
        <Page step="Export">
            <h1 className="text-2xl font-bold">Export your CV</h1>
            {state.status === "loading" && <Skeleton />}
            {(state.status === "missing" || state.status === "failed") && (
                <LoadProblem state={state} onRetry={retry} />
            )}
            {state.status === "ready" && <ExportView key={state.cv.id} cv={state.cv} />}
        </Page>
    );
}

/** Has the shape of the page, so nothing jumps when the CV arrives. */
function Skeleton() {
    return (
        <div role="status">
            <span className="sr-only">Loading your CV</span>
            <div className="mt-6 grid gap-6 motion-safe:animate-pulse md:grid-cols-[18rem_minmax(0,1fr)]">
                <div className="h-60 rounded-md bg-line/60" />
                <div className="h-[80dvh] min-h-96 rounded-sm bg-line/60" />
            </div>
        </div>
    );
}
