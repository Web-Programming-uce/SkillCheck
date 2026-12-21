import os
import re
from urllib.parse import urlsplit


OUTPUT_NAMES = (
    "deployment",
    "native_environment",
    "oidc_authority",
    "oidc_client_id",
    "android_oidc_client_id",
    "windows_oidc_client_id",
    "auth_mode",
    "ingress",
)


def resolve_target(branch, event, settings):
    if branch == "qa" and event != "pull_request":
        authority = settings.get("QA_OIDC_AUTHORITY", "")
        clients = tuple(
            settings.get(f"QA_{platform}OIDC_CLIENT_ID", "")
            for platform in ("", "ANDROID_", "WINDOWS_")
        )
        ingress = settings.get("QA_INGRESS_URL", "")
        for value in (authority, ingress):
            url = urlsplit(value)
            if (
                url.scheme != "https"
                or not url.hostname
                or url.username
                or url.password
                or url.query
                or url.fragment
                or any(character.isspace() for character in value)
            ):
                raise ValueError("QA requires an approved HTTPS issuer and ingress")
        if (
            urlsplit(ingress).path not in ("", "/")
            or len(set(clients)) != 3
            or not all(re.fullmatch(r"[\w.-]+", client, re.ASCII) for client in clients)
        ):
            raise ValueError(
                "QA requires an ingress origin and three distinct public client IDs"
            )
        return ("qa", "QA", authority, *clients, "oidc", ingress)

    return ("development", "DEV", "", "", "", "", "disabled", "")


def main():
    settings = {
        name: value
        for name, value in os.environ.items()
        if name.startswith("QA_")
    }
    values = resolve_target(
        os.environ["TARGET_BRANCH"], os.environ["TARGET_EVENT"], settings
    )
    with open(os.environ["GITHUB_OUTPUT"], "a", encoding="utf-8") as output:
        for name, value in zip(OUTPUT_NAMES, values):
            output.write(f"{name}={value}\n")


if __name__ == "__main__":
    main()
