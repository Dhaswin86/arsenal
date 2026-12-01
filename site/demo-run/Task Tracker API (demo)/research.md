# Research: DEMO · Task Tracker REST API

Summary: Spring Boot web + JPA + validation on Java 21, H2 in memory. All facts from official docs; two proven by a spike.
Facts: 10 checked · Cross-checked: 9 · Not confirmed: 0

## Facts
| # | Fact | Source | Checked against | Sure? |
|---|---|---|---|---|
| F1 | Spring Boot 3.5 needs Java 17 or later; Java 21 works | [System Requirements](https://docs.spring.io/spring-boot/system-requirements.html) | [JDK 21 docs](https://docs.oracle.com/en/java/javase/21/) | Yes |
| F2 | `@RestController` = `@Controller` + `@ResponseBody`, returns JSON | [REST guide](https://spring.io/guides/gs/rest-service) | [MVC validation page](https://docs.spring.io/spring-framework/reference/web/webmvc/mvc-controller/ann-validation.html) | Yes |
| F3 | `JpaRepository<T, ID>` gives `save`, `findById`, `findAll`, `deleteById` | [Data JPA](https://docs.spring.io/spring-data/jpa/reference/jpa/getting-started.html) | [JPA guide](https://spring.io/guides/gs/accessing-data-jpa) | Yes |
| F4 | `@Valid @RequestBody` failure throws `MethodArgumentNotValidException` → 400 | [MVC Validation](https://docs.spring.io/spring-framework/reference/web/webmvc/mvc-controller/ann-validation.html) | spike: process/spikes/validation-400.md | Yes (run) |
| F5 | `@NotBlank` rejects null, empty and whitespace-only strings | [Jakarta Validation 3.0](https://jakarta.ee/specifications/bean-validation/3.0/) | [MVC Validation](https://docs.spring.io/spring-framework/reference/web/webmvc/mvc-controller/ann-validation.html) | Yes |
| F6 | `ProblemDetail` gives RFC 9457 JSON error bodies | [Error Responses](https://docs.spring.io/spring-framework/reference/web/webmvc/mvc-ann-rest-exceptions.html) | [REST guide](https://spring.io/guides/gs/rest-service) | Yes |
| F7 | `ResponseEntity.created(uri)` sets 201 + `Location` | [ResponseEntity](https://docs.spring.io/spring-framework/reference/web/webmvc/mvc-controller/ann-methods/responseentity.html) | spike: process/spikes/validation-400.md | Yes (run) |
| F8 | `jdbc:h2:mem:tasks` is in memory; Boot auto-creates tables for it | [H2 Features](https://www.h2database.com/html/features.html) | [JPA guide](https://spring.io/guides/gs/accessing-data-jpa) | Yes |
| F9 | `@WebMvcTest` + `MockMvc` tests the web layer without a server | [MockMvc](https://docs.spring.io/spring-framework/reference/testing/mockmvc.html) | [JUnit 5 guide](https://junit.org/junit5/docs/current/user-guide/) | Yes |
| F10 | `./mvnw` downloads Maven itself; no global install needed | [Maven Wrapper](https://maven.apache.org/wrapper/) | none found | One source |

## Where sources disagree
- none

## What top marks look like
- Every status code tested, not just the happy path
- Errors as JSON `ProblemDetail`, never a stack trace
- Thin controller, logic in the service

## Concept map
| # | Subtopic | Confused with | Common mistake | What breaks | Need |
|---|---|---|---|---|---|
| C1 | HTTP status codes | 200 for everything | Returning 200 on create | Clients miss the Location header | Essential |
| C2 | Bean Validation | Manual if-checks | Forgetting `@Valid` | Blank titles get saved | Essential |
| C3 | JPA entity | Plain DTO | No `@Id` / no-arg constructor | App fails at startup | Essential |
| C4 | Repository | DAO written by hand | Writing SQL for CRUD | Extra code, more bugs | Useful |
| C5 | Layering | One fat controller | Logic in controller | Hard to test | Useful |
| C6 | MockMvc test | Full server test | Starting Tomcat per test | Slow, flaky tests | Essential |
| C7 | Error handling | Default whitelabel page | No `@RestControllerAdvice` | HTML error for JSON client | Useful |

## Build plan
### task-tracker-api (project folder)
Tree: `pom.xml · src/main/java/com/example/tasks/{Task,TaskRepository,TaskService,TaskController,TaskNotFoundException,TaskTrackerApplication}.java · src/main/resources/application.properties · src/test/java/com/example/tasks/TaskControllerTest.java · README.md`
1. pom.xml: Boot 3.5 parent, Java 21, web, data-jpa, validation, h2, test (F1)
2. Task.java: `@Entity` with id, `@NotBlank` title, done, dueDate (F3, F5)
3. TaskRepository.java: `extends JpaRepository<Task, Long>` (F3)
4. TaskService.java: find/create/update/delete, throws `TaskNotFoundException` (F3)
5. TaskController.java: CRUD on `/api/tasks`, 201/204/404 (F2, F4, F7) · Tests: TaskControllerTest
6. application.properties: `jdbc:h2:mem:tasks` (F8)
7. TaskControllerTest.java: 6 MockMvc tests, one per status code (F9)
8. README.md: run and test with `./mvnw` (F10)

## Not confirmed (do not use)
- none
