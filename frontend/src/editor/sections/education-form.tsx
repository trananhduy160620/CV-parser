import { LinesField, TextField } from "../../ui/fields";
import { EntryList } from "./entry-list";
import { PeriodFields } from "./period-fields";
import type { FormProps } from "./types";

export function EducationForm({ value, onChange, errorAt }: FormProps<"education">) {
    return (
        <EntryList
            entries={value}
            onChange={onChange}
            noun="degree"
            titleOf={(entry) => entry.degree || entry.school}
            create={(id) => ({
                id,
                school: "",
                degree: "",
                location: "",
                startDate: "",
                endDate: "",
                isCurrent: false,
                details: [],
            })}
        >
            {(entry, update, index) => (
                <>
                    <div className="grid gap-x-4 sm:grid-cols-2">
                        <TextField
                            label="School"
                            value={entry.school}
                            error={errorAt(`${index}.school`)}
                            onChange={(school) => update({ school })}
                        />
                        <TextField
                            label="Degree"
                            value={entry.degree}
                            onChange={(degree) => update({ degree })}
                        />
                        <TextField
                            label="Location"
                            value={entry.location}
                            onChange={(location) => update({ location })}
                        />
                    </div>
                    <PeriodFields
                        value={entry}
                        onChange={update}
                        currentLabel="I study here now"
                        endError={errorAt(`${index}.endDate`)}
                    />
                    <LinesField
                        label="Details"
                        value={entry.details}
                        onChange={(details) => update({ details })}
                    />
                </>
            )}
        </EntryList>
    );
}
