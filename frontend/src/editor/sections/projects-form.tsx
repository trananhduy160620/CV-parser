import { LinesField, TextField } from "../../ui/fields";
import { EntryList } from "./entry-list";
import { PeriodFields } from "./period-fields";
import type { FormProps } from "./types";

export function ProjectsForm({ value, onChange, errorAt }: FormProps<"projects">) {
    return (
        <EntryList
            entries={value}
            onChange={onChange}
            noun="project"
            titleOf={(project) => project.name}
            create={(id) => ({
                id,
                name: "",
                role: "",
                url: "",
                startDate: "",
                endDate: "",
                isCurrent: false,
                highlights: [],
            })}
        >
            {(project, update, index) => (
                <>
                    <div className="grid gap-x-4 sm:grid-cols-2">
                        <TextField
                            label="Project name"
                            value={project.name}
                            error={errorAt(`${index}.name`)}
                            onChange={(name) => update({ name })}
                        />
                        <TextField
                            label="Your role"
                            value={project.role}
                            onChange={(role) => update({ role })}
                        />
                        <TextField
                            label="Link"
                            inputMode="url"
                            value={project.url}
                            error={errorAt(`${index}.url`)}
                            onChange={(url) => update({ url })}
                        />
                    </div>
                    <PeriodFields
                        value={project}
                        onChange={update}
                        currentLabel="I work on this now"
                        endError={errorAt(`${index}.endDate`)}
                    />
                    <LinesField
                        label="What you did"
                        value={project.highlights}
                        onChange={(highlights) => update({ highlights })}
                    />
                </>
            )}
        </EntryList>
    );
}
