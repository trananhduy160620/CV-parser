import { TextArea } from "../../ui/fields";
import type { FormProps } from "./types";

export function SummaryForm({ value, onChange }: FormProps<"summary">) {
    return (
        <TextArea
            label="Summary"
            hint="two or three sentences about you"
            value={value}
            onChange={onChange}
        />
    );
}
