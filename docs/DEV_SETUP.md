# Dev setup: Mac laptop and Windows desktop

## The big picture

Treat every machine like a stateless node: GitHub is the source of truth, and a laptop or desktop is just a checkout. Nothing important lives only on one machine. You push a branch on one, pull it on the other, and CI does the deploys.

| What | Where it lives |
| --- | --- |
| Code, docs, migrations, workflows | GitHub |
| Database changes reaching Supabase | The `Database migrations` workflow, on merge |
| Secrets for CI | GitHub repo secrets and variables |
| Secrets for local dev | `web/.env.local` on each machine, from 1Password, never committed |

Two ways to work:

- **At the desktop, or remoting into it from the Mac:** the desktop is the main workstation.
- **Away with the laptop:** the Mac runs everything locally. Same commands.

## What each machine needs

| Tool | Why | Mac | Windows desktop |
| --- | --- | --- | --- |
| Git | Clone, branch, push | `brew install git` | WSL2: `sudo apt install git` |
| Node 22 | Build and run the web app (matches CI) | `brew install fnm`, then `fnm install 22` | WSL2: install fnm, then `fnm install 22` |
| GitHub CLI (optional) | PRs from the terminal | `brew install gh` | WSL2: see cli.github.com |
| Supabase CLI (optional) | Make new migrations and dry runs locally | `brew install supabase/tap/supabase` | WSL2: same Homebrew command, or `npx supabase@3.7.0` |

On Windows, I suggest working inside **WSL2 (Ubuntu)**. It's a real Linux shell, so the repo's bash scripts run the same as on the Mac and on GitHub's runners, and line endings stay LF. VS Code's WSL extension opens the WSL folder like a local one. Native Windows (PowerShell) works for the web app, but the `scripts/*.sh` helpers need Git Bash or WSL.

The repo pins Node in `.nvmrc`, so `fnm use` in the repo folder picks the right version on either machine.

## First run (either machine)

```bash
git clone https://github.com/Cdub-63/100hangers.git
cd 100hangers/web
fnm use
npm ci
cp .env.example .env.local   # paste the Supabase URL and anon key from 1Password or the dashboard
npm run dev
```

Open http://localhost:5173. To try it on your iPhone over home Wi-Fi, run `npm run dev -- --host` and open the "Network" address it prints.

## Daily loop

1. `git pull` on main, then make a branch: `git switch -c feat/short-name`.
2. Work, commit, `git push -u origin feat/short-name`, open a PR.
3. Switching machines mid-task? Push the branch, then `git fetch && git switch feat/short-name` on the other one.
4. Merge the PR on GitHub. CI and the database workflow take it from there.

## Database work

Deploys never run from your machine; the workflow applies migrations on merge. Locally you only create and preview them:

```bash
supabase migration new short_description   # makes supabase/migrations/<timestamp>_short_description.sql
```

Write the SQL, open a PR, and the PR's `plan` check shows the dry run.

## Cross-platform rules for this repo

- `.gitattributes` keeps every text file LF, so Windows and Mac produce the same diffs.
- `.editorconfig` keeps indentation and newlines the same in any editor.
- Anything added to `scripts/` must run in bash (Mac, WSL, CI). If a Windows-only step is ever needed, add a PowerShell version next to it.
