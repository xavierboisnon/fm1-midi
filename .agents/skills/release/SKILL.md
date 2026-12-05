---
name: release
description: Prepare validated FM1 MIDI release artifacts and approval gates.
disable-model-invocation: true
---

# Release FM1 MIDI

Reuse session context; read the release section of `BUILDING.md` and `.github/workflows/release.yml` only as needed to confirm current behavior. Use existing scripts. No source edits, auto-commits, flash, or release publication implied by invocation.

Resolve the intended repository, exact commit and version before preparing. Follow `vX.Y`/`vX.Y.Z` conventions (numeric components 1–2 digits, optional alphanumeric prerelease suffix); confirm the current builder accepts the chosen version. Inspect worktree and existing tags/releases; never claim artifacts from a dirty tree match a clean commit. Ask if version/source/destination is ambiguous.

Prepare locally before seeking publication approval:
- Use the environment in the project build skill or `docs/GUIDE_TEST_FM1.md`: pinned SDK/toolchain, `FM1B_ISOLATE=1`, `.venv` Python. Build USB with `./build.sh --board fm1 --no-ble --release VERSION`, then BLE with `./build.sh --board fm1 --release VERSION`. Preserve each `ctl.bin` immediately as its variant's `*-app.bin`; subsequent builds overwrite it.
- Reuse workflow artifact names: `ctl-usb-VERSION.fwsc`, `ctl-VERSION.fwsc`, matching `*-app.bin`, `.rfm1` via `./build.sh --rfm1 --release VERSION` when part of the current release workflow, and `firmware.json`. Use the workflow's artifact directory/layout and SHA-256 manifest conventions; do not replace the pipeline with a new release system.
- Run required application/editor and relevant browser checks against the release source, reusing still-valid successful results. The application suite expects `app/build/ctl.fwsc`; follow the workflow's release-package alias step without confusing it with another build. Report skipped checks and physical hardware limits. Never suppress checks or fabricate provenance.
- Prepare concise English notes describing behavior, validation and limitations in a local file; use `--notes-file`/`--body-file` for eventual publication. Record exact commit, version, destination and artifact hashes.

Require explicit user confirmation before creating any release tag, pushing a tag, creating a remote draft, or publishing. Show the concrete release and requested action first; one explicit confirmation may cover named actions together. Approval for local preparation alone covers none of these mutations. Pushing a version tag triggers the current workflow to create and automatically publish a verified release: approval for that push must explicitly cover publication. Verify all workflow-required files/dependencies exist in the exact commit before requesting approval; report missing prerequisites, do not silently fix them.

After appropriate confirmation use the existing release workflow; never move/reuse a published tag, rebuild a published release, or force push. Stop and report CI/attestation/checksum failure. `tools/publish_pages.sh` force-pushes gh-pages and publishes a site: do not run it as part of this skill; site deployment needs a separate request. Do not use upstream project URLs as this fork's release destination.

Keep logs under ignored build output, show only relevant diagnostics, respect sandbox approvals. Report prepared paths, version/source, validation and approval/publish status briefly.

## Usage report

Include local usage accounting in the final response. Run `/Users/xb/.local/bin/codex-usage last --skill release`; if sandbox database access fails, use the normal approval mechanism. Report measured tokens (including cached input), estimated API-equivalent cost and observed 5-hour/weekly quota changes when available. Quota changes are account-wide observations, potentially including concurrent activity, not isolated skill consumption.

Verify the invocation covered by the result. The current turn may not be finalized until after the final response: label an earlier result as the last recorded execution, and state when current usage is pending or unavailable. Never attribute old figures to the current invocation or invent missing values. If a final-response restriction elsewhere in this skill lists fields, the usage report is an additional required field.
