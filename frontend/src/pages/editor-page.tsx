import { Link, useParams } from "react-router";
import { Editor } from "../editor/editor";
import { useCv } from "../editor/use-cv";
import { Page } from "../layout/page";
import { Button } from "../ui/button";

export function EditorPage({ isConnected }: { isConnected: boolean }) {
    const { id = "" } = useParams();
    const { state, retry } = useCv(id, isConnected);

    return (
        <Page step="Edit">
            {state.status === "ready" ? (
                <Editor key={state.cv.id} cv={state.cv} />
            ) : (
                <>
                    <h1 className="text-2xl font-bold">Review and edit your CV</h1>
                    {state.status === "loading" && <Skeleton />}
                    {state.status === "missing" && (
                        <div className="mt-4">
                            <p>This CV does not exist. It may have been deleted.</p>
                            <Link
                                to="/"
                                className="inline-flex min-h-11 items-center text-accent-strong underline"
                            >
                                Upload a CV
                            </Link>
                        </div>
                    )}
                    {state.status === "failed" && (
                        <div role="alert" className="mt-4 space-y-3">
                            <p className="text-danger">{state.message}</p>
                            <Button onClick={retry}>Try again</Button>
                        </div>
                    )}
                </>
            )}
        </Page>
    );
}

/** Has the shape of the editor, so the page does not jump when the CV arrives. */
function Skeleton() {
    return (
        <div role="status">
            <span className="sr-only">Loading your CV</span>
            <div className="mt-12 grid gap-6 motion-safe:animate-pulse md:grid-cols-[14rem_minmax(0,1fr)] xl:grid-cols-[14rem_minmax(0,1fr)_minmax(0,1fr)]">
                <div className="h-48 rounded-md bg-line/60 md:h-80" />
                <div className="h-96 rounded-2xl bg-line/60" />
                <div className="hidden h-96 rounded-sm bg-line/60 xl:block" />
            </div>
        </div>
    );
}
