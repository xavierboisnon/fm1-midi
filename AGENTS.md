# Repository Guidelines

## Project Structure & Module Organization

This repository develops FM-1 MIDI firmware from CTL-1. `app/` contains the C application: `app.h` defines the platform contract and settings, `project.c` handles persistence, `engine.c` implements musical timing, and `ui.c` handles controls and display. `app/app.c` includes these files in a unity build; preserve inclusion order. `app/dsp/` contains the GM synthesizer and third-party Sonivox sources.

`base/` is the pinned fm1-base submodule; `base/bsp/` is its hardware-support submodule. Prefer application changes through `base/include/plat.h`. Tests live in `tests/host/` and `tests/scenarios/`; web customizations in `app/web/emu/`; documentation in `docs/`; generated artifacts in `app/build/`. Read `docs/ARCHITECTURE.md` and `docs/ROADMAP.md` before architectural changes.

## Build, Test, and Development Commands

Run from the repository root:

```sh
git submodule update --init --recursive
python3 -m venv .venv
.venv/bin/python -m pip install Pillow
PYTHON=.venv/bin/python ./build.sh --host
PYTHON=.venv/bin/python ./build.sh --web
PYTHON=.venv/bin/python sh tests/run_tests.sh
PYTHON="$PWD/.venv/bin/python" sh base/tests/run_tests.sh
.venv/bin/python -m http.server 8000 --directory app/build/emu
```

Host builds use the native C compiler; web builds require Emscripten, and web tests require Node.js. The server exposes the emulator at `http://localhost:8000`. Set `EM_CACHE` to a writable directory when necessary. Hardware builds (`./build.sh`, optionally `--no-ble`) additionally require the AC79 SDK and JieLi toolchain; see `BUILDING.md`.

## Coding Style & Naming Conventions

Match surrounding code: four-space indentation, snake_case functions/variables, uppercase constants, and existing brace placement. Preserve SPDX notices and third-party attribution. No repository-wide formatter is configured. Keep interrupt work bounded; perform storage, protocol transfers, and drawing outside interrupt handlers.

## Testing Guidelines

Tests use shell orchestration, native C executables, Python scripts, Node/WASM checks, and scripted host scenarios. Name scenarios `tests/scenarios/<feature>.ctl`; native/web tests follow `*_test.c` or `*_test.mjs`. Add meaningful MIDI/state assertions for behavior changes. Report skipped checks separately; no numeric coverage threshold is configured. Host/web success does not establish hardware or iPad compatibility.

## Commit & Pull Request Guidelines

History uses descriptive subjects, sometimes prefixed with `base:` or `docs:`; Conventional Commits are not mandatory. Keep commits focused. PRs should explain resulting behavior, validation, skipped checks, and hardware limitations; link relevant issues and include screenshots for display changes.

## Publication policy — user instruction 2026-12-06

- These experimental firmware versions are for the user's own FM-1. No public release/distribution is currently authorized.
- Default to local versioning, annotated local tags, local builds and the existing explicit hardware flash gate. Versioning does not require public GitHub publication.
- Do not publish a release or re-enable the GitHub release workflow without a new explicit request that acknowledges public distribution. Explain the visibility before proceeding; do not infer informed consent from an ambiguous `--publish` alone in this project.
- GitHub releases v0.1.1/v0.1.2/v0.2.0 are drafts; the release workflow is disabled and its downloadable packages artifacts removed. Keep the Git history/tags and installed firmware. The repository/code remain public; draft releases do not make a public repository private.

## Hardware Safety

- Never overwrite or modify the bootloader.
- Never flash the physical device without explicit user approval.
- Never erase the entire flash memory.
- Test firmware changes in the emulator before deployment.
- Stay within the sandbox; request permission for necessary external operations.
- Preserve calibration and Bluetooth storage. Keep backup binaries, private Drive links, credentials, and generated artifacts out of commits.

## Target Hardware

Hardware reference for the user's FM-1: **[F]** M-Flasher device-info screenshot inspected in chat on 2026-12-05, following a fresh user-run check:

- Model: FM-1; running firmware: FM-1 600; firmware check: OK.
- Flash JEDEC ID: `0x856014`, capacity: 1 MiB (Puya P25Q80 per the pinned supported flash map).
- Bootloader: `m-bootloader 2.4-395e6cc`.
- LCD revision: unknown; preserve both drivers/detection. Never infer LCD revision from flash ID or logo.
- **[U]** Original backup accessible, reconfirmed in this chat on 2026-12-05; location/hash in `docs/BACKUP.md`.

Reuse this inspected hardware reference for the same user device when USB identity lacks flash metadata. It is not a unique device identifier: recheck if another device is connected, hardware changes, or a fresh result conflicts. Always query connected USB identity before flashing. This reference does not authorize a flash; approval remains specific to device/package/hash.

## Development Guidelines

- Preserve compatibility with both LCD revisions.
- Do not infer LCD revision from the flash chip ID or front-panel logo; the target's LCD revision remains unknown.
- Prefer incremental, testable changes.
- Reuse existing fm1-base components through their platform interfaces.
- Distinguish code-verified facts, observed test results, user-reported hardware information, and assumptions.

## Persistent Project Memory (Codex and Claude Code)

- Start with this file, `git status --short`, then `docs/PROJECT_STATE.md`. It is the compact handoff: current implementation, active work, known limits, last validation and resume commands. Check freshness; reported tests are not proof for later source changes.
- Read only task-relevant sections of `docs/ARCHITECTURE.md` (modules, entry points, paths), `docs/DECISIONS.md` (rationale/constraints) and `docs/ROADMAP.md` (remaining proposals). Consult source with targeted searches before edits; avoid repository-wide rediscovery or repeatedly loading all documentation.
- After significant work, update PROJECT_STATE with the resulting state, next concrete step, blockers and tests actually run/skipped. Update ARCHITECTURE for structural changes, DECISIONS for adopted choices and ROADMAP for remaining work. Replace stale statements instead of appending session transcripts.
- Preserve evidence labels: [C] verified code, [T] observed test, [F] inspected user file, [U] user report, [H] unverified, [P] proposed. Discussions about more banks, one profile or remote bank selection are not implementation or approval.
- Keep each fact in its owning document and link to it. Include useful symbols/paths; do not copy source, logs, private exports or credentials into memory. Generated reports may be absent on another machine; record concise validation evidence in PROJECT_STATE.
- `CLAUDE.md` is only an entry-point pointer to this shared documentation; do not maintain a second competing memory. User requests take precedence; memory never authorizes hardware flash or external operations by itself.
