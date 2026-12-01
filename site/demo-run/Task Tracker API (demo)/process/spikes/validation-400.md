# Spike: does @Valid give a 400?

Tiny Boot app, one record with `@NotBlank String title`, one `@PostMapping` with `@Valid @RequestBody`.

| Request body | Status | Body |
|---|---|---|
| `{"title":"a"}` | 201 + Location | the saved object |
| `{"title":""}` | 400 | ProblemDetail, `detail: Invalid request content.` |
| `{}` | 400 | same |

Result: F4 and F7 confirmed. Spike deleted after the run.
