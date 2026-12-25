import { useNavigate } from "react-router";
import { Page } from "../layout/page";
import { DropArea } from "../upload/drop-area";
import { SavedCvs } from "../upload/saved-cvs";
import { isBusy, useUpload } from "../upload/use-upload";

/** `isConnected` is false until the visitor has a session. A file can be chosen before that. */
export function UploadPage({ isConnected }: { isConnected: boolean }) {
    const navigate = useNavigate();
    const { state, start, cancel } = useUpload((id) => navigate(`/cvs/${id}`));

    return (
        <Page step="Upload">
            <div className="mx-auto max-w-2xl sm:py-8">
                <div className="text-center">
                    <h1 className="text-3xl font-bold text-balance sm:text-4xl">
                        Upload your CV and edit it now
                    </h1>
                    <p className="mt-4 text-lg text-muted">
                        Turn your PDF into sections you can edit, then download a clean new one.
                    </p>
                </div>
                <div className="mt-8">
                    <DropArea state={state} onFiles={start} onCancel={cancel} />
                </div>
                {/* Opening another CV would stop the upload, so do not offer it meanwhile. */}
                <div hidden={isBusy(state)}>{isConnected && <SavedCvs />}</div>
            </div>
        </Page>
    );
}
