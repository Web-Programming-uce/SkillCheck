"""Regression tests for the manually deployed QA release contract."""

import copy
import hashlib
import io
import json
import subprocess
import sys
import unittest
from pathlib import Path
from unittest.mock import patch
from zipfile import ZipFile

DEPLOY = Path(__file__).resolve().parents[2] / "infra" / "deploy"
sys.path.insert(0, str(DEPLOY))

import fetch_qa_manifest
import manifest_env


SHA = "a" * 40
NAMESPACE = "bydarwint"
PLATFORM = "linux/amd64"
ISSUER = "https://auth.skillcheck.test/realms/skillcheck"
CLIENT = "skillcheck-web-qa"


def valid_manifest():
    images = []
    for n, service in enumerate(("core", "gateway", "web"), 1):
        image = f"docker.io/{NAMESPACE}/skillcheck-{service}"
        digest = f"sha256:{n:064x}"
        images.append({"image": image, "tag": f"sha-{SHA}", "digest": digest, "reference": f"{image}@{digest}"})
    return {
        "schema": 2, "commit": SHA, "environment": "QA", "platform": PLATFORM,
        "run_id": "12", "run_attempt": "2", "images": images,
        "configuration": {"issuer": ISSUER, "client_id": CLIENT},
    }


class ManifestTests(unittest.TestCase):
    def setUp(self):
        self.manifest = valid_manifest()
        self.deployment = {"environment": "QA", "platform": PLATFORM, **self.manifest["configuration"]}

    def validate(self, manifest=None, commit=SHA, namespace=NAMESPACE, platform=PLATFORM):
        if manifest is None:
            manifest = self.manifest
        entries = manifest_env.image_entries(manifest, platform)
        manifest_env.verify_release(manifest, entries, commit, namespace, self.deployment)
        return entries

    def test_valid_release_produces_explicit_digest_references(self):
        self.assertEqual(
            dict(zip(manifest_env.IMAGES.values(), (entry["reference"] for entry in self.manifest["images"]))),
            self.validate(),
        )

    def test_schema_and_run_metadata_are_required(self):
        for field, value in (("schema", 1), ("run_id", "0"), ("run_attempt", "-1"), ("run_attempt", 2)):
            with self.subTest(field=field, value=value), self.assertRaises((ValueError, TypeError)):
                self.validate({**self.manifest, field: value})

    def test_expected_commit_namespace_platform_and_qa(self):
        for inputs in (
            {"commit": "b" * 40}, {"namespace": "other"}, {"platform": "linux/arm64"},
            {"manifest": {**self.manifest, "environment": "PROD"}},
        ):
            with self.subTest(inputs=inputs), self.assertRaises(ValueError):
                self.validate(**inputs)
        self.deployment["environment"] = "PROD"
        with self.assertRaises(ValueError):
            self.validate()

    def test_rejects_wrong_issuer_and_client(self):
        for key, value in (("issuer", ISSUER + "/"), ("client_id", "skillcheck-web-prod")):
            wrong = {**self.manifest["configuration"], key: value}
            with self.subTest(key=key), self.assertRaisesRegex(ValueError, "differs from the QA host"):
                self.validate({**self.manifest, "configuration": wrong})

    def test_rejects_invalid_oidc_even_if_manifest_and_host_agree(self):
        for key, value in (
            ("issuer", ISSUER.replace("https", "http")), ("issuer", ISSUER + "?extra=yes"),
            ("issuer", ISSUER.replace("/realms", "/../realms")),
            ("issuer", ISSUER.replace(".test", ".test:99999")), ("client_id", ""),
            ("client_id", "client with spaces"),
        ):
            self.deployment[key] = value
            wrong = {**self.manifest["configuration"], key: value}
            with self.subTest(key=key, value=value), self.assertRaises(ValueError):
                self.validate({**self.manifest, "configuration": wrong})
            self.deployment[key] = self.manifest["configuration"][key]

    def test_rejects_inconsistent_image_metadata(self):
        cases = (("digest", "sha256:abcd"), ("tag", "latest"), ("reference", "docker.io/bydarwint/skillcheck-core:latest"))
        for key, value in cases:
            changed = copy.deepcopy(self.manifest)
            changed["images"][0][key] = value
            with self.subTest(key=key), self.assertRaises(ValueError):
                self.validate(changed)
        for entries in (self.manifest["images"][:2], [self.manifest["images"][0]] * 3):
            with self.subTest(entries=len(entries)), self.assertRaises(ValueError):
                self.validate({**self.manifest, "images": entries})

    def test_cli_rejects_partial_verification_without_emitting_refs(self):
        result = subprocess.run(
            [sys.executable, str(DEPLOY / "manifest_env.py"), "unused.json", "--platform", PLATFORM, "--commit", SHA],
            text=True, capture_output=True, check=False,
        )
        self.assertNotEqual(result.returncode, 0)
        self.assertEqual(result.stdout, "")
        self.assertIn("must be used together", result.stderr)


class ArtifactTests(unittest.TestCase):
    def setUp(self):
        self.manifest = valid_manifest()
        self.run = {
            "id": 12, "head_sha": SHA, "head_branch": "qa", "run_attempt": 2, "status": "completed",
            "conclusion": "success", "path": ".github/workflows/publish-images.yml", "event": "push",
        }
        self.artifact = {
            "id": 34, "name": "qa-deployment-manifest", "expired": False,
            "workflow_run": {"id": 12, "head_sha": SHA, "head_branch": "qa"},
        }
        self.artifacts = [self.artifact]
        self.pack()

    def pack(self, name="deployment-manifest.json"):
        self.raw = json.dumps(self.manifest).encode()
        archive = io.BytesIO()
        with ZipFile(archive, "w") as zipped:
            zipped.writestr(name, self.raw)
        self.archive = archive.getvalue()
        self.artifact.update(size_in_bytes=len(self.archive), digest="sha256:" + hashlib.sha256(self.archive).hexdigest())

    def fetch(self):
        responses = {
            "actions/runs/12": json.dumps(self.run).encode(),
            "actions/runs/12/artifacts?name=qa-deployment-manifest": json.dumps({"artifacts": self.artifacts}).encode(),
            "actions/artifacts/34/zip": self.archive,
        }
        with patch.object(fetch_qa_manifest, "api", side_effect=responses.__getitem__):
            return fetch_qa_manifest.fetch(12, 2, SHA)

    def test_accepts_artifact_from_exact_successful_attempt(self):
        self.assertEqual(self.fetch(), self.raw)

    def test_rejects_unapproved_workflow_metadata(self):
        for key, value in (
            ("id", 13), ("head_sha", "b" * 40), ("head_branch", "develop"), ("run_attempt", 1),
            ("status", "waiting"), ("conclusion", "failure"), ("path", ".github/workflows/ci.yml"), ("event", "pull_request"),
        ):
            original = self.run[key]
            self.run[key] = value
            with self.subTest(key=key), self.assertRaisesRegex(ValueError, "successful publication"):
                self.fetch()
            self.run[key] = original

    def test_rejects_wrong_artifact_metadata(self):
        for key, value in (
            ("name", "unrelated"), ("expired", True), ("size_in_bytes", 32769),
            ("workflow_run", {**self.artifact["workflow_run"], "id": 13}),
            ("digest", "sha256:" + "0" * 64),
        ):
            original = self.artifact[key]
            self.artifact[key] = value
            with self.subTest(key=key), self.assertRaises(ValueError):
                self.fetch()
            self.artifact[key] = original
        self.artifacts.append(self.artifact)
        with self.assertRaisesRegex(ValueError, "one unexpired"):
            self.fetch()

    def test_rejects_unexpected_archive_members(self):
        self.pack("elsewhere/deployment-manifest.json")
        with self.assertRaisesRegex(ValueError, "Unexpected artifact contents"):
            self.fetch()

    def test_rejects_wrong_provenance_inside_manifest(self):
        for key, value in (("schema", 1), ("commit", "b" * 40), ("run_id", "13"), ("run_attempt", "1")):
            original = self.manifest[key]
            self.manifest[key] = value
            self.pack()
            with self.subTest(key=key), self.assertRaisesRegex(ValueError, "Manifest provenance"):
                self.fetch()
            self.manifest[key] = original


if __name__ == "__main__":
    unittest.main()
