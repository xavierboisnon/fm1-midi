---
name: build
description: Build FM1 MIDI firmware or emulator using existing scripts.
disable-model-invocation: true
---

# Build FM1 MIDI

Work at the Git root containing `build.sh`. Reuse session context and project instructions; consult only the relevant section of `docs/GUIDE_TEST_FM1.md` or `BUILDING.md` when needed. Use existing scripts; do not change firmware source, build configuration or dependencies to fix errors.

Choose the requested target. For an unspecified hardware build use FM-1 USB-only and state the choice; ask if board/variant is uncertain. Do not infer SMK compatibility.

```sh
# Firmware; add --release VERSION only when requested.
AC79_SDK="$PWD/base/.toolchain/ac79-sdk" JIELI_TOOLCHAIN="$PWD/base/.toolchain/jieli/toolchain" FM1B_ISOLATE=1 PYTHON=.venv/bin/python ./build.sh --board fm1 --no-ble
# For BLE use the same environment, omitting --no-ble.

# Emulator (build React first if needed or missing).
npm --prefix editor run build
EM_CACHE="$PWD/app/build/emscripten-cache" PYTHON=.venv/bin/python ./build.sh --board fm1 --web
```

Reuse dependencies already installed. Check only necessary prerequisites; downloads/container access require applicable sandbox approval. Missing prerequisites or compiler failure: report and stop, without automatic fixes.

Capture verbose output in a target-specific log under `app/build/`, retain the command exit status, and show only a short error/warning excerpt. Report success only after the builder finishes and expected artifacts are present; do not treat stale files after failure as new output. No repeated successful builds/tests without changed inputs or a concrete reason.

Artifacts: USB `app/build/ctl-usb.fwsc`, BLE `app/build/ctl.fwsc`, emulator `app/build/emu/`; release names include VERSION. `ctl.bin` is overwritten between hardware builds. Report target, build status, relevant warnings/errors, artifact/log paths. Do not flash, tag or publish.
