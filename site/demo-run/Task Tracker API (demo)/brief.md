# Brief — DEMO · Task Tracker REST API

**Hand in:** one Maven project folder: a Spring Boot REST API for tasks, its tests and a README.
**Languages / file types:** Java (`.java`), `pom.xml`, `application.properties`, `.md`.
**Still open:** Java version, framework version, database mode, build tool (asked below).

| | |
|---|---|
| Title / course | DEMO · Task Tracker REST API — Backend development |
| Dates | Given 2026-01-01, no due date (demo) |
| AI policy | `preferred` |

**Goal:** a working CRUD API on `/api/tasks` with validation, correct status codes and HTTP-level tests.

## 4. Deliverables
| # | Deliverable | Required file type | Must show |
|---|---|---|---|
| 1 | task-tracker-api | **project folder** (`.java` + `pom.xml`) | CRUD, validation, status codes, tests |
| 2 | README | `.md` | How to run and test |

## 5. Requirements checklist
- [ ] Create a task returns 201 and a Location header. `Check: curl -i -X POST localhost:8080/api/tasks -H 'Content-Type: application/json' -d '{"title":"Write tests"}'` → `201`
- [ ] List and read one task. `Check: curl -i localhost:8080/api/tasks/1` → `200` + JSON
- [ ] Update a task. `Check: curl -i -X PUT localhost:8080/api/tasks/1 -H 'Content-Type: application/json' -d '{"title":"Write tests","done":true}'` → `200`
- [ ] Delete returns 204. `Check: curl -i -X DELETE localhost:8080/api/tasks/1` → `204`
- [ ] Missing id returns 404. `Check: curl -i localhost:8080/api/tasks/999` → `404`
- [ ] Blank title returns 400 with a readable body. `Check: curl -i -X POST localhost:8080/api/tasks -H 'Content-Type: application/json' -d '{"title":""}'` → `400`
- [ ] Data goes through Spring Data JPA into H2. `Check: grep -r "JpaRepository" src/main` → one repository
- [ ] JUnit 5 + MockMvc tests pass. `Check: ./mvnw -q test` → 0 failures
- [ ] README gives run and test steps. `Check: follow README on a clean copy` → app starts on :8080

## 6. Implied expectations (implied, not written in the brief)
- Controller / service / repository layering (implied)
- JSON errors, never a stack trace (implied)
- No secrets or absolute paths in the project (implied)

## 7. Tech needed
- **Language:** Java 21 · **Framework:** Spring Boot 3.x (`web`, `data-jpa`, `validation`) · **DB:** H2 in memory
- **Tests:** `spring-boot-starter-test` (JUnit 5, MockMvc)

## 8. Questions this assignment needs

### java-version
- Kind: choice
- Question: Which Java version should the project target?
- Default: Java 21 LTS

### framework
- Kind: choice
- Question: Which framework should serve the API?
- Default: Spring Boot 3.x

### database
- Kind: choice
- Question: H2 in memory or H2 file mode?
- Default: H2 in memory

### build-tool
- Kind: choice
- Question: Which build tool?
- Default: Maven with the Maven Wrapper

BLOCKING: no
