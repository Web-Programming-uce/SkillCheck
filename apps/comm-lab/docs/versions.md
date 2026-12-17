# Lab versions verified on Windows x64
OpenJDK 21.0.12.1, Maven 3.9.16, Spring Boot 3.5.16, Tomcat 10.1.63,
gRPC Java 1.76.0, protoc 3.25.8 and protobuf-maven-plugin 0.6.1.
Use a short ASCII path on Windows (for example C:/dev/skillcheck).
The native protoc executable failed to resolve a parent folder with an accent.
Docker images and Linux container execution were verified on 2026-12-16.
Java 21.0.13.1, Docker Engine 29.10.1 and Docker Compose 5.8.1.
All three services started successfully and TCP connectivity was verified.
Hosted GitHub Actions verification remains pending.

SK-502 handoff for MON-08: add apps/comm-lab/pom.xml to the CycloneDX aggregate
and vulnerability checks in security.yml. The API reactor excludes these modules.
