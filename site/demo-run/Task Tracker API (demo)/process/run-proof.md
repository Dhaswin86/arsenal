# Run proof

| Command | Result | Pass/fail |
|---|---|---|
| `java -version` | openjdk 21 | pass |
| `./mvnw -q test` | Tests run: 6, Failures: 0 | pass |
| `./mvnw spring-boot:run` (127.0.0.1:8080) | Started in 2.9 s | pass |
| `curl -i -X POST /api/tasks -d '{"title":"Write tests"}'` | 201, Location: /api/tasks/1 | pass |
| `curl -i /api/tasks/1` | 200, JSON | pass |
| `curl -i -X PUT /api/tasks/1 -d '{"title":"Write tests","done":true}'` | 200 | pass |
| `curl -i -X POST /api/tasks -d '{"title":""}'` | 400, ProblemDetail JSON | pass |
| `curl -i /api/tasks/999` | 404, ProblemDetail JSON | pass |
| `curl -i -X DELETE /api/tasks/1` | 204 | pass |
| Clean copy: README steps in a fresh folder | test + run pass | pass |
| Server stopped | no process left | pass |
