import unittest

from scripts.ci_target import resolve_target


class CiTargetTest(unittest.TestCase):
    def setUp(self):
        self.qa_settings = {
            "QA_OIDC_AUTHORITY": "https://identity.example.test/realms/skillcheck",
            "QA_OIDC_CLIENT_ID": "skillcheck-web-qa",
            "QA_ANDROID_OIDC_CLIENT_ID": "skillcheck-android-qa",
            "QA_WINDOWS_OIDC_CLIENT_ID": "skillcheck-windows-qa",
            "QA_INGRESS_URL": "https://api.example.test",
        }

    def test_main_push_uses_development_target_without_production_settings(self):
        self.assertEqual(
            resolve_target("main", "push", {}),
            ("development", "DEV", "", "", "", "", "disabled", ""),
        )

    def test_qa_pull_request_uses_development_target(self):
        self.assertEqual(
            resolve_target("qa", "pull_request", {}),
            ("development", "DEV", "", "", "", "", "disabled", ""),
        )

    def test_qa_push_uses_validated_qa_settings(self):
        self.assertEqual(
            resolve_target("qa", "push", self.qa_settings),
            (
                "qa",
                "QA",
                "https://identity.example.test/realms/skillcheck",
                "skillcheck-web-qa",
                "skillcheck-android-qa",
                "skillcheck-windows-qa",
                "oidc",
                "https://api.example.test",
            ),
        )

    def test_qa_push_rejects_missing_configuration(self):
        with self.assertRaisesRegex(ValueError, "approved HTTPS issuer and ingress"):
            resolve_target("qa", "push", {})


if __name__ == "__main__":
    unittest.main()
