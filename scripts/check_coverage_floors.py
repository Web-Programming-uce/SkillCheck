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


def check(base):
    paths = ["apps/api/core/pom.xml", "apps/api/gateway/pom.xml",
             "apps/web/package.json", "packages/ui/package.json", "packages/shared/package.json"]
    for path in paths:
        old = subprocess.check_output(["git", "show", f"{base}:{path}"])
        floor = threshold(path, old)
        current = threshold(path, Path(path).read_bytes())
        if current is None or (floor is not None and Decimal(current) < Decimal(floor)):
            raise SystemExit(f"{path}: line threshold missing or reduced ({floor} -> {current})")
        print(f"{path}: {floor} -> {current}")


if __name__ == "__main__":
    check(sys.argv[1])
