import type { ReactNode } from "react";
import { Link } from "react-router";
import { Steps, type Step } from "./steps";

interface Props {
    /** Left out on pages that are not part of the flow. */
    step?: Step;
    children: ReactNode;
}

/** The frame that all pages share. */
export function Page({ step, children }: Props) {
    return (
        <div className="flex min-h-dvh flex-col">
            <header className="border-b border-line bg-white">
                <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-6 gap-y-1 px-4 py-2">
                    <Link to="/" className="flex min-h-11 items-center font-semibold">
                        CV Editor
                    </Link>
                    {step && <Steps current={step} />}
                </div>
            </header>
            <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8">{children}</main>
        </div>
    );
}
