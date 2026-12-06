#!/usr/bin/env python3
# SPDX-License-Identifier: MPL-2.0
"""Application adapter: use one version across fm1-base build targets without changing the submodule."""
import argparse
import hashlib
import importlib.util
import json
from pathlib import Path
import sys

from version import ROOT, git, version_info, write_header, write_if_changed


def main():
    parser = argparse.ArgumentParser(add_help=False)
    parser.add_argument("--release")
    args, _ = parser.parse_known_args()
    try:
        info = version_info(release=args.release)
    except (OSError, ValueError) as error:
        raise SystemExit(f"version: {error}")
    write_header(ROOT, info)
    print(f"version  {info['display']}", flush=True)
    path = ROOT / "base/tools/build.py"
    spec = importlib.util.spec_from_file_location("fm1_base_build", path)
    builder = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = builder
    spec.loader.exec_module(builder)
    # --release sets the same stable value in main(); dev builds otherwise keep
    # VERSION=None. Supplying it here also covers RFM1 metadata and the build ID.
    builder.VERSION = info["version"]
    sys.argv = [str(path), str(ROOT / "app"), *sys.argv[1:]]
    result = builder.main()
    if result:
        return result
    info["build_id"] = f"{builder.build_id():08X}"
    info["board"] = builder.BOARD
    info["model"] = builder.MODEL if builder.BOARD == "smk37" else None
    info["identity"] = builder.PRODUCT
    info["dependencies"] = {"fm1-base": git(ROOT / "base", "rev-parse", "HEAD"),
                            "felucca-bsp": git(ROOT / "base/bsp", "rev-parse", "HEAD")}
    info["bluetooth"] = bool(builder.BLE)
    if "--host" in sys.argv:
        directory = builder.OUT / "host"
        artifact = directory / (builder.STEM + "_host")
    elif "--web" in sys.argv:
        directory = builder.OUT / "emu"
        artifact = directory / "app.wasm"
    elif "--rfm1" in sys.argv:
        directory = builder.OUT if info["release"] else builder.OUT / "rfm1"
        artifact = directory / f"{builder.STEM}-{info['version']}.rfm1"
    else:
        directory = builder.OUT
        artifact = directory / (f"{builder.STEM}-{info['version']}.fwsc" if info["release"] else builder.STEM + ".fwsc")
    info["artifact"] = artifact.name
    info["sha256"] = hashlib.sha256(artifact.read_bytes()).hexdigest()
    sidecar = directory / (artifact.name + ".version.json")
    write_if_changed(sidecar, json.dumps(info, indent=2) + "\n")
    print(f"version metadata  {sidecar}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
