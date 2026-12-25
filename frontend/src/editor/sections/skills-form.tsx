import { LinesField, TextField } from "../../ui/fields";
import { EntryList } from "./entry-list";
import type { FormProps } from "./types";

export function SkillsForm({ value, onChange }: FormProps<"skills">) {
    return (
        <EntryList
            entries={value}
            onChange={onChange}
            noun="skill group"
            titleOf={(group) => group.category || group.items.slice(0, 3).join(", ")}
            create={(id) => ({ id, category: "", items: [] })}
        >
            {(group, update) => (
                <>
                    <TextField
                        label="Group name"
                        hint="optional"
                        value={group.category}
                        onChange={(category) => update({ category })}
                    />
                    <LinesField
                        label="Skills"
                        value={group.items}
                        onChange={(items) => update({ items })}
                    />
                </>
            )}
        </EntryList>
    );
}
