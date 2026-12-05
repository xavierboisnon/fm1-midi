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

## Hardware Safety

- Never overwrite or modify the bootloader.
- Never flash the physical device without explicit user approval.
- Never erase the entire flash memory.
- Test firmware changes in the emulator before deployment.
- Stay within the sandbox; request permission for necessary external operations.
- Preserve calibration and Bluetooth storage. Keep backup binaries, private Drive links, credentials, and generated artifacts out of commits.

## Target Hardware

The following describes the user's device, as reported by the user; it has not been independently verified in this repository:

- Device: M-VAVE FM-1
- Flash: Puya P25Q80 (`0x856014`)
- Flash capacity: 1 MiB
- Bootloader: `m-bootloader 2.4-395e6cc`
- LCD revision: unknown
- Front panel: newer M-VAVE logo

## Development Guidelines

- Preserve compatibility with both LCD revisions.
- Do not infer LCD revision from the flash chip ID or front-panel logo; the target's LCD revision remains unknown.
- Prefer incremental, testable changes.
- Reuse existing fm1-base components through their platform interfaces.
- Distinguish code-verified facts, observed test results, user-reported hardware information, and assumptions.
