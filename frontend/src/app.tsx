import { Route, Routes } from "react-router";
import { SessionNotice } from "./layout/session-notice";
import { EditorPage } from "./pages/editor-page";
import { ExportPage } from "./pages/export-page";
import { NotFoundPage } from "./pages/not-found-page";
import { UploadPage } from "./pages/upload-page";
import { useSession } from "./session/use-session";

export function App() {
    const { state, retry } = useSession();
    const isConnected = state.status === "ready";

    return (
        <>
            <Routes>
                <Route path="/" element={<UploadPage isConnected={isConnected} />} />
                <Route path="/cvs/:id" element={<EditorPage isConnected={isConnected} />} />
                <Route path="/cvs/:id/export" element={<ExportPage isConnected={isConnected} />} />
                <Route path="*" element={<NotFoundPage />} />
            </Routes>
            <SessionNotice state={state} onRetry={retry} />
        </>
    );
}
