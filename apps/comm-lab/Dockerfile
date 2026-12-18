FROM maven:3.9-eclipse-temurin-21 AS build
ARG MODULE
WORKDIR /src
COPY pom.xml .
COPY ${MODULE}/ ${MODULE}/
RUN mvn -B -f "$MODULE/pom.xml" package && mkdir /out && cp "$MODULE/target/app.jar" /out &&   if [ "$MODULE" = grpc ]; then cp -r grpc/target/dependency /out/; fi

FROM eclipse-temurin:21-jre
WORKDIR /app
COPY --from=build /out/ .
USER 10001
CMD ["sh","-c","if [ -d dependency ]; then exec java -cp 'app.jar:dependency/*' lab.grpc.ServerApp; else exec java -jar app.jar; fi"]
