const STEPS = ["Upload", "Edit", "Export"] as const;
export type Step = (typeof STEPS)[number];

/** Shows where the visitor is. It is not a menu: a step opens only after the one before it. */
export function Steps({ current }: { current: Step }) {
    return (
        <ol aria-label="Progress" className="flex items-center gap-3 sm:gap-6">
            {STEPS.map((step, index) => {
                const isCurrent = step === current;
                return (
                    <li
                        key={step}
                        aria-current={isCurrent ? "step" : undefined}
                        className={`flex items-center gap-2 text-sm ${
                            isCurrent ? "font-semibold text-ink" : "text-muted"
                        }`}
                    >
                        <span
                            className={`grid size-6 place-items-center rounded-full border text-xs ${
                                isCurrent
                                    ? "border-accent bg-accent text-white"
                                    : "border-muted bg-white"
                            }`}
                        >
                            {index + 1}
                        </span>
                        {step}
                    </li>
                );
            })}
        </ol>
    );
}
