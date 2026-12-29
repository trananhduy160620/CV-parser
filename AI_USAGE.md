# AI usage

## Tools

| Tool                          | Used for                                                                                                      |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Gemini                        | Used inside the app to sort the text of a CV into sections                                                    |
| Claude Code (Claude Opus 5.6) | Wrote the code of the backend and the web app, the tests, sample CVs, CI and deployment files, and the README |

I chose the stack: Express, Drizzle with Postgres, better-auth, Zod and Vitest.

## Examples where I rejected or fixed AI output

### 1. Upload progress

The AI first built a simple, thin progress bar. When I uploaded my CV, the bar was hard to see, and it was not clear that the file was still uploading or being read. A user could think that the page was frozen.

I asked the AI to rebuild this screen with a better UI/UX. Now it shows a spinner, the current step (Upload, Read, Edit), the progress and how many seconds have passed. I uploaded a CV again to check it. (Commit `f876418`)

### 2. Contact links

The AI first showed the contact links as long, plain addresses. I tested the page by clicking a link, and nothing opened. This is bad for a recruiter who wants to visit my GitHub or LinkedIn.

I asked the AI to show a short name, such as "GitHub", that opens the link in a new tab. Each link now also has its own Edit and Remove buttons. I clicked the links again to check them. (Commits `400e408` and `5c9c23f`)
