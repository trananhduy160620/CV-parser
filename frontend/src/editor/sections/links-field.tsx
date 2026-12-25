import { useRef, useState } from "react";
import { describeLinks } from "../../preview/links";
import { Button } from "../../ui/button";
import { TextField } from "../../ui/fields";

const MAX_LINKS = 20; // The API has the same limit

interface Props {
    value: string[];
    onChange: (links: string[]) => void;
    errorAt: (index: number) => string | undefined;
}

/** Shows each link by its name, such as "GitHub". The address appears only while it is edited. */
export function LinksField({ value, onChange, errorAt }: Props) {
    // The row that was used last. It has the focus, on its address or on its Edit button.
    const [active, setActive] = useState<{ index: number; isEditing: boolean }>();
    const addButton = useRef<HTMLButtonElement>(null);
    const names = describeLinks(value);

    function add() {
        onChange([...value, ""]);
        setActive({ index: value.length, isEditing: true });
    }

    function remove(index: number) {
        onChange(value.filter((_, other) => other !== index));
        setActive(undefined);
        addButton.current?.focus();
    }

    /** Blank links are not saved, so the API does not count them. */
    const errorOf = (index: number) =>
        value[index]!.trim() === ""
            ? undefined
            : errorAt(value.slice(0, index).filter((link) => link.trim() !== "").length);

    return (
        <div role="group" aria-labelledby="links-title">
            <p id="links-title" className="mb-1 text-sm font-medium">
                Links
            </p>
            <ul>
                {names.map(({ text, href }, index) => {
                    const link = value[index]!;
                    const isActive = active?.index === index;
                    const removeButton = (
                        <Button
                            look="quiet"
                            aria-label={`Remove ${text || "link"}`}
                            onClick={() => remove(index)}
                        >
                            Remove
                        </Button>
                    );

                    if (link.trim() === "" || (isActive && active.isEditing))
                        return (
                            <li key={index}>
                                <form
                                    className="flex flex-wrap items-start gap-x-2 sm:flex-nowrap"
                                    onSubmit={(event) => {
                                        event.preventDefault();
                                        setActive({ index, isEditing: false });
                                    }}
                                >
                                    <div className="w-full">
                                        <TextField
                                            label={`Address of link ${index + 1}`}
                                            inputMode="url"
                                            autoFocus={isActive}
                                            onFocus={() => setActive({ index, isEditing: true })}
                                            value={link}
                                            error={errorOf(index)}
                                            onChange={(next) => onChange(value.with(index, next))}
                                        />
                                    </div>
                                    <div className="flex gap-2 sm:mt-6">
                                        <Button type="submit" disabled={link.trim() === ""}>
                                            Done
                                        </Button>
                                        {removeButton}
                                    </div>
                                </form>
                            </li>
                        );

                    return (
                        <li key={index} className="border-b border-line py-1">
                            <div className="flex items-center gap-1">
                                <div className="min-w-0 flex-1 wrap-anywhere">
                                    {href ? (
                                        <a
                                            href={href}
                                            target="_blank"
                                            rel="noreferrer"
                                            className="inline-flex min-h-11 items-center text-accent-strong underline"
                                        >
                                            {text}
                                            <span className="sr-only"> (opens in a new tab)</span>
                                        </a>
                                    ) : (
                                        text
                                    )}
                                </div>
                                <Button
                                    look="quiet"
                                    aria-label={`Edit ${text}`}
                                    autoFocus={isActive}
                                    onClick={() => setActive({ index, isEditing: true })}
                                >
                                    Edit
                                </Button>
                                {removeButton}
                            </div>
                            {errorOf(index) && (
                                <p className="pb-1 text-sm text-danger">{errorOf(index)}</p>
                            )}
                        </li>
                    );
                })}
            </ul>
            <Button
                ref={addButton}
                className="mt-2"
                disabled={value.length >= MAX_LINKS}
                onClick={add}
            >
                Add a link
            </Button>
        </div>
    );
}
