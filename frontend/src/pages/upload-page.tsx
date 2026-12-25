import { Page } from "../layout/page";

export function UploadPage() {
    return (
        <Page step="Upload">
            <div className="mx-auto max-w-2xl py-8 text-center sm:py-16">
                <h1 className="text-3xl font-bold text-balance sm:text-4xl">
                    Upload your CV and edit it now
                </h1>
                <p className="mt-4 text-lg text-muted">
                    Turn your PDF into sections you can edit, then download a clean new one.
                </p>
            </div>
        </Page>
    );
}
