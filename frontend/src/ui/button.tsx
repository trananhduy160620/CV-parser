import type { ComponentProps } from "react";

const STYLES = {
    primary: "bg-accent text-white hover:bg-accent-strong",
    secondary: "border border-muted/60 bg-white hover:bg-page",
    danger: "bg-danger text-white hover:brightness-90",
    quiet: "text-muted hover:bg-page hover:text-ink",
};

interface Props extends ComponentProps<"button"> {
    look?: keyof typeof STYLES;
}

export function Button({ look = "secondary", className = "", ...props }: Props) {
    return (
        <button
            type="button"
            className={`min-h-11 rounded-md px-4 font-medium disabled:cursor-default disabled:opacity-40 ${STYLES[look]} ${className}`}
            {...props}
        />
    );
}
