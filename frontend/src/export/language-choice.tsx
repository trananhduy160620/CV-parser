import type { Language } from "../preview/labels";

const NAMES: Record<Language, string> = { en: "English", vi: "Tiếng Việt" };

interface Props {
    value: Language;
    onChange: (lang: Language) => void;
}

export function LanguageChoice({ value, onChange }: Props) {
    return (
        <fieldset>
            <legend className="font-medium">Language of the headings</legend>
            <div className="mt-1 flex gap-6">
                {(Object.keys(NAMES) as Language[]).map((lang) => (
                    <label key={lang} className="flex min-h-11 items-center gap-2">
                        <input
                            type="radio"
                            name="lang"
                            className="size-5 accent-accent"
                            checked={lang === value}
                            onChange={() => onChange(lang)}
                        />
                        <span lang={lang}>{NAMES[lang]}</span>
                    </label>
                ))}
            </div>
        </fieldset>
    );
}
