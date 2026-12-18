import subprocess
import tempfile
import unittest
from pathlib import Path

from scripts.check_coverage_floors import check


class CoverageFloorsTest(unittest.TestCase):
    def setUp(self):
        self.tempdir = tempfile.TemporaryDirectory()
        self.root = Path(self.tempdir.name)
        subprocess.run(["git", "init", "-q"], cwd=self.root, check=True)
        subprocess.run(["git", "config", "user.email", "test@example.com"], cwd=self.root, check=True)
        subprocess.run(["git", "config", "user.name", "Test User"], cwd=self.root, check=True)

    def tearDown(self):
        self.tempdir.cleanup()

    def commit(self):
        subprocess.run(["git", "add", "."], cwd=self.root, check=True)
        subprocess.run(
            ["git", "commit", "-q", "--allow-empty", "-m", "test"],
            cwd=self.root,
            check=True,
        )
        return subprocess.check_output(
            ["git", "rev-parse", "HEAD"], cwd=self.root, text=True
        ).strip()

    def test_new_file_is_valid_when_it_has_a_threshold(self):
        base = self.commit()
        path = self.root / "apps/api/core/pom.xml"
        path.parent.mkdir(parents=True)
        path.write_text(
            '<project><properties><coverage.lines.minimum>0.7225'
            "</coverage.lines.minimum></properties></project>"
        )

        self.assertIsNone(check(base, ["apps/api/core/pom.xml"], self.root))

    def test_existing_file_still_rejects_threshold_reduction(self):
        path = self.root / "apps/api/core/pom.xml"
        path.parent.mkdir(parents=True)
        path.write_text(
            '<project><properties><coverage.lines.minimum>0.80'
            "</coverage.lines.minimum></properties></project>"
        )
        base = self.commit()
        path.write_text(
            '<project><properties><coverage.lines.minimum>0.70'
            "</coverage.lines.minimum></properties></project>"
        )

        with self.assertRaises(SystemExit):
            check(base, ["apps/api/core/pom.xml"], self.root)


if __name__ == "__main__":
    unittest.main()
