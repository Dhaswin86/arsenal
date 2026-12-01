# Report: DEMO · Task Tracker REST API

Made: a Spring Boot 3.5 REST API for tasks with JPA, H2, validation and 6 MockMvc tests.
Checks passed: 9 of 9 · Tests: 6/6 · Clean-copy run: pass.
Left for you: read the code, then hand in the project folder.

Folder: demo-run/Task Tracker API (demo)

| File name | Format | Inside the folder | What it is |
|---|---|---|---|
| task-tracker-api/ | Java project (.java) | deliverables/ | Hand in |
| README.md | Markdown (.md) | deliverables/task-tracker-api/ | Hand in |
| run-proof.md | Markdown (.md) | process/ | Commands run and results |

## Requirements checklist
- [x] Create returns 201 + Location
- [x] List and read one task (200)
- [x] Update a task (200)
- [x] Delete returns 204
- [x] Missing id returns 404
- [x] Blank title returns 400 with a JSON body
- [x] Spring Data JPA into H2
- [x] JUnit 5 + MockMvc tests pass
- [x] README gives run and test steps

## How to run it
```
cd deliverables/task-tracker-api
./mvnw spring-boot:run
./mvnw test
```

## Your choices
| Choice | Answer | Where it shows |
|---|---|---|
| Java version | Java 21 (user) | `pom.xml` `java.version` |
| Framework | Spring Boot 3.x (user) | `pom.xml` parent 3.5.8 |
| Database | H2 in memory (user) | `application.properties` |
| Build tool | Maven Wrapper (user) | README commands |

## Tools used
- JDK 21, Maven Wrapper, curl — allowed by the run's permissions

## What you must do
1. Read `TaskController.java` and `TaskService.java`
2. Run `./mvnw test` once yourself
3. Hand in the `task-tracker-api/` folder
