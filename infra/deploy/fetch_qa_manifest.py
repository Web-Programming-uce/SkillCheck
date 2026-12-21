#!/usr/bin/env python3
"""Retrieve and authenticate the approved manifest on the operator workstation."""

import argparse
import hashlib
import io
import json
import re
import subprocess
from pathlib import Path
from zipfile import BadZipFile, ZipFile

from manifest_env import image_entries

REPOSITORY = "Web-Programming-uce/Web-Programming-Doc-Work"
MANIFEST = "deployment-manifest.json"


def api(path: str) -> bytes:
    return subprocess.check_output(["gh", "api", f"repos/{REPOSITORY}/{path}"])


def fetch(run_id: int, attempt: int, commit: str) -> bytes:
    run = json.loads(api(f"actions/runs/{run_id}"))
    if (
        run["id"] != run_id
        or run["head_sha"] != commit
        or run["head_branch"] != "qa"
        or run["run_attempt"] != attempt
        or run["status"] != "completed"
        or run["conclusion"] != "success"
        or run["path"] != ".github/workflows/publish-images.yml"
        or run["event"] not in ("push", "workflow_dispatch")
    ):
        raise ValueError("Expected a successful publication from the approved QA workflow attempt")

    artifacts = json.loads(api(f"actions/runs/{run_id}/artifacts?name=qa-deployment-manifest"))["artifacts"]
    if len(artifacts) != 1 or artifacts[0]["expired"]:
        raise ValueError("Expected one unexpired QA deployment manifest")
    artifact = artifacts[0]
    source = artifact["workflow_run"]
    if (
        artifact["name"] != "qa-deployment-manifest"
        or source["id"] != run_id
        or source["head_sha"] != commit
        or source["head_branch"] != "qa"
    ):
        raise ValueError("Artifact metadata differs from the approved QA run")
    if artifact["size_in_bytes"] > 32_768:
        raise ValueError("Unexpected artifact size")
    archive = api(f"actions/artifacts/{artifact['id']}/zip")
    if f"sha256:{hashlib.sha256(archive).hexdigest()}" != artifact.get("digest"):
        raise ValueError("Artifact checksum differs from GitHub metadata")

    with ZipFile(io.BytesIO(archive)) as package:
        if package.namelist() != [MANIFEST] or package.getinfo(MANIFEST).file_size > 16_384:
            raise ValueError("Unexpected artifact contents")
        data = package.read(MANIFEST)
    manifest = json.loads(data)
    if (
        manifest.get("schema") != 2
        or manifest["commit"] != commit
        or manifest["run_id"] != str(run_id)
        or manifest["run_attempt"] != str(attempt)
    ):
        raise ValueError("Manifest provenance differs from the selected workflow attempt")
    image_entries(manifest, manifest["platform"])
    return data


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("run", type=int)
    parser.add_argument("attempt", type=int)
    parser.add_argument("commit")
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    if args.run < 1 or args.attempt < 1 or not re.fullmatch(r"[0-9a-f]{40}", args.commit):
        parser.error("Use positive run and attempt numbers and an approved full SHA")
    try:
        data = fetch(args.run, args.attempt, args.commit)
        with args.output.open("xb") as output:
            output.write(data)
    except (OSError, ValueError, KeyError, TypeError, BadZipFile, subprocess.CalledProcessError) as error:
        parser.exit(1, f"Cannot verify the QA artifact: {error}\n")
    print(hashlib.sha256(data).hexdigest())


if __name__ == "__main__":
    main()
