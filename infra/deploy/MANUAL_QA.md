# Manual release on the private AWS QA host

GitHub runs CI and publishes reviewed QA images. An operator performs the AWS release over SSM during an authorized Learner Lab session. This procedure uses the existing `skillcheck-qa-private` project in the SkillCheck AWS bundle.

## Publication and preflight

1. Confirm the AWS account, region, remaining session time, current spend and authorized limit. Verify that the expected QA instance and Elastic IP are present, SSM is online and the security group has no inbound rules. An official acceptance session uses approved hostnames and trusted TLS. The existing private deployment has its own local issuer and CA.
2. Agree on the exact app origin, realm issuer and Web, Android and Windows client IDs. Match the `qa` repository and environment variables to the intended deployment. Web embeds its issuer and client ID at build time. Review the values before approving publication. Require immutable SHA tags on Docker Hub to protect against concurrent or external publishers. If a SHA tag has already been published with different settings, preserve it and promote a new reviewed commit.
3. Obtain the successful run and attempt for the reviewed full SHA. On the authenticated workstation, retrieve the GitHub artifact and verify its archive checksum and run provenance. The command prints the checksum of its extracted manifest.

   ```bash
   python3 infra/deploy/fetch_qa_manifest.py "$RUN_ID" "$RUN_ATTEMPT" "$APPROVED_SHA" deployment-manifest.json
   ```

4. Verify a usable recovery point for PostgreSQL and the audio volume with authorized storage. Confirm that the previous application can read the schema after candidate migrations. Treat an incompatible or unknown migration as a separate data recovery procedure.
5. Transfer the manifest and the reviewed versions of `update_private_qa.sh` and `manifest_env.py` to a root-only directory on the existing host by the approved SSM channel. Keep Linux LF line endings in the scripts. Preserve the existing bundle, runtime configuration, TLS and secrets.

## Apply and recover

```bash
sudo bash /path/to/update_private_qa.sh preflight
```

Preflight validates the host tools, configuration, TLS certificate and key, and the merged Compose model. It reports available space for the Docker root and release state. Confirm that the free space covers the candidate images and recovery data. Each local recovery reference must resolve to the exact ID of the corresponding running container image, including both Core replicas. If a reference points to a different ID, stop before applying the candidate. Recover the exact image from a verified copy if available. Otherwise schedule a separately approved maintenance window, establish and verify a healthy baseline whose active images match its retained references, then rerun preflight.

```bash
sudo bash /path/to/update_private_qa.sh apply /path/to/deployment-manifest.json \
  "$APPROVED_SHA" "$APPROVED_NAMESPACE" "$MANIFEST_SHA256" schema-compatible
```

The script checks the approved SHA, platform, namespace and exact OIDC configuration. It downloads only the three application images by digest, checks their revision labels and verifies the Web issuer and client labels. Compose validates quietly and replaces Core A/B, Gateway and Web in the existing project. Caddy, Keycloak, PostgreSQL, Redis, the internal load balancer and named volumes continue under their existing configuration. The script uses the private certificate for its smoke checks and records the current and previous references on disk. It neither changes AWS network rules nor builds images.

A failed check triggers a rollback using the previously running image IDs recorded alongside their references. A changed reference or a checkpoint without recorded IDs blocks recovery. After an interruption, the transaction file preserves the checkpoint and blocks another apply until recovery. Use the same script for an explicit rollback, after verifying schema compatibility and the recovery references:

```bash
sudo bash /path/to/update_private_qa.sh rollback schema-compatible
```

Preserve the transaction file and volumes if recovery fails. Use the verified data recovery point for schema recovery. Never run Compose with volume removal during an image release.

## Prepare HTTPS and OIDC when the domains are approved

- Obtain the approved Web hostname and Keycloak hostname, ingress policy, DNS ownership and certificate issuance method. Identify the existing QA volumes and agree on the ceremony for updating the issuer in the existing realm, the TLS paths and the trust chain. Keep the private stack in service until that change is authorized.
- Derive the exact HTTPS issuer from the approved Keycloak hostname and path. Update the Web redirect, browser origin and post-logout redirect in the existing realm. Verify the Android and Windows callback URIs and preserve all three client IDs, PKCE S256 and the API audience.
- Match backend issuer and JWKS, Web CSP, WSS and gateway CORS to the approved ingress. Verify certificate trust and matching SANs, DNS, discovery and JWKS before setting the repository and protected QA publication inputs. Keep internal ports closed and limit the origin to the approved ingress.
- Keep the registry and base Compose files under the bundle's project directory with its AWS overrides, Caddyfile and Nginx bind mounts. Use the four-file AWS stack for this host. The repository Keycloak QA overlay describes a separate build-based topology with 80 and 443 published on the host. The private override supplies loopback TLS and a private CA. The public AWS overlay expects the authorized certificate lineage and different listener rules. Treat the transition as a reviewed host configuration change, then publish and verify the exact candidate for its final issuer.

## Acceptance

Record the applied commit, image digests and smoke results. Validate authorized USER and ADMIN sign-in, OAuth code flow, client redirects, permissions, the catalog and filters, audio submission and scoring, WebSocket updates, history and session termination. Verify Stripe test mode and Sentry only with approved test configuration. Record AWS private validation and instructor QA acceptance independently. PROD requires its own approval and deployment settings.
