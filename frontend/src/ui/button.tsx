import type { ComponentProps } from "react";

const STYLES = {
    primary: "bg-accent text-white hover:bg-accent-strong",
    secondary: "border border-muted/60 bg-white hover:bg-page",
    danger: "bg-danger text-white hover:brightness-90",
    quiet: "text-muted hover:bg-page hover:text-ink",
};

type Look = keyof typeof STYLES;

/** Also for links that look like a button. */
export const buttonStyle = (look: Look, className = "") =>
    `inline-flex min-h-11 items-center justify-center rounded-md px-4 font-medium disabled:cursor-default disabled:opacity-40 ${STYLES[look]} ${className}`;

interface Props extends ComponentProps<"button"> {
    look?: Look;
}

export function Button({ look = "secondary", className, ...props }: Props) {
    return <button type="button" className={buttonStyle(look, className)} {...props} />;
}
