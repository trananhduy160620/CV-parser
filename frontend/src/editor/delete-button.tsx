import { useRef, useState } from "react";
import { messageOf } from "../api/client";
import { Button } from "../ui/button";

interface Props {
    fileName: string;
    onDelete: () => Promise<void>;
}

/** Asks before it deletes. The browser's own dialog keeps the focus inside and closes on Escape. */
export function DeleteButton({ fileName, onDelete }: Props) {
    const dialog = useRef<HTMLDialogElement>(null);
    const [isDeleting, setIsDeleting] = useState(false);
    const [error, setError] = useState<string>();

    async function confirm() {
        setIsDeleting(true);
        setError(undefined);
        try {
            await onDelete();
        } catch (reason) {
            setError(messageOf(reason));
            setIsDeleting(false);
        }
    }

    return (
        <>
            <Button onClick={() => dialog.current?.showModal()}>Delete</Button>
            <dialog
                ref={dialog}
                aria-labelledby="delete-title"
                className="m-auto w-[min(26rem,calc(100%-2rem))] rounded-xl p-6 shadow-xl backdrop:bg-ink/50"
            >
                <h2 id="delete-title" className="text-lg font-semibold">
                    Delete this CV?
                </h2>
                <p className="mt-2 break-words text-muted">
                    {fileName} and all your changes will be gone. You can then upload another CV.
                </p>
                <p role="alert" className="min-h-6 pt-2 text-sm text-danger">
                    {error}
                </p>
                <div className="mt-3 flex justify-end gap-3">
                    <Button onClick={() => dialog.current?.close()}>Keep it</Button>
                    <Button look="danger" disabled={isDeleting} onClick={() => void confirm()}>
                        Delete CV
                    </Button>
                </div>
            </dialog>
        </>
    );
}
