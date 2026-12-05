---
name: flash
description: Verify and install an explicitly approved FM-1 firmware package.
disable-model-invocation: true
---

# Flash FM-1

Use `docs/GUIDE_TEST_FM1.md` sections 4–5 and `base/tools/fm1_install.py`; read only missing details. No source changes, automatic rebuild, bootloader installation or rescue workflow.

Before approval, make the operation concrete:
- Identify the connected hardware over USB with `.venv/bin/python base/tools/fm1_install.py --info` (read-only); respect device-access permissions. Verify FM-1 target and flash compatibility against the pinned board's supported flash map and package. Prefer live JEDEC/capacity data; if firmware omits it, reuse the inspected M-Flasher hardware reference in `AGENTS.md` for the same user device. Do not repeatedly request that measurement solely because USB omits it. Recheck on another device, hardware change, conflicting evidence or uncertainty about which device is connected. A user assertion alone is not a measured identity.
- LCD revision remains unknown. Never infer LCD revision from chip ID/logo. Preserve both LCD drivers/detection; unknown LCD alone is acceptable only for a package preserving both. Stop on any revision affecting compatibility that cannot be established.
- Verify exact `.fwsc` path, package model/identity, SHA-256, source/build provenance and successful relevant validation. Do not substitute `ctl.bin`, a bootloader package, or an upstream CTL release for this fork. Development identity `FM-1_600` alone cannot distinguish builds.
- Confirm original backup is accessible per `docs/BACKUP.md`; reuse an existing accessibility confirmation for the same device unless its location/access has changed; keep private data out of output. Ensure USB data cable, stable power, no competing MIDI client and an installer path that preserves bootloader/calibration/Bluetooth storage. Stop if hardware, binary or procedure remains uncertain.

Present device, exact package, hash and material validation limits; require explicit user confirmation for this exact flash. Invoking this skill alone is not confirmation. Reuse an existing explicit approval only if it covers this same device/package/hash. Sandbox approval is a separate requirement. Do all read-only preparation before asking.

After confirmation:
```sh
.venv/bin/python base/tools/fm1_install.py app/build/ctl-usb.fwsc
# Substitute only the approved package path; BLE package is ctl.fwsc.
```

Keep the installer's confirmation; do not pass `--yes` or `--force`. Never full-chip erase, overwrite the bootloader, or invoke rescue. Wait for write/reboot/identity verification, then check `--info`. Do not interrupt an active write. On failure retain the exact error and stop; no automatic recovery or alternate package. An interrupted update needs diagnosis and explicit approval to resume writing.

Report package/hash, install result and post-boot identity; physical display/MIDI/Loopy behavior remains unverified until observed.

## Usage report

Include local usage accounting in the final response. Run `/Users/xb/.local/bin/codex-usage last --skill flash`; if sandbox database access fails, use the normal approval mechanism. Report measured tokens (including cached input), estimated API-equivalent cost and observed 5-hour/weekly quota changes when available. Quota changes are account-wide observations, potentially including concurrent activity, not isolated skill consumption.

Verify the invocation covered by the result. The current turn may not be finalized until after the final response: label an earlier result as the last recorded execution, and state when current usage is pending or unavailable. Never attribute old figures to the current invocation or invent missing values. If a final-response restriction elsewhere in this skill lists fields, the usage report is an additional required field.
