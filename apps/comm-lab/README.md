# SkillCheck communication lab
Run commands from the repository root with Java 21 and Maven 3.9.
Build all three with `mvn -f apps/comm-lab/pom.xml verify`.
Verify one with `mvn -f apps/comm-lab/graphql/pom.xml verify` (or grpc, soap).
Start with `docker compose -f apps/comm-lab/compose.yaml up --build`.
GraphQL uses localhost:8090/graphql, with GraphiQL only in the dev profile.
gRPC uses localhost:9090 and a separate Java client.
SOAP publishes localhost:8091/ws/rank.wsdl.
Stop with `docker compose -f apps/comm-lab/compose.yaml down`.
See docs/versions.md and the protocol examples under docs/ after integration.
