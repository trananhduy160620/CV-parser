/** The same rule as in backend/src/cv/cv.validation.ts. It also keeps "javascript:" out of links. */
const isWebAddress = (link: string) => /^(https?:\/\/)?[\w-]+(\.[\w-]+)+([/?#]\S*)?$/i.test(link);

const SITES: Record<string, string> = {
    "github.com": "GitHub",
    "gitlab.com": "GitLab",
    "linkedin.com": "LinkedIn",
    "behance.net": "Behance",
    "dribbble.com": "Dribbble",
    "facebook.com": "Facebook",
    "kaggle.com": "Kaggle",
    "medium.com": "Medium",
    "stackoverflow.com": "Stack Overflow",
    "youtube.com": "YouTube",
};

export interface CvLink {
    /** What the reader sees: "GitHub", or a short address for other sites. */
    text: string;
    /** Missing when the text is not a web address, so it must not be clickable. */
    href?: string | undefined;
}

const shorten = (link: string) => link.replace(/^(https?:\/\/)?(www\.)?/i, "").replace(/\/$/, "");

function siteName(link: string): string | undefined {
    const host = shorten(link).split(/[/?#]/)[0]!.toLowerCase();
    const site = Object.keys(SITES).find((name) => host === name || host.endsWith(`.${name}`));
    return site && SITES[site];
}

/** Hides each address behind a name. backend/src/export/links.ts does the same. */
export function describeLinks(links: string[]): CvLink[] {
    const names = links.map(siteName);
    return links.map((raw, index) => {
        const link = raw.trim();
        if (!isWebAddress(link)) return { text: link };
        const name = names[index];
        // Two links called "GitHub" could not be told apart.
        const isUnique = names.filter((other) => other === name).length === 1;
        return {
            text: name && isUnique ? name : shorten(link),
            href: /^https?:\/\//i.test(link) ? link : `https://${link}`,
        };
    });
}
