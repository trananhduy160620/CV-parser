import type { Contact } from "../../api/cv-types";
import { TextField } from "../../ui/fields";
import { LinksField } from "./links-field";
import type { FormProps } from "./types";

export function ContactForm({ value, onChange, errorAt }: FormProps<"contact">) {
    const update = (changes: Partial<Contact>) => onChange({ ...value, ...changes });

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
                <LinksField
                    value={value.links}
                    errorAt={(index) => errorAt(`links.${index}`)}
                    onChange={(links) => update({ links })}
                />
            </div>
        </div>
    );
}
