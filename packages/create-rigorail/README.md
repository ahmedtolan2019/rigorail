# create-rigorail

[![Your 1,000th prompt should be as easy as the first. A thousand screens fly apart, then npm run check passes over them and puts everything back on its rails.](https://raw.githubusercontent.com/ahmedtolan2019/rigorail/main/packages/landing/public/img/readme-opening.webp)](https://ahmedtolan2019.github.io/rigorail/)

**Rigorail is the React template made for AI coding agents.** They can add a screen or
change a rule, and one command tells them what it broke and how to fix it. This package
creates a project from it.

```sh
npm create rigorail@latest my-app
```

**[Open the live demo](https://ahmedtolan2019.github.io/rigorail/demo/)** ·
[See the 42 screens](https://ahmedtolan2019.github.io/rigorail/screens) ·
[Website](https://ahmedtolan2019.github.io/rigorail/) ·
[GitHub](https://github.com/ahmedtolan2019/rigorail)

Works with Claude Code, Codex, Gemini, Copilot and any agent that reads `AGENTS.md`.
Built with React 19, TypeScript, Vite 8, Tailwind CSS 4, shadcn/ui, TanStack Query and
Router, and React Hook Form with Zod.

## Start

```sh
cd my-app
npm install
npm run dev
```

Open http://localhost:5173. The app runs on local sample data, so it needs no backend,
API key or account. You need Node 24 (24.18 or
newer) and npm 11.

Then open the folder with your coding agent and give it a first prompt:

```text
Read AGENTS.md, run npm run check, and summarize how this project is organized.
```

The project's README has
[seven prompts to copy](https://github.com/ahmedtolan2019/rigorail#prompts-for-your-agent),
from the first setup to a new module.

## What you get

**One command that catches what the agent broke.** `npm run check` asks 16 questions and
stops at the first failure with a message the agent can act on:

```text
modules/reports/page.tsx -> modules/requests/categories.ts violates module ownership;
import from "@/modules/requests/public" instead
```

**[42 finished screens](https://ahmedtolan2019.github.io/rigorail/screens) and 61
components.** Tables with saved views, forms, dashboards, approval routes, record pages.
The agent starts from the closest one instead of inventing another table.

![The Requests screen taken apart into the components it is made of.](https://raw.githubusercontent.com/ahmedtolan2019/rigorail/main/packages/landing/public/img/readme-parts-light.webp)

**Modules with walls.** Every business area is one folder with its own rules,
permissions, texts and tests, and one public file for the others.
`npm run module:create -- orders` writes a new one.

**English and Arabic, light and dark, desktop and phone.** Every screen already works in
all of them, and the layout mirrors for right-to-left languages.

![Three phones: the list of requests as cards above a tab bar, one request, and the reports.](https://raw.githubusercontent.com/ahmedtolan2019/rigorail/main/packages/landing/public/img/readme-phones-light.webp)

It is the frontend only. Your backend stays a separate service and agrees with it on
`contracts/openapi.yaml`.

## Options

Put them after `--`, as in `npm create rigorail@latest my-app -- --install`.

| Option                | What it does                                     |
| --------------------- | ------------------------------------------------ |
| `--install`           | Runs `npm install` after creating the project    |
| `--ref <branch\|tag>` | Uses another version of the template, not `main` |
| `--no-git`            | Does not start a git repository                  |
| `-h`, `--help`        | Shows the options                                |

An agent or a script cannot answer questions, so give it the folder name and `--yes`:

```sh
npm create --yes rigorail@latest my-app -- --install
```

## What the command does

It downloads the template from GitHub, about 1.2 MB, and unpacks it. It gives the project
your folder's name, removes the files that only the template's own repository needs, and
makes a first commit. The package has no dependencies and makes no other request.

Free under the MIT license. Questions and bugs go to
[GitHub issues](https://github.com/ahmedtolan2019/rigorail/issues).
