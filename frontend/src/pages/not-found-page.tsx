import { Link } from "react-router";
import { Page } from "../layout/page";

export function NotFoundPage() {
    return (
        <Page>
            <h1 className="text-2xl font-bold">This page does not exist</h1>
            <Link
                to="/"
                className="mt-2 inline-flex min-h-11 items-center text-accent-strong underline"
            >
                Go to the upload page
            </Link>
        </Page>
    );
}
