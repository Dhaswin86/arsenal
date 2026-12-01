# Evaluation: DEMO · Task Tracker REST API

Score: 91 / 100
Verdict: PASS
Round: 1
Score split: requirements 38/40 · works 29/30 · code and security 16/20 · hand-in 8/10

## Requirements
- [x] Create returns 201 + Location: PASS. Reproduced with curl and test
- [x] List and read one: PASS. 200 with JSON array and object
- [x] Update a task: PASS. PUT returns 200, `done` flips
- [x] Delete returns 204: PASS. Then 404 on repeat
- [x] Missing id returns 404: PASS. `ProblemDetail` JSON body
- [x] Blank title returns 400: PASS. `@NotBlank` + `@Valid`
- [x] Spring Data JPA into H2: PASS. `TaskRepository extends JpaRepository`
- [x] JUnit 5 + MockMvc tests: PASS. 6/6 green on clean copy
- [x] README run steps: PASS. Followed exactly, app started
- [x] User's choice, Java version: Java 21: PASS. `pom.xml`
- [x] User's choice, database: H2 in memory: PASS. `application.properties`

## Must fix
1. TaskController.java: take a `TaskRequest` record, not the `Task` entity, so clients cannot set `id`.
2. TaskControllerTest.java: assert the 400 body names the `title` field.

## Nice to fix
- Add `@FutureOrPresent` to `dueDate`
- Add a `GET /api/tasks?done=true` filter

## Left for the user
- Hand in the `task-tracker-api/` folder
