# Local secret storage and agent access

Status: Active · Approved by James Cook on 2026-09-18.

## Working standard

Every current and future local project repository must have an ignored `.env.local` at its root. Agents must persist secrets, tokens, API keys, and other credentials they generate during authorized work in that project's `.env.local`, rather than leaving the only copy in a conversation, terminal history, or temporary output. The file stays local: push the instructions and ignore rules, never the values. Creating an empty file does not authorize generating or retrieving credentials.

Existing application-specific `.env.local` files (for example `app/.env.local`) remain valid runtime stores. Document their paths and purpose, preserve their contents, and avoid duplicate definitions. Use the root file for new operator/agent variables unless the application's existing loader requires its documented app-local file. Preserve existing `.env` and provider-native secret stores; do not migrate, rotate, overwrite, revoke, or download their values as part of adopting this standard.

## Approval before access

Before reading or using stored secret values, the agent must request and receive James's approval for the project, environment/account, exact variable names (or a narrowly bounded set), purpose, and intended operation. An existing explicit approval covering that same scope in the current task is sufficient; do not ask again for already-approved access. A file's existence, an available tool, or approval to create this standard is not permission to read its values or perform provider actions. Approval to use one variable does not authorize loading every variable in the file.

Metadata-only checks (existence, permissions, ignore status, tracked-path checks) may run without reading values. Record approval scope and outcomes using names and references only, never values. If a needed name is unknown, ask for a name inventory before reading the file. Provider changes, production actions, transmission, and credential generation retain their own task authorization.

## Storage and loading

- Verify `.env.local` is ignored and untracked before writing any value. Root `.gitignore` must contain `.env.local` (matches at every depth); check actual app-local paths too because nested rules can override it. If a secret file is already tracked, stop and report its path only; ignoring it does not remove history. Removal/history repair and credential rotation require scoped approval.
- Create missing files without truncating existing files. Use owner-only permissions (`0600`) for regular secret files, validate symlink destinations before use, and preserve existing worktree/runtime links. Do not read an entire file merely to check setup.
- Write authorized generated values directly to the approved file without printing them. Use a cryptographically secure generator and a vetted dotenv writer/parser with correct quoting; preserve unrelated variables and avoid duplicate keys. Do not put secret literals in shell commands, command arguments, logs, screenshots, reports, commits, test fixtures, or chat.
- Use a dotenv parser or the project's documented loader, never blindly shell-source an env file. Pass only approved variables to the process that needs them. A loader that exports the entire file requires approval for that full set; prefer a narrow loader. Disable shell tracing and avoid dumping process environments or command output containing credentials.
- Never use client-exposed prefixes such as `NEXT_PUBLIC_`, `EXPO_PUBLIC_`, or `VITE_` for secrets. Local storage does not make a value safe to bundle into browser/mobile code.
- Git ignore is not encryption or access control. Keep files out of web-served paths, deployment/package uploads, generated archives, shared backups, and published artifacts. Confirm packaging exclusions before release. Provider-managed secrets remain the runtime source for hosted deployments.
- Document required variable names and purpose in a value-free example or setup document. Do not invent real values or copy live values into `.env.example`.

## Worktrees and new projects

Each checkout/worktree must have an ignored root `.env.local`; an empty owner-only file is sufficient until approved values are needed. A documented link to the canonical store is allowed, but linking, copying, or loading credential-bearing files requires the same approved access scope. Existing links remain intact. Automatically making a file available is not approval to read or use it.

During every new project, clone, or worktree setup: read this standard, add the ignore rule, create the file safely, verify it is untracked, document runtime paths, and link these instructions from `AGENTS.md`. New Git repositories start on `production`; do not rename existing branches as part of this setup. Review packaging rules before any release. A documentation push never includes the secret file itself.

## Verification

Use metadata-only checks from the repository root:

```sh
git check-ignore -q .env.local
git ls-files --error-unmatch .env.local  # expected to fail: file must be untracked
```

Repeat for each documented app-local path. Verify permissions without displaying file contents. A completion report names the paths, ignore/permission results, documentation commit, destination branch, and any blocked repository; it contains no secret values.

## Repository setup

Root `.env.local` is the local operator/agent credential store. Existing runtime loaders and provider-native configuration are preserved; this documentation does not change application loading behavior. Before use, verify the exact loader path and obtain approval for the variables it would expose.
