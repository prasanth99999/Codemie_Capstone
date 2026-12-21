## 1. Scope summary
- Refactor the Spring Boot To-Do API into controller/service/repository layers with consistent JSON error responses.
- Replace in-memory storage with mandatory H2 **file-based** persistence using Spring Data JPA and `schema.sql`.
- Enhance Angular UI with title max-length (200) validation and show backend error details while preserving retry behavior.
- Add Playwright E2E in a top-level `e2e/` folder with its own `package.json` and Gherkin feature files.
- Ensure E2E verifies persistence across **backend restarts** using a separate H2 DB path.

## 2. Implementation order
1) **STORY-2**: Backend layering refactor + global JSON error handler  
2) **STORY-1**: DB persistence (H2 file-based + Spring Data JPA + schema.sql; remove in-memory repo)  
3) **STORY-3**: Frontend validation + display backend error details (retry preserved)  
4) **E2E**: Playwright suite in `e2e/` with backend restart + jdbc:h2:file:./data/todo-e2e

## 3. Plan per story

### STORY-2: Refactor backend into controller + service + repository, and add required global JSON error handler
**Goal**: Introduce clean layering and consistent error JSON. Keep status codes unchanged (201 create, 204 delete, 404 missing id, 400 invalid).

#### Repo-grounded files to change/create
- Change:
  - `backend/src/main/java/com/example/todo/TodoController.java`
- Create:
  - `backend/src/main/java/com/example/todo/TodoService.java`
  - `backend/src/main/java/com/example/todo/TodoRepository.java` (note: for STORY-2 this is a domain repository interface; STORY-1 will replace/merge with Spring Data JPA repository)
  - `backend/src/main/java/com/example/todo/ApiExceptionHandler.java`
  - `backend/src/main/java/com/example/todo/ApiErrorResponse.java`
  - (optional but likely) `backend/src/main/java/com/example/todo/TodoNotFoundException.java` (or similar custom exception)
- Change tests:
  - `backend/src/test/java/com/example/todo/TodoApiTests.java`

#### Ordered tasks (≤ 2 hours each)
1. **Define API error contract**
   - Add `ApiErrorResponse` with fields: `status`, `message`, `fieldErrors`.
   - Decide `fieldErrors` shape (e.g., map of field->message or list); keep stable for frontend consumption.
2. **Add global exception handler**
   - Implement `ApiExceptionHandler` using `@ControllerAdvice`.
   - Handle:
     - validation errors (`MethodArgumentNotValidException`) => 400 with `fieldErrors`
     - missing resource (404) => JSON error body
     - generic bad request cases (e.g., unreadable JSON) => 400 JSON error body
3. **Introduce service layer**
   - Add `TodoService` that holds business operations: list/create/update/delete.
   - Keep trimming behavior for title (currently `trim()` on create).
4. **Introduce repository interface for storage abstraction (temporary pre-JPA)**
   - Add a repository abstraction used by the service (even if initially backed by current in-memory map).
   - Move concurrency/map/id-generation logic out of controller into repository/service to keep controller thin.
5. **Refactor controller to delegate**
   - `TodoController` becomes request/response mapping only, calling service.
   - Ensure endpoints and response shapes remain consistent.
6. **Update backend tests**
   - Ensure `TodoApiTests` still passes status expectations.
   - Add assertions that 400/404 now return JSON containing `status/message/fieldErrors` (light assertions to avoid brittleness).

#### Tests needed
- Backend (JUnit):
  - Update/extend `backend/src/test/java/com/example/todo/TodoApiTests.java` to validate JSON error format for:
    - blank title
    - too-long title
    - missing `completed` in PATCH body
    - 404 on missing id
- Frontend: none in this story.
- Playwright: none in this story.

#### DB scripts
- None for STORY-2.

---

### STORY-1: Add H2 file-based persistence via Spring Data JPA (persistence mandatory)
**Goal**: Replace in-memory storage with H2 file DB at `jdbc:h2:file:./data/todo`. Use Spring Data JPA with `schema.sql` (CREATE TABLE IF NOT EXISTS). No `data.sql`.

#### Repo-grounded files to change/create
- Change:
  - `backend/pom.xml` (add Spring Data JPA + H2 dependencies)
  - `backend/src/main/resources/application.properties` (configure datasource URL, driver, JPA/DDL behavior, schema init)
  - `backend/src/main/java/com/example/todo/TodoController.java` (if DTOs/records moved out in STORY-2, update imports/usages accordingly)
  - `backend/src/main/java/com/example/todo/TodoService.java` (use Spring Data repo)
  - `backend/src/test/java/com/example/todo/TodoApiTests.java` (add `@ActiveProfiles("test")` + ensure test DB location)
- Create:
  - `backend/src/main/java/com/example/todo/Todo.java` (JPA entity; currently Todo is a nested record)
  - `backend/src/main/java/com/example/todo/TodoRepository.java` (Spring Data interface extending `JpaRepository<Todo, Long>`; this may replace the STORY-2 repository abstraction—plan to reconcile names cleanly)
  - `backend/src/main/resources/schema.sql`
  - `backend/src/test/resources/application-test.properties` (for test profile DB under `./target/test-data/todo`)
- Delete:
  - `backend/src/main/java/com/example/todo/InMemoryTodoRepository.java` (**path unknown**; not currently present in tree. If STORY-2 created it, then delete that file. If repository abstraction used a different name, delete that instead.)
- Change ignore:
  - `backend/.gitignore` (already exists; add `data/` and `*.mv.db` per decision)

#### Ordered tasks (≤ 2 hours each)
1. **Add persistence dependencies**
   - Update `backend/pom.xml` to include Spring Data JPA starter and H2 driver.
   - Confirm Spring Boot version is **4.2.1** (from `backend/pom.xml`) and choose dependency versions accordingly (managed by Boot).
2. **Create JPA entity**
   - Extract `Todo` from controller into top-level class `Todo` annotated as JPA entity.
   - Use `@GeneratedValue(strategy = GenerationType.IDENTITY)` per decision.
3. **Create Spring Data repository**
   - Implement `TodoRepository extends JpaRepository<Todo, Long>`.
   - Remove/replace any in-memory repository abstraction from STORY-2 (ensure only one `TodoRepository` remains and is Spring Data).
4. **Wire service to repository**
   - Update `TodoService` to use `TodoRepository` CRUD operations.
   - Ensure list ordering matches existing behavior (sorted by id).
   - Ensure create trims title and persists.
5. **Add schema.sql and configure Spring SQL init**
   - Create `backend/src/main/resources/schema.sql` with `CREATE TABLE IF NOT EXISTS ...`
   - Column requirements:
     - `id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY`
     - `title` (length to support 200)
     - `completed` boolean
   - Update `application.properties` to:
     - point to `jdbc:h2:file:./data/todo`
     - ensure schema initialization runs (and JPA doesn’t auto-drop)
     - ensure persistence is mandatory (fail fast if DB unavailable).
6. **Testing profile + test DB location**
   - Add `backend/src/test/resources/application-test.properties` using `jdbc:h2:file:./target/test-data/todo`
   - Update `TodoApiTests` to use `@ActiveProfiles("test")` (per decision)
7. **Update gitignore**
   - Update `backend/.gitignore` to ignore `data/` and `*.mv.db`.
8. **Regression run checklist**
   - Verify create/list/update/delete behave as before.
   - Verify restarting backend preserves tasks in `./data/todo*` files.

#### Tests needed
- Backend:
  - Update `backend/src/test/java/com/example/todo/TodoApiTests.java` to run with `@ActiveProfiles("test")`.
  - Ensure tests do not rely on in-memory ordering quirks; enforce deterministic list ordering in service.
- Frontend: none in this story.
- Playwright: none in this story.

#### DB scripts
- Mandatory:
  - `backend/src/main/resources/schema.sql`
- No `data.sql` (per fixed decision).

---

### STORY-3: Frontend max-length validation (200) + display backend error details; Retry preserved
**Goal**: Client-side validation for title length 200. On backend errors, display meaningful details from JSON error payload (status/message/fieldErrors) while preserving current “retry” behavior.

#### Repo-grounded files to change/create
- Change:
  - `frontend/src/app/app.ts`
  - `frontend/src/app/app.html`
  - `frontend/src/app/app.css` (if styling needed for error details)
  - `frontend/src/app/app.spec.ts` (unit tests for validation/error display—if currently used)
- Optional create (only if needed for cleanliness; otherwise keep in component):
  - `frontend/src/app/api-error.ts` (or similar) **path known if created under `frontend/src/app/`**

#### Ordered tasks (≤ 2 hours each)
1. **Add max-length validation in UI**
   - Enforce 200 max length at input level (HTML attribute) and in `add()` guard logic.
   - Provide a clear user message when >200 (without sending request).
2. **Define/parse backend error response**
   - Add a small TypeScript interface mirroring backend `ApiErrorResponse`.
   - In HTTP error handlers, read `error` payload and display:
     - general `message`
     - field-level errors (e.g., show `title: ...` when present)
3. **Preserve retry behavior**
   - Ensure all error paths call existing fail behavior: clears busy and leaves user able to retry.
   - Ensure title input remains intact on failed create (so user can adjust and retry).
4. **Update unit tests**
   - Add/update tests in `frontend/src/app/app.spec.ts` to cover:
     - >200 title blocks submit and shows client-side validation message
     - backend 400 with fieldErrors shows details
     - generic backend failure still shows fallback message

#### Tests needed
- Frontend:
  - `frontend/src/app/app.spec.ts` updates
- Backend: none specific.
- Playwright: covered in E2E step.

#### DB scripts
- None.

---

### E2E (step 4): Playwright in top-level `e2e/` with own package.json
**Goal**: Add Playwright tests verifying core flows and persistence across backend restart. E2E uses `jdbc:h2:file:./data/todo-e2e` and unique titles. Tests must restart backend between create and verify (reload is insufficient). Add Gherkin features under `e2e/features/*.feature`.

#### Repo-grounded files to change/create
- Create (top-level, currently absent):
  - `e2e/package.json` (**new**)
  - `e2e/playwright.config.ts` (**new**)
  - `e2e/tests/todo.spec.ts` (**new**)
  - `e2e/features/todo.feature` (or more files) (**new**; exact file names TBD)
- Possibly change root `README.md` to document E2E and local run steps:
  - `README.md`

#### Ordered tasks (≤ 2 hours each)
1. **Create e2e project scaffolding**
   - Add `e2e/package.json` with Playwright dependency and scripts.
   - Add `e2e/playwright.config.ts` targeting the running frontend URL.
2. **Define Gherkin feature files**
   - Add `e2e/features/*.feature` describing core flows and persistence across restart.
3. **Implement Playwright test(s)**
   - Add `e2e/tests/todo.spec.ts` that:
     - creates a unique title
     - adds todo via UI
     - **restarts backend** (externalized mechanism—see dependencies/risks)
     - revisits UI and asserts todo is still present
4. **Backend E2E profile/config**
   - Add or document a run mode that uses `jdbc:h2:file:./data/todo-e2e`.
   - `backend/src/main/resources/application-e2e.properties` would be the conventional path if created (currently not present).
5. **Document run steps**
   - Update `README.md` with build/run/E2E steps and note DB locations.

#### Tests needed
- Playwright:
  - `e2e/tests/todo.spec.ts` primary E2E

#### DB scripts
- Reuse `backend/src/main/resources/schema.sql` for E2E DB initialization.

## 4. Branch and commit conventions
- Branch naming (per story):
  - `feature/STORY-2-backend-layering-error-handler`
  - `feature/STORY-1-h2-file-persistence-jpa`
  - `feature/STORY-3-frontend-validation-error-details`
  - `feature/E2E-playwright-persistence`
- Commit message convention:
  - `<KEY>: <message>`

## 5. Test strategy
- Backend: keep/extend `backend/src/test/java/com/example/todo/TodoApiTests.java`, add `@ActiveProfiles("test")`, validate status codes and error JSON.
- Frontend: update `frontend/src/app/app.spec.ts` for max-length and error detail rendering.
- Playwright: run from `e2e/` only; verify persistence across true backend restart with `./data/todo-e2e`.

### Build scripts & local run steps (to document in README)
- Backend:
  - Build JAR from `backend/` via Maven wrapper.
  - Run backend jar configured for dev DB `./data/todo`.
- Frontend:
  - Build Angular dist from `frontend/`.
  - Run dev server using existing proxy (`frontend/proxy.conf.json`).
- E2E:
  - Install deps in `e2e/` and run Playwright.
  - Ensure backend is started with E2E DB URL `./data/todo-e2e` and can be restarted by the test harness.
- Gherkin:
  - Keep `.feature` files under `e2e/features/`.

## 6. Risks and dependencies
- Backend restart in E2E requires a harness (scripts/process control) beyond simple page reload.
- Avoid repository naming conflicts between STORY-2 abstraction and STORY-1 Spring Data `TodoRepository`.
- Ensure Spring Boot 4.2.1 property names/config are correct.
- Keep error payload contract stable for frontend.

## 7. Definition of done
- STORY-2: layered backend + global JSON error handling + updated tests.
- STORY-1: mandatory H2 file persistence + JPA repo + schema.sql + gitignore + test profile DB.
- STORY-3: max-length validation + backend error details shown + retry preserved + frontend tests.
- E2E: `e2e/` Playwright project + persistence-across-restart test + Gherkin feature files + README run steps.

## 8. Next action
Reply 'approve' to create the branch and PR, or tell me what to change.
