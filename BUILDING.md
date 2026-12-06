# Building Ctl

Guide pratique en français pour ce fork : [émulateur et refresh, build, installation FM-1 et essai Loopy](docs/GUIDE_TEST_FM1.md).

CTL-1 is an app on [fm1-base](https://github.com/charlesvestal/fm1-base) (`base/`, a git submodule, with
felucca-bsp inside it). Clone with `--recursive`, or after cloning:

```
git submodule update --init --recursive
```

`./build.sh` runs fm1-base's build (`base/tools/build.py`) on `app/`, whose settings are in `app/fm1.toml`. It
makes, in `app/build/`:

| File | What |
| --- | --- |
| `ctl.bin` | the firmware app |
| `loader/ota.bin` | the update loader (felucca-bsp's) |
| `ctl.fwsc` | the installable package (app + loader) |

## Prerequisites (macOS)

- Python 3 with Pillow: `pip3 install Pillow` (Homebrew's Python, with libraqm, for the fonts).
- Docker Desktop, or podman with a `docker` script that runs `exec podman "$@"` first on your PATH. The JieLi
  toolchain is Linux x86-64 only; the build runs it in a `linux/amd64` `debian:bookworm-slim` container
  (Rosetta on Apple silicon). Keep the source tree in a folder the container can share, e.g. under `/Users`.
- The JieLi Linux toolchain (clang 4.0.1 for pi32v2, from JieLi's package server): see fm1-base's README.
- The JieLi AC79 SDK (Apache-2.0). The package uses three of its files (`cpu/wl82/tools/uboot.boot`,
  `cfg_tool.bin`, `cfg/eq_cfg_hw.bin`), and the app links its Bluetooth libraries (`cpu/wl82/liba/btctrler.a`,
  `btstack.a`, `wl_rf_common.a`, two crypto libraries) and compiles three of its config sources. The build copies
  what it needs into `app/build/ble/sdk`; none of it is part of this tree or of git.

  ```
  git clone --depth 1 --branch AC79NN_SDK_V1.2.1_2023-12-13 \
      https://gitee.com/Jieli-Tech/fw-AC79_AIoT_SDK.git ~/fw-AC79_AIoT_SDK
  ```

- Emscripten (optional, for the browser emulator) and Node.js (optional, for its test).

On Linux x86-64 the toolchain runs natively and no container is needed.

## Build

```
./build.sh                         # app/build/ctl.fwsc: USB MIDI, TRS MIDI in and Bluetooth MIDI
./build.sh --no-ble                # app/build/ctl-usb.fwsc: without Bluetooth
./build.sh --release X.Y.Z         # app/build/ctl-X.Y.Z.fwsc, identity FM-1_6XXYYZZ (0.1 is FM-1_6000100)
./build.sh --host                  # the simulator: app/build/host/ctl_host (--no-ble: ctl-usb_host)
./build.sh --web                   # the browser emulator: app/build/emu/ (fm1-base's page and parts; CTL-1's bits: app/web/emu/)
./build.sh --board smk37 --model pro  # app/build/ctl-smk37.fwsc
```

For the SMK-37 Elite use `--model elite` (`ctl-smk37-elite.fwsc`), for the MKE-P37 use `--model mke`
(`ctl-smk37-mke.fwsc`). The model must match the device; these packages have different identities and flash layouts
from the FM-1. `--no-ble`, `--host` and `--web` also work with these options. The equivalent `FM1B_BOARD` and
`FM1B_MODEL` environment variables are still supported.
The SMK board layer has not yet been confirmed on hardware. The existing release workflow and web installer
publish the FM-1 packages only; do not use them to install an SMK build. See
[fm1-base](https://github.com/charlesvestal/fm1-base) for its SMK update and recovery instructions.

`JIELI_TOOLCHAIN` and `AC79_SDK` override the default locations (`~/.jieli/toolchain`, `~/fw-AC79_AIoT_SDK`),
`PYTHON` the Python that runs the build.

Both firmware builds have the same identity, so either installs over the other as an update. Without Bluetooth
(`--no-ble`), fm1-base compiles its `ble_none.c` in place of `ble.c`: none of JieLi's BT libraries and not the
shim are linked (the build fails if any of their symbols ends up in the image), and the UI hides Bluetooth (its
port, state and log).

The build also checks the image, RAM and pool sizes, that register access stays in felucca-bsp, and that no
double-precision code is linked. Two of these are notes with Bluetooth, not failures: JieLi's `.volatile_ram_code`
calls into the flash, and its radio setup may link soft-double routines.

On the FM-1, Bluetooth starts at every boot and advertises as "FM-1" (on a Mac: Audio MIDI Setup, Window, Show
MIDI Studio, the Bluetooth button, Connect). The Setup page shows its state and the stack's log, which survives a
reset. If the last Bluetooth run crashed, it stays off at the next boot ("BLUETOOTH OFF: IT CRASHED"); hold SAVE
on Setup for a second to start it by hand.

## Tests

```
sh tests/run_tests.sh             # CTL-1's
sh base/tests/run_tests.sh        # fm1-base's own (the encoder and TRS parsers, storage, the installer)
```

CTL-1's: the GM synth; the update path against `app/build/ctl.fwsc` (fm1-base's tests); the browser build in
Node (`tests/host/emu_test.mjs`; `emu_page_test.mjs`: fm1-base's page and its parts, in time at 48 kHz); and the whole app in the simulator (`tests/scenarios/*.ctl`: notes, banks,
scales, the arpeggiator, the sequencer and clock, MIDI thru, Bluetooth, persistence; `tests/scenarios/usb/`
without Bluetooth), with screenshots and the MIDI sent in `app/build/scenarios/`.
The SMK-37 scenario runs against its own Pro host build and checks the additional controls and persistence.

`app/build/host/ctl_host SCRIPT OUTDIR` runs one script. The commands are listed at the top of
`base/host/plat_host.c`, and CTL-1's own checks and commands at the top of `app/host.c`. The simulator's
Bluetooth is a stand-in: it is ready a second after the start, and `ble connect` connects a central.

## Install

From the command line (needs `pip3 install mido python-rtmidi`):

```
python3 base/tools/fm1_install.py app/build/ctl.fwsc
python3 base/tools/fm1_install.py --info          # identity of the connected FM-1
```

Installing firmware is at your own risk. Hold OCT− and OCT+ for 5 seconds for the update mode. If the FM-1 no
longer starts but reaches the chip's update mode (4C4A:8057 on USB), `base/bsp/tools/fm1_rescue.sh` puts stock
firmware back from a Mac; otherwise recovery needs [FM-1-transporter](https://github.com/kurogedelic/FM-1-transporter).

## Publishing a release

XKontrol uses MAJOR.MINOR.PATCH, starting at **0.1.0**. The source of truth is
`XKONTROL_VERSION` in `app/version.h`. During initial development, features and
breaking changes increase the minor number; compatible fixes increase patch.
The move to 1.0.0 is an explicit stability decision. See [the versioning policy](docs/VERSIONING.md).

`./build.sh --version` prints the current development identifier. Builds use the
matching version tag plus Git distance/hash, or a development/hash fallback
before that tag exists; uncommitted changes add `-dirty`. The same version is
used for the splash, companion and build metadata. Every successful build emits
an `<artifact>.version.json` sidecar with the commit, build ID and artifact SHA-256.

For an explicitly requested release:

1. Set `app/version.h` to the intended three-component version, run the relevant
   tests and commit the source and documentation. Do not reuse a published version.
2. Create an annotated tag, for example `git tag -a v0.1.0 -m 'XKontrol 0.1.0'`.
   `./build.sh --release 0.1.0` requires a clean checkout and that exact tag at HEAD.
   Bluetooth and USB-only packages are `ctl-0.1.0.fwsc` and `ctl-usb-0.1.0.fwsc`.
3. Push that tag only when publication is intended. `.github/workflows/release.yml`
   calls the shared [FM-1 builder](https://github.com/zvenson/fm1-build/tree/v1),
   compiles both packages and RFM1, runs the test suite, signs build provenance,
   verifies SHA-256/attestations, then publishes the draft. It includes the firmware
   version sidecars. A manual workflow run produces development artifacts instead.

The builder never creates tags, commits, pushes or installs a firmware. Its package
identity retains the existing FM-1_6XXYYZZ encoding and currently limits each
component to 0..99. Development firmware keeps the canonical `ctl.fwsc` name;
release files include the version. Tests unavailable in a CI environment remain
explicitly skipped by the test runner; local host/WASM success does not establish
hardware compatibility.

To verify a downloaded release with GitHub CLI:

```sh
tag=v0.1.0 repo=xavierboisnon/fm1-midi
gh release download "$tag" --repo "$repo" --dir build/verify --pattern '*.fwsc'
git fetch origin "refs/tags/$tag:refs/tags/$tag"
gh attestation verify "build/verify/ctl-${tag#v}.fwsc" --repo "$repo" \
  --signer-workflow zvenson/fm1-build/.github/workflows/build.yml \
  --source-ref "refs/tags/$tag" --source-digest "$(git rev-parse "$tag^{commit}")"
```

A checksum alone does not establish package provenance. Creating or publishing a
release does not authorize hardware installation; the device/package/hash approval
rules in AGENTS.md still apply.

## FM1 MIDI fork: local validated tool paths

The fork's React editor and emulator instructions are in [docs/EDITOR.md](docs/EDITOR.md).
The pinned SDK/toolchain downloaded with explicit approval are under `base/.toolchain/` (ignored).
The root wrapper defaults to home-directory paths, so set both paths explicitly:

```sh
AC79_SDK="$PWD/base/.toolchain/ac79-sdk" \
JIELI_TOOLCHAIN="$PWD/base/.toolchain/jieli/toolchain" \
FM1B_ISOLATE=1 PYTHON=.venv/bin/python ./build.sh --no-ble
# Same environment and ./build.sh for Bluetooth, whose SDK headers/libraries are also needed.
```

The first setup used `sh base/tools/setup_toolchain.sh --only jieli,ac79-sdk`.
For BLE, the same pinned SDK checkout additionally contains `include_lib/`, the common config/includes,
BLE demo includes and the five libraries listed in `BLE_LIBS` in `base/tools/build.py`.
Re-running the setup script can restore its three-file sparse selection; do not assume it installs BLE dependencies.
Container builds and dependency downloads need the repository's required external-operation approval.
Build/test success is not hardware validation or permission to flash. See [docs/VALIDATION.md](docs/VALIDATION.md).
