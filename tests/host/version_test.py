#!/usr/bin/env python3
# SPDX-License-Identifier: MPL-2.0
"""Version/release safety with isolated Git fixtures, never the real repository."""
from concurrent.futures import ThreadPoolExecutor
import importlib.util
import os
from pathlib import Path
import subprocess
import tempfile
import unittest

SPEC = importlib.util.spec_from_file_location("xkontrol_version", Path(__file__).resolve().parents[2] / "tools/version.py")
VERSION = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(VERSION)


class VersionTests(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory()
        self.addCleanup(self.temporary.cleanup)
        self.root = Path(self.temporary.name)
        self.git("init", "-q")
        self.git("config", "user.name", "Version Test")
        self.git("config", "user.email", "version@example.invalid")
        self.git("config", "commit.gpgsign", "false")
        (self.root / "app").mkdir()
        self.header = self.root / "app/version.h"
        self.header.write_text('#define XKONTROL_VERSION "0.1.0"\n')
        (self.root / ".gitignore").write_text('/app/build_version.h\n/app/build/\n')
        self.commit("initial")

    def git(self, *args):
        env = {**os.environ, "GIT_CONFIG_GLOBAL": os.devnull, "GIT_CONFIG_NOSYSTEM": "1"}
        return subprocess.check_output(["git", "-C", str(self.root), *args], env=env, text=True, stderr=subprocess.PIPE).strip()

    def commit(self, message):
        self.git("add", ".")
        self.git("commit", "-qm", message)

    def test_before_first_tag_and_unrelated_ctl_tags(self):
        self.git("tag", "v1.1.1")
        info = VERSION.version_info(self.root)
        self.assertEqual(info["version"], "0.1.0-dev-g" + self.git("rev-parse", "--short=7", "HEAD"))
        self.assertFalse(info["dirty"])
        self.assertFalse(info["release"])

    def test_tag_distance_dirty_and_ignored_generated_files(self):
        self.git("tag", "-a", "v0.1.0", "-m", "version test")
        self.assertTrue(VERSION.version_info(self.root)["version"].startswith("0.1.0-0-g"))
        (self.root / "app/code.c").write_text("/* feature */\n")
        self.commit("feature")
        info = VERSION.version_info(self.root)
        self.assertTrue(info["version"].startswith("0.1.0-1-g"))
        VERSION.write_header(self.root, info)
        self.assertFalse(VERSION.version_info(self.root)["dirty"])
        generated = self.root / "app/build_version.h"
        before = generated.stat().st_mtime_ns
        VERSION.write_header(self.root, info)
        self.assertEqual(generated.stat().st_mtime_ns, before)
        self.header.write_text(self.header.read_text() + "/* not committed */\n")
        self.assertTrue(VERSION.version_info(self.root)["version"].endswith("-dirty"))

    def test_parallel_builds_generate_a_complete_header(self):
        info = VERSION.version_info(self.root)
        with ThreadPoolExecutor(8) as pool:
            list(pool.map(lambda _: VERSION.write_header(self.root, info), range(32)))
        text = (self.root / "app/build_version.h").read_text()
        self.assertIn(f'#define APP_VERSION "{info["version"]}"', text)
        self.assertEqual(list((self.root / "app").glob("*.tmp")), [])

    def test_release_requires_matching_clean_tag(self):
        with self.assertRaisesRegex(ValueError, "must point to HEAD"):
            VERSION.version_info(self.root, "0.1.0")
        with self.assertRaisesRegex(ValueError, "must match"):
            VERSION.version_info(self.root, "0.2.0")
        self.git("tag", "-a", "v0.1.0", "-m", "version test")
        info = VERSION.version_info(self.root, "0.1.0")
        self.assertEqual(info["version"], "0.1.0")
        self.assertTrue(info["release"])
        (self.root / "untracked.txt").write_text("untracked\n")
        with self.assertRaisesRegex(ValueError, "outstanding changes"):
            VERSION.version_info(self.root, "0.1.0")
        self.assertTrue(VERSION.version_info(self.root)["dirty"])

    def test_old_tag_cannot_release_new_head(self):
        self.git("tag", "v0.1.0")
        (self.root / "app/code.c").write_text("/* feature */\n")
        self.commit("feature")
        with self.assertRaisesRegex(ValueError, "must point to HEAD"):
            VERSION.version_info(self.root, "0.1.0")

    def test_next_minor_ignores_previous_version_tags(self):
        self.git("tag", "v0.1.0")
        self.header.write_text('#define XKONTROL_VERSION "0.2.0"\n')
        self.commit("next minor")
        self.assertTrue(VERSION.version_info(self.root)["version"].startswith("0.2.0-dev-g"))

    def test_invalid_versions_and_firmware_limits(self):
        for value in ("1.0", "01.0.0", "1.00.0", "-1.0.0", "1.2.3-beta", "1.100.0"):
            with self.subTest(value=value):
                self.header.write_text(f'#define XKONTROL_VERSION "{value}"\n')
                with self.assertRaises(ValueError):
                    VERSION.version_info(self.root)
        self.header.write_text('#define XKONTROL_VERSION "99.99.99"\n')
        self.assertLessEqual(len(VERSION.version_info(self.root)["version"]), 31)


if __name__ == "__main__":
    unittest.main()
