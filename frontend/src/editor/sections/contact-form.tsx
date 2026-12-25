import type { Contact } from "../../api/cv-types";
import { LinesField, TextField } from "../../ui/fields";
import type { FormProps } from "./types";

export function ContactForm({ value, onChange, errorAt }: FormProps<"contact">) {
    const update = (changes: Partial<Contact>) => onChange({ ...value, ...changes });
    // All links share one field, so say which one is wrong.
    const links = value.links.filter((link) => link.trim() !== "");
    const wrongLink = links.findIndex((_, index) => errorAt(`links.${index}`));

    return (
        <div className="grid gap-x-4 sm:grid-cols-2">
            <TextField
                label="Full name"
                value={value.fullName}
                error={errorAt("fullName")}
                onChange={(fullName) => update({ fullName })}
            />
            <TextField
                label="Job title"
                value={value.headline}
                onChange={(headline) => update({ headline })}
            />
            <TextField
                label="Email"
                inputMode="email"
                value={value.email}
                error={errorAt("email")}
                onChange={(email) => update({ email })}
            />
            <TextField
                label="Phone"
                type="tel"
                value={value.phone}
                error={errorAt("phone")}
                onChange={(phone) => update({ phone })}
            />
            <TextField
                label="Location"
                value={value.location}
                onChange={(location) => update({ location })}
            />
            <div className="sm:col-span-2">
                <LinesField
                    label="Links"
                    value={value.links}
                    error={
                        wrongLink === -1
                            ? undefined
                            : `Link ${wrongLink + 1}: ${errorAt(`links.${wrongLink}`)}`
                    }
                    onChange={(next) => update({ links: next })}
                />
            </div>
        </div>
    );
}
