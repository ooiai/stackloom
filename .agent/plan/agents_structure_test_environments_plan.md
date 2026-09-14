# AGENTS structure and test environments

Scope: reorganize StackLoom AGENTS.md to follow the current Lanningcloud AGENTS.md section structure, including test environments. Preserve StackLoom policy, current architecture, attribution and existing work. Do not modify the reference repository, application code or skills.

1. Compare headings and inspect StackLoom Makefile, app manifests/READMEs, Playwright configuration and non-secret environment fields. Verify each environment/command against local source; distinguish configured values from live availability.
2. Reorganize principles, behavior preservation, plans, evidence, skills/loading, validation/testing, environments, process management, Git, conventions, errors, references and migrations. Preserve prior requirements without copying Next.js, external credentials or nonexistent process commands.
3. Check local links, commands and Markdown diff. Stage only AGENTS.md and this plan, leaving concurrent application changes untouched. No application build, test execution, service startup or remote authentication is needed for this documentation task.

Findings: Web/H5 Playwright defaults are 127.0.0.1:8606/8607; backend config port is 6620. Both development env files currently use https://stackloom.digidoug.tech as their public API base. Web authenticated E2E reads STACKLOOM_E2E_ACCOUNT/PASSWORD; H5 authentication specs mock network routes. Root make server first force-kills existing listeners on SERVER_PORT, then runs foreground cargo run; explicit kill/restart targets are absent. Documented the actual side effect without executing it.

Verification: checked local links, preserved prior work-contract bullets and Git attribution, verified package commands, Playwright ports/overrides and Makefile process behavior against current files. Documentation-only diff checks passed. Live service/account access, application tests and builds were not run. Only AGENTS.md and this plan belong to this follow-up.
