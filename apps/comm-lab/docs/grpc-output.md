# Evaluate over TCP
From apps/comm-lab/grpc run `mvn verify`. In two terminals on Windows use:

```powershell
java -cp "target/app.jar;target/dependency/*" lab.grpc.ServerApp
java -cp "target/app.jar;target/dependency/*" lab.grpc.Client
```

Use a colon as classpath separator on Unix. Local plaintext only, port 9090.
The client printed this request and response from separate JVMs:

```text
duration: 100.0
filler: 40.0
clarity: 75.0

total: 69
rank: "GOLD"

```

EvaluationTest checks five Core vectors, including the 74.497 and 74.5 rounding boundary, and a real TCP call. Out-of-range components return INVALID_ARGUMENT.
