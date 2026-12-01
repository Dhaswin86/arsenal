# Sources — DEMO · Task Tracker REST API

12 sources, all official (Spring, Oracle, H2, JUnit, Jakarta EE, Apache Maven). They cover REST controllers, JPA repositories, Bean Validation, error bodies, MockMvc and the Maven Wrapper.

## Sources

| For | Title (link) | Version it covers | Official? | Takeaway |
|---|---|---|---|---|
| 1. REST basics | [Building a RESTful Web Service](https://spring.io/guides/gs/rest-service) | Boot 3.x | yes | `@RestController` + `@GetMapping` returns JSON |
| 2. JPA basics | [Accessing Data with JPA](https://spring.io/guides/gs/accessing-data-jpa) | Boot 3.x | yes | `@Entity` + `CrudRepository`, H2 auto-configured |
| 2. Repositories | [Spring Data JPA — Getting Started](https://docs.spring.io/spring-data/jpa/reference/jpa/getting-started.html) | Data JPA 3.5 | yes | `JpaRepository<Task, Long>` gives CRUD for free |
| 3. Java baseline | [Spring Boot System Requirements](https://docs.spring.io/spring-boot/system-requirements.html) | Boot 3.5 | yes | Java 17+ required, so Java 21 is fine |
| 3. Java 21 | [JDK 21 Documentation](https://docs.oracle.com/en/java/javase/21/) | Java SE 21 | yes | Records and LTS support |
| 4. Validation | [Spring MVC — Validation](https://docs.spring.io/spring-framework/reference/web/webmvc/mvc-controller/ann-validation.html) | Framework 6.2 | yes | `@Valid @RequestBody` → 400 on failure |
| 4. Constraints | [Jakarta Validation 3.0](https://jakarta.ee/specifications/bean-validation/3.0/) | 3.0 | yes | `@NotBlank`, `@Size`, `@FutureOrPresent` |
| 5. Error bodies | [Spring MVC — Error Responses](https://docs.spring.io/spring-framework/reference/web/webmvc/mvc-ann-rest-exceptions.html) | Framework 6.2 | yes | `ProblemDetail` (RFC 9457) JSON errors |
| 5. 201 + Location | [Spring MVC — ResponseEntity](https://docs.spring.io/spring-framework/reference/web/webmvc/mvc-controller/ann-methods/responseentity.html) | Framework 6.2 | yes | `ResponseEntity.created(uri)` and `noContent()` |
| 6. H2 | [H2 Features](https://www.h2database.com/html/features.html) | H2 2.x | yes | `jdbc:h2:mem:` in-memory URL |
| 7. Tests | [JUnit 5 User Guide](https://junit.org/junit5/docs/current/user-guide/) | JUnit 5 | yes | `@Test`, `@DisplayName`, assertions |
| 7. MockMvc | [Spring Framework — MockMvc](https://docs.spring.io/spring-framework/reference/testing/mockmvc.html) | Framework 6.2 | yes | `perform()` + `andExpect(status()...)` |
| 8. Wrapper | [Apache Maven Wrapper](https://maven.apache.org/wrapper/) | 3.3 | yes | `./mvnw` needs no global Maven |

## Gaps
- none
