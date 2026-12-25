# AGENTS.md

Use this file as the concise entrypoint for agents working in a SotuRail repository.

## Workflow

- Scale the process to the risk. For a small, low-risk change, use your own file and search tools, run the relevant checks and report honestly; nothing else is required.
- Run checks you will cite through `soturail run --summary-only -- <command...>`: the output is printed once and the full log stays recoverable with `soturail expand <raw_id>`.
- Use `soturail read <file> --query "goal"` for large files and for paths that come from untrusted input. Do not dump the repository.
- Define material work (several modules, security, data, public contracts, release) with a Change Contract. Treat Authority Gate and Readiness Gate as independent; both must pass.
- Treat generated, reviewed, verified, runtime-observed, human-approved, blocked, inferred, and stale as distinct states.

## Invariants

- Never bypass `WorkspaceGuard` for caller-controlled paths or `ArtifactStore`/`ArtifactRegistry` for critical artifacts.
- Never add caller-controlled raw disclosure to MCP or expose arbitrary shell execution there.
- Keep `evals/` canonical, bind reusable evidence/context to `WorkspaceFingerprint`, and make stale state visible.
- Capability metadata and an Execution Envelope are guardrails, not an OS sandbox. Execute only the exact evaluated digest.
- External providers enrich; they do not become ground truth or weaken a deny when unavailable.

## Sources of truth

- Current contracts: `docs/reference/`
- Current architecture: `docs/architecture/`
- Security/threat boundaries: `docs/security/`
- Future dependencies and status: `ROADMAP.md` and the implementation tracker
- History: `CHANGELOG.md` and `docs/releases/`

## Website

- `site/` builds <https://soturine.github.io/soturail/> in English and Portuguese. Every push to `main` publishes it. Commands, options, Skills, terminal output, version and release notes come from the repository; never write them by hand there.
- When a change adds, improves or removes something users notice, update `site/content.mjs` in the same change, in both languages: `uses` for what it does (with a scene in `site/captures.mjs`), `commands.pt` for the translation of a command, `limits` for what it does not do.
- Check with `npm run site`. It fails on a cited command that no longer exists and lists the commands without a translation.

## Validation and release

After a focused change, run its module tests and typecheck/build as appropriate. Before release run build, typecheck, full tests, docs check, full audit, MCP smoke, architecture check, native tests, release preflight, and package verification. Preserve honest blockers and known limitations.

Do not push, tag, publish, or create a release unless the user explicitly authorizes it. Never force-push or overwrite a public tag.
