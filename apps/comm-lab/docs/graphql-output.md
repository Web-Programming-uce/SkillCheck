# GraphQL over HTTP

The catalog view can ask for just titles while the detail view selects duration and language. A single operation can request both without adding another REST representation.

Draft validation is part of the schema. A client can branch on __typename and present the field error beside its input. This lab uses synthetic in-memory data that resets on restart. Run with --spring.profiles.active=dev to enable /graphiql.

POST http://127.0.0.1:8090/graphql (application/json) → HTTP 200

```json
{"query": "{challenge(id:1){title durationSeconds} challenges(language:EN){id title}}"}
```

```json
{"data":{"challenge":{"title":"Presenta tu idea","durationSeconds":60},"challenges":[{"id":"2","title":"Pitch your idea"}]}}
```

POST http://127.0.0.1:8090/graphql (application/json) → HTTP 200

```json
{"query": "mutation {createChallengeDraft(input:{title:\"Demo\",language:ES,durationSeconds:70}){__typename ... on Challenge{id title} ... on ValidationError{field message}}}"}
```

```json
{"data":{"createChallengeDraft":{"__typename":"Challenge","id":"cd621c6c-6dda-45aa-8869-844b605a3dae","title":"Demo"}}}
```

POST http://127.0.0.1:8090/graphql (application/json) → HTTP 200

```json
{"query": "mutation {createChallengeDraft(input:{title:\"Demo\",language:ES,durationSeconds:91}){__typename ... on Challenge{id title} ... on ValidationError{field message}}}"}
```

```json
{"data":{"createChallengeDraft":{"__typename":"ValidationError","field":"durationSeconds","message":"Expected 60 to 90 seconds"}}}
```
