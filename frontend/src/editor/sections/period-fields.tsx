import { Checkbox, DateField } from "../../ui/fields";

interface Period {
    startDate: string;
    endDate: string;
    isCurrent: boolean;
}

interface Props {
    value: Period;
    onChange: (changes: Partial<Period>) => void;
    /** Such as "I work here now". */
    currentLabel: string;
    endError: string | undefined;
}

export function PeriodFields({ value, onChange, currentLabel, endError }: Props) {
    return (
        <>
            <div className="grid gap-x-4 sm:grid-cols-2">
                <DateField
                    label="Start"
                    value={value.startDate}
                    onChange={(startDate) => onChange({ startDate })}
                />
                <DateField
                    label="End"
                    value={value.endDate}
                    disabled={value.isCurrent}
                    error={endError}
                    onChange={(endDate) => onChange({ endDate })}
                />
            </div>
            <Checkbox
                label={currentLabel}
                value={value.isCurrent}
                onChange={(isCurrent) =>
                    onChange(isCurrent ? { isCurrent, endDate: "" } : { isCurrent })
                }
            />
        </>
    );
}
