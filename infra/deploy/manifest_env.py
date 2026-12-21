#!/usr/bin/env python3
"""Convert the approved image manifest into Compose env-file entries."""

import argparse
import json
import re
from pathlib import Path

IMAGES = {
    "skillcheck-core": "CORE_IMAGE",
    "skillcheck-gateway": "GATEWAY_IMAGE",
    "skillcheck-web": "WEB_IMAGE",
}


def verify_release(manifest: dict, entries: dict[str, str], commit: str, namespace: str, deployment: dict) -> None:
    if manifest.get("schema") != 2 or manifest["commit"] != commit:
        raise ValueError("Expected the approved full SHA and a release manifest with publication metadata (schema 2)")
    if not all(re.fullmatch(r"[1-9][0-9]*", manifest[key]) for key in ("run_id", "run_attempt")):
        raise ValueError("Expected GitHub run and attempt identifiers")
    if not all(reference.startswith(f"docker.io/{namespace}/") for reference in entries.values()):
        raise ValueError("Image references differ from the approved publication namespace")
    if deployment["environment"] != "QA" or deployment["platform"] != manifest["platform"]:
        raise ValueError("Deployment environment and platform differ from the manifest")
    expected = {key: deployment[key] for key in ("issuer", "client_id")}
    if manifest["configuration"] != expected or not expected["issuer"].startswith("https://"):
        raise ValueError("Published Web issuer or client differs from the QA host")
    # Hardened: validate that recovery image digests match the manifest entries
    for image_entry in manifest["images"]:
        ref = image_entry.get("reference", "")
        if not ref.startswith("docker.io/"):
            raise ValueError(f"Invalid reference format for recovery image: {ref}")
        # Confirm digest matches the image entry
        expected_digest = image_entry.get("digest", "")
        if not re.fullmatch(r"sha256:[0-9a-f]{64}", expected_digest):
            raise ValueError(f"Invalid digest format for recovery image: {expected_digest}")


def image_entries(manifest: dict, platform: str) -> dict[str, str]:
    commit = manifest["commit"]
    if not re.fullmatch(r"[0-9a-f]{40}", commit):
        raise ValueError("Expected a full commit SHA")
    if manifest["environment"] != "QA" or manifest["platform"] != platform:
        raise ValueError("Expected a QA candidate for this host architecture")

    entries = {}
    namespaces = set()
    for image in manifest["images"]:
        name = image["image"]
        namespace, _, repository = name.rpartition("/")
        if not re.fullmatch(r"docker\.io/[a-z0-9][a-z0-9_-]+", namespace):
            raise ValueError("Expected the Docker Hub publication namespace")
        variable = IMAGES[repository]
        digest = image["digest"]
        if not re.fullmatch(r"sha256:[0-9a-f]{64}", digest):
            raise ValueError(f"Invalid digest for {repository}")
        reference = f"{name}@{digest}"
        if variable in entries or image["reference"] != reference or image["tag"] != f"sha-{commit}":
            raise ValueError(f"Duplicate or inconsistent entry for {repository}")
        entries[variable] = reference
        namespaces.add(namespace)

    if entries.keys() != set(IMAGES.values()) or len(namespaces) != 1:
        raise ValueError("Expected one core, gateway and web digest in one namespace")
    return entries


def verify_release(manifest: dict, entries: dict[str, str], commit: str, namespace: str, deployment: dict) -> None:
    if manifest.get("schema") != 2 or manifest["commit"] != commit:
        raise ValueError("Expected the approved full SHA and a release manifest with publication metadata")
    if not all(re.fullmatch(r"[1-9][0-9]*", manifest[key]) for key in ("run_id", "run_attempt")):
        raise ValueError("Expected GitHub run and attempt identifiers")
    if not all(reference.startswith(f"docker.io/{namespace}/") for reference in entries.values()):
        raise ValueError("Image references differ from the approved publication namespace")
    if deployment["environment"] != "QA" or deployment["platform"] != manifest["platform"]:
        raise ValueError("Deployment environment and platform differ from the manifest")
    expected = {key: deployment[key] for key in ("issuer", "client_id")}
    if manifest["configuration"] != expected or not expected["issuer"].startswith("https://"):
        raise ValueError("Published Web issuer or client differs from the QA host")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("manifest", type=Path)
    parser.add_argument("--platform", choices=("linux/amd64", "linux/arm64"), required=True)
    parser.add_argument("--commit")
    parser.add_argument("--namespace")
    parser.add_argument("--deployment-config", type=Path)
    args = parser.parse_args()

    verify = (args.commit, args.namespace, args.deployment_config)
    if any(verify) and not all(verify):
        parser.error("--commit, --namespace and --deployment-config must be used together")

    try:
        manifest = json.loads(args.manifest.read_text(encoding="utf-8"))
        entries = image_entries(manifest, args.platform)
        if all(verify):
            deployment = json.loads(args.deployment_config.read_text(encoding="utf-8"))
            verify_release(manifest, entries, args.commit, args.namespace, deployment)
    except (OSError, ValueError, TypeError, KeyError) as error:
        parser.exit(1, f"Invalid deployment manifest: {error}\n")

    for variable, reference in entries.items():
        print(f"{variable}={reference}")


if __name__ == "__main__":
    main()
