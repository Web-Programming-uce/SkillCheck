"""Reject reductions to line thresholds already present on the PR base."""
import json
import re
import subprocess
import sys
import xml.etree.ElementTree as ET
from decimal import Decimal
from pathlib import Path


def threshold(path, content):
    if path.endswith(".xml"):
        return ET.fromstring(content).findtext("{*}properties/{*}coverage.lines.minimum")
    script = json.loads(content)["scripts"].get("test:coverage", "")
    match = re.search(r"--coverage[.]thresholds[.]lines=([0-9.]+)", script)
    return match[1] if match else None


def base_content(base, path, root):
    exists = subprocess.run(
        ["git", "cat-file", "-e", f"{base}:{path}"],
        cwd=root,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    if exists.returncode != 0:
        return None
    return subprocess.check_output(["git", "show", f"{base}:{path}"], cwd=root)


def check(base, paths=None, root=Path(".")):
    if paths is None:
        paths = ["apps/api/core/pom.xml", "apps/api/gateway/pom.xml",
                 "apps/web/package.json", "packages/ui/package.json", "packages/shared/package.json"]
    root = Path(root)
    verified = subprocess.run(
        ["git", "rev-parse", "--verify", f"{base}^{{commit}}"],
        cwd=root,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    if verified.returncode != 0:
        raise SystemExit(f"Base commit not found: {base}")

    for path in paths:
        old = base_content(base, path, root)
        floor = threshold(path, old) if old is not None else None
        current_path = root / path
        current = threshold(path, current_path.read_bytes()) if current_path.exists() else None
        if current is None or (floor is not None and Decimal(current) < Decimal(floor)):
            raise SystemExit(f"{path}: line threshold missing or reduced ({floor} -> {current})")
        print(f"{path}: {floor} -> {current}")


if __name__ == "__main__":
    check(sys.argv[1])
