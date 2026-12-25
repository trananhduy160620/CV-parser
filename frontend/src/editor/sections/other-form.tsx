import { LinesField, TextField } from "../../ui/fields";
import { EntryList } from "./entry-list";
import type { FormProps } from "./types";

export function OtherForm({ value, onChange }: FormProps<"other">) {
    return (
        <EntryList
            entries={value}
            onChange={onChange}
            noun="block"
            titleOf={(section) => section.title}
            create={(id) => ({ id, title: "", lines: [] })}
        >
            {(section, update) => (
                <>
                    <TextField
                        label="Title"
                        hint="such as Languages or Awards"
                        value={section.title}
                        onChange={(title) => update({ title })}
                    />
                    <LinesField
                        label="Text"
                        value={section.lines}
                        onChange={(lines) => update({ lines })}
                    />
                </>
            )}
        </EntryList>
    );
}
