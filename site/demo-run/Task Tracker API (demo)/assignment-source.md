# DEMO · Task Tracker REST API

| | |
|---|---|
| Course | Backend development |
| Given | 2026-01-01 (demo data, not a real assignment) |
| AI policy | `preferred` |

## Task
Build a small REST API that tracks tasks.

- Java 21 + Spring Boot, Spring Data JPA, H2 database
- CRUD on `/api/tasks`; a task has `title`, `done`, `dueDate`
- Bean Validation: bad input returns `400`
- Proper status codes: `201` on create, `204` on delete, `404` for a missing id
- Tests with JUnit 5 + MockMvc
- A `README.md` with run steps

## Marking
Requirements 40 · It works 30 · Code and security 20 · Hand-in 10
