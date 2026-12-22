# Accountable MVP status

Implementation and automated proof of the eight-phase MVP plan are complete on Windows 10 with installed Chrome. The latest `npm test` run passed TypeScript and all 239 tests after the subsequent Windows, timing and test-warning fixes. The practical browser walkthrough, restart, reset and performance checks succeeded. The owner's first-time usability and visual acceptance remains the final acceptance step. Mac and Linux execution remain unverified.

## Run locally

Prerequisites are Node.js 24 or later with npm, uv, Python 3.12 (uv can obtain it during first setup), and installed Google Chrome for the browser tests. The npm and uv lockfiles define the dependency versions. The first setup needs connectivity. The warmed application works locally.

From the repository root, run

```powershell
npm run dev
```

Open [Accountable](http://127.0.0.1:5173). The backend listens on 127.0.0.1:8765 and the frontend uses its same-origin API proxy. Both bind to loopback. Keep the terminal open while using the app and press Ctrl+C to stop both services.

Run all automated checks with

```powershell
npm test
```

This checks TypeScript, pytest, Vitest, setup/runner tests and installed-Chrome Playwright scenarios. It uses disposable databases and independent ports. No running service is required. Each invocation gives pytest its own temporary directory for both fixtures and its cache, and removes it when the runner exits normally, including after a failing check.

To restore the sample records from the repository root, run

```powershell
npm run seed
```

The command displays the target path and counts, including retained deleted records. Type RESET when you deliberately want to replace those records. Cancel or noninteractive input leaves existing records in place. The reset operates atomically, and a failed reset rolls back. Reload the browser after a successful reset.

The normal database is the repository's `data/accountable.db`. Its sample data is automatically installed only when the database is uninitialized. To back up, stop Accountable cleanly and copy the database file to a separate, dated location. To restore a backup, keep Accountable stopped and retain a copy of the current database before replacing it with the chosen backup. The database and its journal files are excluded from git and the frontend's served files.

## Build and verification log
MVP intent clarified through a requirements interview and updated in `docs/intent.md`, including the clarification that deals require an organization and have an optional main contact.

MVP design expanded in `docs/spec.md` using the specification-writing and brand skills. It begins with a reader-friendly product overview and the five reviewed decisions, followed by 97 numbered requirements, detailed schema and API contracts, visual tokens and wireframes, local operation and security design, proposed performance targets, and a complete verification matrix. `docs/TECH_STACK.md` now reflects the agreed migration, startup, offline, testing and reset design. Implementation and verification are still to come.

Reusable specification-writing skill installed in `.agents/skills/spec-writing/`, with guidance on a human-readable overview, progressively detailed testable requirements, design and verification coverage. Direct skill editing is verified with the project permission profile.

Three initial Dashboard and Pipeline visual mockups are ready in `docs/mockups/`: Overview, Daily agenda, and Sales position. Each HTML file uses the same sample records and locally bundled brand fonts, and has a full-page Playwright screenshot beside it. Checked the required panels, stage order, charts and card layouts at desktop and laptop widths.

The owner approved mockup 4, `docs/mockups/04-combined.html`, with its corresponding Playwright screenshot. It combines the compact navigation and Pipeline from Sales position with the Overview Dashboard. Following a review of Ed Donner's original intent and spec, the owner chose the historical funnel, tracking value that has ever reached each stage through Won using retained deal stage changes. The selected HTML and screenshot now show historical sample values. Won uses Midnight (`#073B4C`) consistently across the Pipeline, funnel and other deal-stage representations. Financial figures use the `$` prefix. The agreed calculation, structured stage-change fields, API response and verification requirements are recorded in `docs/spec.md`, with `docs/intent.md` aligned. Implementation is pending.

The eight-phase implementation plan is ready in `docs/plan.md`, covering the files to create, build order and phase exit checks, risks, backend/frontend unit and API integration tests, isolated Playwright tests and manual acceptance. Reviewed all 97 numbered requirements against phase coverage and proof, and clarified dependencies and edge-case tests. Application code and implementation tests are still pending.

## MVP build — Phase 1 in progress (2026-12-21)

The build started on the existing `mvp` branch. Implemented the root npm workspace and Python package manifests, initial setup/dev/test commands, the React/Vite foundation and local-font imports, brand tokens, SQLAlchemy metadata for all four domain tables and initialization metadata, initial Alembic revision, SQLite path/foreign-key/transaction handling, injectable Clock, common API schemas/errors and the local `GET /api/meta` route. Added isolated pytest fixtures and the Phase 1 schema/metadata/security-boundary tests, the Node setup decision tests, and a frontend connection/retry test. Initialization remains intentionally unseeded until Phase 4.

Dependency version ranges have been selected but the dependency tree is **unresolved and unverified**. The first dependency installation and both lockfiles are still pending. No runtime database has been created.

### Executed proof

| Check | Result |
| --- | --- |
| Node / uv / installed Chrome prerequisites | Node 26.14.0, npm 11.21.3, uv 0.13.13 and installed Google Chrome found on Windows. Python 3.12 is missing. |
| `npm run test:setup` | Passed, 5/5 tests, including prerequisite, install, marker, retry and lockfile scenarios. |
| `node --check` for setup, dev and test scripts | Passed. |
| `npm run typecheck --workspace frontend`, `npm run test:unit --workspace frontend` | Blocked, TypeScript and Vitest executables are unavailable until dependencies are installed. |
| `uv run --no-sync pytest backend/tests/test_schema.py` | Blocked, no Python 3.12 interpreter. |
| Backend package import / API metadata development probe | Blocked, no Python 3.12 interpreter or synchronized backend environment. |
| `npm run dev`, `npm test` | Both exit unsuccessfully with the expected missing-lockfile message. |

The attempted npm dependency resolution failed with EACCES connecting to the public npm registry. The uv Python download and `uv add` failed with Windows socket permission error 10013. Multiple requests for network-enabled execution failed before starting the process (`helper_unknown_error: setup refresh had errors`). The existing npm cache lacks the required dependencies. Phase 1 proof is therefore incomplete, and Phases 2–8 remain pending under the plan's required phase exit checks.

### Resume point

With dependency downloads available, resolve and install the dependencies from the repository root.

```powershell
uv python install 3.12
uv lock
npm install --package-lock-only --ignore-scripts --no-audit --no-fund
npm run setup
```

Run the backend package import from the repository root and another working directory, the frontend TypeScript and unit checks, `uv run --no-sync pytest backend/tests/test_schema.py`, and the isolated service metadata development probe. Resolve any failures before beginning Phase 2. The current dev/test orchestration provides Phase 1 scaffolding. Complete seed, first-launch behavior, process isolation and Playwright orchestration in their owning phases.

### Phase 1 — completed

The owner resolved the prerequisites and both lockfiles. Python 3.12.16 is installed. Imports succeeded from the root and a different working directory. The schema suite passed all 50 cases, the frontend TypeScript check passed, the frontend connection/retry test passed (1/1), and the setup unit suite passed (5/5). The schema proof inspected real SQLite constraints, foreign keys, retained records and rollback. Starlette issued one deprecation warning about its httpx test-client integration, with no test failures.

Started the actual service pair via npm run dev on isolated ports 5198/8798 against a unique ignored probe database. The frontend returned HTTP 200 and its same-origin /api/meta returned all six stages with the correct probabilities. Stopped the probe. Phase 2 can proceed.

## Phase 2 — completed

Implemented organization/contact/deal CRUD and retained summaries, optional and changed link validation, employer-correction conflict details, the common atomic stage transition and board placement service, structured stage-change history, and authoritative Pipeline totals. Created test_records.py, test_deal_rules.py and test_pipeline.py. The phase suite passed 73/73 cases after the final move validation and HTTP rollback checks. The earlier schema suite was rerun successfully (50/50). Stage default and date rules were exercised for every cross-stage pair. The injected history failure rolled back both ordering and business fields, including through the HTTP error envelope.

## Phase 3 — completed

Implemented shared activity attribution/timeline edits and task completion, deletion impacts and idempotent soft deletion, all Dashboard calculations and the remaining API security boundary. The shared monetary fixture checks per-deal half-up rounding and aggregates larger than SQLite's signed integer range. The mockup's independent 34-deal example matches the five cumulative values/counts and open totals, including a retained deleted stage event.

The entire backend suite passed 168/168 tests, including the Phase 3 activity, deletion, reporting, and API security proof. The existing Starlette httpx deprecation warning remains.

## Phase 4 — completed

Implemented deterministic sample generation and an atomic initialization marker, interactive reset with retained-row counts, the warmed and first-launch service commands, and isolated Playwright services. The setup fingerprint now records the lockfile itself so script-only package manifest edits do not force downloads. The local service launcher uses an owned stdin pipe for Uvicorn shutdown and an IPC-controlled Playwright global setup/teardown for reliable owned-process cleanup on Windows. The default database is not used by browser fixtures.

The seven seed tests passed, including first/last-day month coverage, startup/restart, initialization rollback and reset rollback. The full backend suite passed 175/175; setup tests passed 5/5. The warmed setup required no downloads.

Actual installed Chrome startup and occupied-port checks passed 2/2 on isolated ports 5199/8799. A first attempt identified a missing favicon and a Windows process-tree teardown issue; both were corrected and the rerun passed with graceful backend shutdown. A separate disposable restart/reset case on ports 5197/8797 passed, confirming record, stage order, activity and deletion persistence across a full service restart, noninteractive cancellation and explicit test reset. No normal database was opened by these tests.

## Phase 5 — completed

Implemented the compact five-route shell, typed API/cache layer, money/date formatting, sortable searchable TanStack tables with URL state, shared Radix forms and deletion dialogs, eligible/retained searchable pickers, organization/contact/deal list/detail pages and shared activity/timeline controls. Browser verification identified an unstable table data reference and cold Vite optimizer reload, corrected by memoizing filtered/sorted data, disabling automatic table resets, and pre-bundling the used libraries.

Frontend TypeScript check passed and 24 unit tests passed (9 files). The Chrome record/activity/deletion scenarios passed after correcting test selector ambiguity: record/workplace workflow, activity sharing/editing/completion and retained deletion, and contextual CRUD with persisted search. The initial rerun passed the activity and workplace stories, and the final targeted rerun passed the two remaining stories. Pipeline and Dashboard remain the next owning phases.

## Phase 6 — completed

Implemented all six Pipeline columns, exact optimistic totals, explicit insertion slots, pointer/keyboard dragging, slot announcements, pending-move exclusion, server reconciliation and failure rollback. Shared deal forms serve each Add action and a closed-to-open drop requires explicit date confirmation. Added the board unit proof (4 tests); complete frontend unit suite passed 28/28 and typecheck passed.

Installed Chrome passed three Pipeline/failure stories: actual before/between/after and empty-column drops, same-column and cross-column order, keyboard move/cancel, Won/reopen validation and cancellation, all six column Add forms, and injected rejected move with visible optimistic and restored totals. Two further checks passed, covering Lost and actual-date correction, and both reference viewports with column scrolling and visible header actions. Reviewed the screenshots against the lower portion of mockup 4 and aligned the small probability chips, date icon and supplied Accountable mark.

## Phase 7 — completed

Implemented the Dashboard landing route from the authoritative report, with the two exact open totals, Recharts 12-month revenue and integer win charts, keyboard-accessible exact monthly data tables, current-month indicators, cumulative tapered funnel, all outstanding tasks and latest-ten activity feed. Shared task actions refresh report/timeline data and stale refresh errors retain the last successful report. Dashboard unit tests passed 4/4 as part of the 32/32 frontend suite; TypeScript passed.

Installed Chrome passed the controlled Dashboard reporting and task/feed stories, including forward/backward/lost/won moves, reopen, actual date correction, value edit, deletion, retained deleted-parent tasks and zero data. Reviewed both reference viewport screenshots against mockup 4, improved task layout and funnel label contrast/width, and reran the visual check. Startup proof passed for the populated Dashboard, all five navigation links, back/forward query state, invalid IDs and unknown-route fallback.

## Phase 8 — implementation and automated proof completed

Hardened test database path validation, including symlink resolution and the test-reset command, restricted Vite runtime file requests, and added duplicate-submit prevention, keyboard focus proof and date refresh coverage. The Node runner has a controlled failing-check test that propagates the simulated nonzero status. Actual failed browser runs also shut down their owned services.

### Performance

Measured on Windows 10 build 19045, Intel Core i7-6600U at 2.60 GHz (4 logical processors), 40 GiB RAM and installed Google Chrome 158.0.8127.108, at 1440 × 900. The fixture contains 500 active and 100 retained records. For each API, two warm reads preceded 20 sequential browser fetch-and-JSON reads. The p95 is the nearest-rank 19th of 20 elapsed timings. Search/filter timings run from the browser input/change event to the next animation frame after the rows update. Navigation runs from the clicked link to usable rows and the next frame. The warmed actual drag was preceded by a cancelled pointer move, measured with the browser Long Tasks observer and a Chrome DevTools trace.

The first run revealed slow React rendering and droppable registration on the larger board. Reduced drop registrations to six scrollable columns, kept explicitly indexed insertion slots, memoized card contents and position-independent rendering, and avoided unnecessary board refetch after an authoritative move. The local app launcher uses the production React renderer from the same Vite server to remove development instrumentation overhead. The browser pointer and keyboard placement suites were rerun successfully after the changes.

The fourth performance run and both subsequent full test runs met the proposed budgets. The final full-run results were as follows.

| Measurement | Measured | Target |
| --- | ---: | ---: |
| Dashboard API p95 | 18.1 ms | ≤250 ms |
| Organizations API p95 | 22.9 ms | ≤250 ms |
| Contacts API p95 | 18.6 ms | ≤250 ms |
| Deals API p95 | 21.0 ms | ≤250 ms |
| Search | 40.7 ms | ≤100 ms |
| Filter | 23.0 ms | ≤100 ms |
| Navigation | 199.2 ms | ≤1000 ms |
| Warmed drag long tasks | None ≥50 ms | No task >100 ms |

### Actual local operation and practical browser walkthrough

Started the normal sample database using the documented npm run dev command with offline flags. Verified the sample counts (20 organizations, 50 contacts, 48 deals and 24 open deals) and inspected all five views at 1440 × 900 and 1280 × 720 in installed Chrome. There were zero browser console errors and zero external app requests. A normal restart preserved the sample data. After correcting Ctrl+C delivery in the Windows pseudo-terminal, verified graceful service shutdown on the normal startup and on the separate verification starts.

Completed a separate integrated practical day on disposable sample data through the same command and actual Chrome UI. Added an organization, inbound lead, call and due-today follow-up, and contextual deal. Moved New through Qualified, Proposal, Negotiation and Won, corrected its actual close date, reopened in New with an explicit new expected date, and checked that historical Won funnel value remained. Completed the task, created a same-named contact at a new employer, marked the former contact No longer relevant, soft-deleted the former organization and inspected the retained references. Refreshed and stopped/restarted both services with the same disposable file. Verified the original completed call, stage history, card placement and retained relationship labels after restart. No console errors or external app requests were observed.

Sample startup captures and the practical-day timeline screenshot are in the ignored `.cache/acceptance` directory. Browser proof captures and the performance JSON and Chrome trace are in `test-results`. The real default database was initialized only by its normal first startup, and the practical-day mutations used an alternate database. The test-reset sentinel check passed.

The normal app has been checked on Windows 10 with installed Chrome. Mac and Linux execution and owner first-time usability/visual acceptance remain unverified.

The first full npm test run passed TypeScript, 175 backend tests, 34 frontend unit tests, 6 setup/runner tests, and 21/22 Chrome tests. The remaining test sent a serializable string in its malformed-JSON fixture. Corrected it to send raw malformed bytes and reran the security story successfully. The earlier full run proved the normal database did not yet exist before or after the tests.

The final complete `npm test` rerun exited successfully with the initialized normal database's SHA-256 unchanged.

| Proof | Result |
| --- | --- |
| Frontend TypeScript | Passed |
| Backend pytest | 175/175 passed (one Starlette TestClient/httpx deprecation warning) |
| Frontend Vitest | 34/34 passed across 11 files |
| Node setup/runner | 6/6 passed |
| Installed Chrome Playwright | 22/22 passed |
| Total | 237/237 tests passed |

The documented interactive `npm run seed` command was exercised on a disposable copy of the practical-day database. It displayed that database's path and pre-reset counts, accepted the typed `RESET` confirmation, and exited successfully. Independent database inspection confirmed 20 organizations, 50 contacts, 48 deals and 160 activities. The normal database's SHA-256 remained unchanged.

Engineering implementation and automated verification are complete. The owner still needs to perform the final first-time usability and visual acceptance described in the plan. No implementation commits have been made.

## Windows test-runner temporary directory fix

The owner encountered `WinError 5` when pytest tried to access its shared per-user temporary directory. The root test runner now allocates a unique operating-system temporary directory for each invocation, passes an explicit `--basetemp` to pytest, and removes the owned directory in a `finally` block after the checks finish. The runner regression test verifies distinct directories and cleanup after both success and failure. All seven setup/runner tests passed. An actual run of all 175 backend tests through the changed runner passed and the temporary directory was confirmed removed. The separate full application regression rerun also passed TypeScript, all 175 backend tests, all 34 frontend tests, the original six runner tests and all 22 Chrome tests, including the performance targets. The test services shut down successfully.

## Pipeline and deal editor timing fixes

The owner's failed Pipeline trace showed the test pressing a disabled drag handle after the preceding move had committed in SQLite and while the browser was still reconciling its response. The shared pointer helper now waits for the handle to become enabled and confirms drag activation. Keyboard actions also wait for the enabled handle. The Pipeline proof deliberately holds a move response after the database commit and checks that the handle is disabled until reconciliation. The original failing scenario passed five consecutive targeted runs.

A subsequent full run uncovered an application race when opening a cached deal detail immediately after reopening the deal. The form's initial Won values could be compared against refreshed Proposal data, inadvertently closing the deal during a value edit. Deal detail actions now wait for pending moves and detail refreshes, and the deal form keeps its initial record as the comparison baseline. The frontend regression verifies a value-only PATCH when refreshed data arrives during editing. The Dashboard browser regression holds the reopen response, verifies the disabled edit action, and confirms the value edit preserves the reopened stage and exactly two stage-change events. The Dashboard scenario passed three consecutive targeted runs.

The complete final `npm test` rerun exited successfully with the normal database's SHA-256 unchanged. TypeScript, all 175 backend tests, 35 frontend tests, seven setup/runner tests and 22 Chrome tests passed (239 tests). The performance scenario again met all targets, including API p95s of 18.4/23.4/19.6/19.7 ms for Dashboard/organizations/contacts/deals, search at 36.3 ms, filter at 22.7 ms, navigation at 301.5 ms, and no warmed drag long task of 50 ms or more.

## Test warning cleanup

Replaced the development-only `httpx` dependency with the supported Starlette TestClient dependency, `httpx2`, locked at 2.18.1. The pytest cache now resides alongside the fixtures in the runner's unique temporary directory and is removed with it, avoiding the shared `.pytest_cache` permission error. The Dashboard unit tests provide the positive layout dimensions that jsdom cannot calculate, and assert that both real Recharts SVG charts render at those dimensions.

The next complete `npm test` run passed TypeScript and all 239 tests (175 backend, 35 frontend, seven runner and 22 Chrome). There was no pytest warnings summary or Recharts zero-size warning. All performance targets passed and the normal database checksum remained unchanged. The logged HTTP 409, 403, 400, 422 and 404 responses are expected assertions of the conflict, security, validation and missing-record tests.

The owner subsequently reported the same chart-size warning in the shell's connection-recovery unit test. Moved the chart dimension simulation into the shared frontend test setup, restricted to responsive chart containers, and verified that both charts render after the shell retries its connection. The TypeScript check and all 35 frontend tests passed with `NODE_ENV=test` and no chart-size warning.

## Pipeline drag handle interaction

Disabled native browser dragging of the card's detail link and canceled native drag-start events on its content. Deal cards can be moved through the dedicated drag handle, and clicking the card content continues to open its details. Added a Chrome regression that attempts a drag from the card title, checks that no drag preview or move occurs, opens the detail link, then moves the card using its handle and verifies the single stored stage change. All four Pipeline browser tests, all 35 frontend unit tests and the TypeScript check passed.
