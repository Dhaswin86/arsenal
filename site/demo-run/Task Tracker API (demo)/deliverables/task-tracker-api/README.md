# Task Tracker API (demo)

A small Spring Boot REST API for tasks (`title`, `done`, `dueDate`), stored in an in-memory H2 database.

## Needs
- JDK 21. Nothing else: `./mvnw` downloads Maven.

## Run
```
./mvnw spring-boot:run
```
The API is at http://localhost:8080/api/tasks

## Test
```
./mvnw test
```

## Try it
```
curl -i -X POST localhost:8080/api/tasks -H 'Content-Type: application/json' \
     -d '{"title":"Write tests","dueDate":"2026-01-15"}'
```

| Method | Path | Success | Errors |
|---|---|---|---|
| GET | /api/tasks | 200 | |
| GET | /api/tasks/{id} | 200 | 404 |
| POST | /api/tasks | 201 + Location | 400 |
| PUT | /api/tasks/{id} | 200 | 400, 404 |
| DELETE | /api/tasks/{id} | 204 | 404 |

Data is in memory, so it resets when the app stops.
