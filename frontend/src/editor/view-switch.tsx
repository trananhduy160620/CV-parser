const VIEWS = { edit: "Edit", preview: "Preview" };

export type View = keyof typeof VIEWS;

interface Props {
    view: View;
    onChange: (view: View) => void;
}

/** Only for screens that are too narrow to show the form and the preview together. */
export function ViewSwitch({ view, onChange }: Props) {
    return (
        <div
            role="group"
            aria-label="View"
            className="mt-4 flex gap-1 rounded-lg bg-line p-1 xl:hidden"
        >
            {(Object.keys(VIEWS) as View[]).map((name) => (
                <button
                    key={name}
                    type="button"
                    aria-pressed={name === view}
                    onClick={() => onChange(name)}
                    className={`min-h-11 flex-1 rounded-md font-medium ${
                        name === view ? "bg-white shadow-sm" : "text-muted hover:text-ink"
                    }`}
                >
                    {VIEWS[name]}
                </button>
            ))}
        </div>
    );
}
