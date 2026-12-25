import { LinesField, TextField } from "../../ui/fields";
import { EntryList } from "./entry-list";
import { PeriodFields } from "./period-fields";
import type { FormProps } from "./types";

export function ExperienceForm({ value, onChange, errorAt }: FormProps<"experience">) {
    return (
        <EntryList
            entries={value}
            onChange={onChange}
            noun="job"
            titleOf={(job) => job.title || job.company}
            create={(id) => ({
                id,
                title: "",
                company: "",
                location: "",
                startDate: "",
                endDate: "",
                isCurrent: false,
                highlights: [],
            })}
        >
            {(job, update, index) => (
                <>
                    <div className="grid gap-x-4 sm:grid-cols-2">
                        <TextField
                            label="Job title"
                            value={job.title}
                            error={errorAt(`${index}.title`)}
                            onChange={(title) => update({ title })}
                        />
                        <TextField
                            label="Company"
                            value={job.company}
                            error={errorAt(`${index}.company`)}
                            onChange={(company) => update({ company })}
                        />
                        <TextField
                            label="Location"
                            value={job.location}
                            onChange={(location) => update({ location })}
                        />
                    </div>
                    <PeriodFields
                        value={job}
                        onChange={update}
                        currentLabel="I work here now"
                        endError={errorAt(`${index}.endDate`)}
                    />
                    <LinesField
                        label="What you did"
                        value={job.highlights}
                        onChange={(highlights) => update({ highlights })}
                    />
                </>
            )}
        </EntryList>
    );
}
