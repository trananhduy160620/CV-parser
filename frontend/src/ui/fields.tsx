import { useId, type ComponentProps, type ReactNode } from "react";

const INPUT =
    "w-full rounded-md border bg-white px-3 py-2 disabled:bg-page disabled:text-muted aria-invalid:border-danger border-muted/60";

/** Connects the message to its input, so a screen reader reads them together. */
const describe = (id: string, error: string | undefined) => ({
    id,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": error ? `${id}-error` : undefined,
});

interface FrameProps {
    id: string;
    label: string;
    hint?: string;
    error: string | undefined;
    children: ReactNode;
}

function Frame({ id, label, hint, error, children }: FrameProps) {
    return (
        <div className="min-w-0">
            <label htmlFor={id} className="mb-1 block text-sm font-medium">
                {label}
                {hint && <span className="font-normal text-muted"> ({hint})</span>}
            </label>
            {children}
            {/* The line is always there, so a message does not move the form. */}
            <p id={`${id}-error`} className="min-h-6 pt-0.5 text-sm text-danger">
                {error}
            </p>
        </div>
    );
}

interface FieldProps<Value> {
    label: string;
    hint?: string;
    value: Value;
    onChange: (value: Value) => void;
    error?: string | undefined;
}

export function TextField({
    label,
    hint,
    value,
    onChange,
    error,
    ...input
}: FieldProps<string> &
    Pick<ComponentProps<"input">, "type" | "inputMode" | "autoFocus" | "onFocus">) {
    const id = useId();
    return (
        <Frame id={id} label={label} hint={hint} error={error}>
            <input
                {...input}
                {...describe(id, error)}
                className={`${INPUT} min-h-11`}
                maxLength={500} // The API has the same limit
                value={value}
                onChange={(event) => onChange(event.target.value)}
            />
        </Frame>
    );
}

export function TextArea({ label, hint, value, onChange, error }: FieldProps<string>) {
    const id = useId();
    return (
        <Frame id={id} label={label} hint={hint} error={error}>
            <textarea
                {...describe(id, error)}
                className={`${INPUT} field-sizing-content min-h-32`}
                maxLength={5000} // The API has the same limit
                value={value}
                onChange={(event) => onChange(event.target.value)}
            />
        </Frame>
    );
}

/** A list with one item per line. */
export function LinesField({ label, value, onChange, error }: FieldProps<string[]>) {
    const id = useId();
    return (
        <Frame id={id} label={label} hint="one per line" error={error}>
            <textarea
                {...describe(id, error)}
                className={`${INPUT} field-sizing-content min-h-24`}
                value={value.join("\n")}
                onChange={(event) => {
                    const text = event.target.value;
                    onChange(text === "" ? [] : text.split("\n"));
                }}
            />
        </Frame>
    );
}

export function Checkbox({ label, value, onChange }: FieldProps<boolean>) {
    return (
        <label className="flex min-h-11 w-fit cursor-pointer items-center gap-3">
            <input
                type="checkbox"
                className="size-5 accent-accent"
                checked={value}
                onChange={(event) => onChange(event.target.checked)}
            />
            {label}
        </label>
    );
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const LAST_YEAR = new Date().getFullYear() + 10;
const YEARS = Array.from({ length: LAST_YEAR - 1950 + 1 }, (_, index) => String(LAST_YEAR - index));

interface DateFieldProps extends FieldProps<string> {
    disabled?: boolean;
}

/** Edits "2021-03" or "2021". Two lists cannot hold a half-typed date, which would not save. */
export function DateField({ label, value, onChange, error, disabled }: DateFieldProps) {
    const id = useId();
    const [year = "", month = ""] = value.split("-");
    const years = year === "" || YEARS.includes(year) ? YEARS : [...YEARS, year];

    return (
        <fieldset disabled={disabled} className="min-w-0">
            <legend className="mb-1 text-sm font-medium">{label}</legend>
            <div className="grid grid-cols-2 gap-2">
                <select
                    aria-label={`${label}: year`}
                    {...describe(id, error)}
                    className={`${INPUT} min-h-11`}
                    value={year}
                    onChange={({ target }) =>
                        onChange(target.value && month ? `${target.value}-${month}` : target.value)
                    }
                >
                    <option value="">Year</option>
                    {years.map((option) => (
                        <option key={option}>{option}</option>
                    ))}
                </select>
                <select
                    aria-label={`${label}: month`}
                    className={`${INPUT} min-h-11`}
                    disabled={year === ""}
                    value={month}
                    onChange={({ target }) =>
                        onChange(target.value ? `${year}-${target.value}` : year)
                    }
                >
                    <option value="">Month</option>
                    {MONTHS.map((name, index) => (
                        <option key={name} value={String(index + 1).padStart(2, "0")}>
                            {name}
                        </option>
                    ))}
                </select>
            </div>
            <p id={`${id}-error`} className="min-h-6 pt-0.5 text-sm text-danger">
                {error}
            </p>
        </fieldset>
    );
}
