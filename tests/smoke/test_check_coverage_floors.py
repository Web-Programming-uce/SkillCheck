import contextlib
import importlib.util
import io
import json
import os
import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest import mock

ROOT = Path(__file__).resolve().parents[2]
SPEC = importlib.util.spec_from_file_location(
    "check_coverage_floors", ROOT / "scripts" / "check_coverage_floors.py"
)
FLOORS = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(FLOORS)

PATHS = [
    "apps/api/core/pom.xml",
    "apps/api/gateway/pom.xml",
    "apps/web/package.json",
    "packages/ui/package.json",
    "packages/shared/package.json",
]
FILES = {
    PATHS[0]: b"<project><properties><coverage.lines.minimum>0.7225</coverage.lines.minimum></properties></project>",
    PATHS[1]: b"<project><properties><coverage.lines.minimum>0.8986</coverage.lines.minimum></properties></project>",
    PATHS[2]: json.dumps({"scripts": {"test:coverage": "vitest --coverage --coverage.thresholds.lines=68.92"}}).encode(),
    PATHS[3]: json.dumps({"scripts": {"test:coverage": "vitest --coverage --coverage.thresholds.lines=94.98"}}).encode(),
    PATHS[4]: json.dumps({"scripts": {"test:coverage": "vitest --coverage --coverage.thresholds.lines=98"}}).encode(),
}


@contextlib.contextmanager
def working(directory):
    previous = os.getcwd()
    os.chdir(directory)
    try:
        yield
    finally:
        os.chdir(previous)


def write_current(root):
    for relative, content in FILES.items():
        target = root / relative
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(content)


def completed(returncode):
    return subprocess.CompletedProcess([], returncode, b"", b"")


class CoverageFloorTest(unittest.TestCase):
    def test_path_missing_on_base_has_no_floor(self):
        with tempfile.TemporaryDirectory() as tmp, working(tmp):
            write_current(Path(tmp))
            missing = subprocess.CalledProcessError(128, ["git", "show"])
            with mock.patch.object(FLOORS.subprocess, "check_output", side_effect=missing), \
                    mock.patch.object(FLOORS.subprocess, "run", return_value=completed(0)):
                out = io.StringIO()
                with contextlib.redirect_stdout(out):
                    FLOORS.check("63f3659")
                self.assertIn("apps/api/core/pom.xml: None -> 0.7225", out.getvalue())
                self.assertIn("packages/shared/package.json: None -> 98", out.getvalue())

    def test_unresolvable_base_commit_still_fails(self):
        with tempfile.TemporaryDirectory() as tmp, working(tmp):
            write_current(Path(tmp))
            missing = subprocess.CalledProcessError(128, ["git", "show"])
            with mock.patch.object(FLOORS.subprocess, "check_output", side_effect=missing), \
                    mock.patch.object(FLOORS.subprocess, "run", return_value=completed(128)):
                with self.assertRaises(subprocess.CalledProcessError):
                    FLOORS.check("0000000")

    def test_unchanged_thresholds_pass(self):
        with tempfile.TemporaryDirectory() as tmp, working(tmp):
            write_current(Path(tmp))
            base = [FILES[path] for path in PATHS]
            with mock.patch.object(FLOORS.subprocess, "check_output", side_effect=base):
                out = io.StringIO()
                with contextlib.redirect_stdout(out):
                    FLOORS.check("base")
                self.assertIn("apps/web/package.json: 68.92 -> 68.92", out.getvalue())

    def test_reduced_threshold_is_rejected(self):
        old = b"<project><properties><coverage.lines.minimum>0.75</coverage.lines.minimum></properties></project>"
        with tempfile.TemporaryDirectory() as tmp, working(tmp):
            write_current(Path(tmp))
            with mock.patch.object(FLOORS.subprocess, "check_output", return_value=old):
                with self.assertRaises(SystemExit) as error:
                    FLOORS.check("base")
                self.assertIn("reduced", str(error.exception))

    def test_missing_current_threshold_is_rejected(self):
        with tempfile.TemporaryDirectory() as tmp, working(tmp):
            write_current(Path(tmp))
            Path(PATHS[0]).write_bytes(b"<project/>")
            missing = subprocess.CalledProcessError(128, ["git", "show"])
            with mock.patch.object(FLOORS.subprocess, "check_output", side_effect=missing), \
                    mock.patch.object(FLOORS.subprocess, "run", return_value=completed(0)):
                with self.assertRaises(SystemExit) as error:
                    FLOORS.check("63f3659")
                self.assertIn("missing", str(error.exception))


if __name__ == "__main__":
    unittest.main()
