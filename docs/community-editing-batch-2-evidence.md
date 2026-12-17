# Community Editing Batch 2 evidence

## Approved baseline

GitHub reported remote `main` at `7bbcb8fc369404cf00055b363d161cdc5e93a534` and both draft PR #74 and its branch `feat/community-editing-foundation` at `4e0dc15fdd97793cd1280271cec35bfa1d550bd1`. Verify, Candidate artifact qualification, A3 Verified Index Reuse Qualification, B1 Targeted Refresh Browser Qualification, and External Query Visual Regression each completed successfully at that head. The isolated `feat/community-editing-batch` worktree branches from that commit. The frozen pnpm lockfile has SHA-256 `78d5a294c6621bd24ae5017f10c02af5c5469ebda034740c48cc61f938154837`. [Parent PR](https://github.com/tipolox/litgrid/pull/74) · [Exact-head workflow runs](https://github.com/tipolox/litgrid/actions?query=sha%3A4e0dc15fdd97793cd1280271cec35bfa1d550bd1)

The local baseline Vitest run passed 470 tests in 55 files with Node 22.22.3. Fork workers timed out starting `DataGrid.rowRefresh.test.ts` and `declarativeColumns.test.ts`. Both files passed in an isolated thread-pool rerun with 31 further tests, bringing the local total to 501.

## E3 local batch

`beginBatch` opens a session. `commitEdit` parses and stages one buffer. A parsed change remains in the summary with its validation issues, and an unparseable buffer stays in the editor. Cancel abandons only the buffer. Revert discards a keyed draft and any buffer at its address. Changes equal to the original value remove the draft. `commitBatch` stages an open buffer and checks all participants against the current schema, authority and effective row values before reserving a frozen transaction. An open session defers a requested mode change until it closes.

Each accepted outcome requires a complete canonical receipt and one current tagged adoption covering every submitted cell. A newer adoption supersedes earlier proof. Each abandoned transaction retains scoped guards for all its rows and releases them through explicit fresh-authority reconciliation. A live batch can retain up to 10,000 drafts. Admission also reserves capacity within 32 unresolved transactions and 10,000 guarded cells so unresolved guards can survive abandonment.

The deterministic tests cover typed keys, immutable source rows, effective cross-field values, both receipt orders, split publication, conflicting and deleted rows, rebase, saving-event reentry and guard isolation. The Chromium fixture passed the 19 inline and structural scenarios and the new batch scenario on Chromium 156.0.8078.4. It observed one renderer call for staging an already mounted cell, zero persistence calls before Save, a keyboard-expandable summary with off-page revert, unchanged source rows, committed sort/search, pagination, both virtual axes and disposal. [Chromium](performance/evidence/community-editing/batch-2-local-chromium.json) · [Deterministic tests](../packages/grid-core/src/features/editing/batch.test.ts)

### Local development diagnostic

The Node 22.22.3 probe ran six samples each at 1,000 and 10,000 cells with clustered, wide and mixed current-page/off-page drafts. It recorded Core JS and retained heap after forced collection. Browser rendering and full model recalculation have separate timing paths. Inline start/cancel p95 ranged from 0.0023 to 0.0041 ms across Batch 1 samples and from 0.0006 to 0.0046 ms across Batch 2 samples on this host. [Runner](../scripts/performance/editing-batch-local.mjs) · [Raw samples](performance/evidence/community-editing/batch-2-local-diagnostic.json)

| Largest observed sample by workload size | 1,000 cells | 10,000 cells |
| --- | ---: | ---: |
| Stage p95 | 0.037 ms | 0.011 ms |
| Revert p95 | 0.083 ms | 0.015 ms |
| Retained Core heap | 0.36 MiB | 4.25 MiB |
| Snapshot | 0.98 ms | 4.14 ms |
| Discard | 0.058 ms | 0.060 ms |
| Admission including synchronous validation | 10.16 ms | 45.34 ms |
| Receipt processing | 4.64 ms | 21.89 ms |
| Tagged reconciliation | 5.03 ms | 10.77 ms |

Final numerical qualification remains open for the dedicated reference machine, including mounted and usable latency, retained browser state, full model adoption, and exact v1.3.0 comparisons. The bounded local diagnostic retains the approved budgets. [Qualification plan](rfcs/e0-editing-implementation-plan.md#proposed-numerical-performance-gates)

## E3 external batch

The existing external query engine decides which result can adopt. The editing host associates proof with the accepted terminal result in the current scope and query generation. Core retains detached projected values for dirty unloaded rows with a shared limit of 65,536 snapshot entries and 262,144 UTF-16 code units. A row with an unloaded eligibility predicate, unsupported projection or missing required projection remains blocked until it reloads or its draft is removed. [Persistence contract](community-editing-persistence.md)

The deterministic editing and query run passed 83 tests across six files. The differential fixture exercised unknown totals, stale and failed terminal inputs, publication before receipt, a superseding intent, canonical mismatch, unloaded participants, projection replacement, accepted reload failure, late dispatch completion, stale tokens and partial remediation. Chromium verified exact external input reference pairing, retained off-page changes and scope retirement A → B → A, including loading while editing was disabled. [Core external tests](../packages/grid-core/src/features/editing/external.test.ts) · [Chromium](performance/evidence/community-editing/batch-2-external-chromium.json)

## E4 asynchronous validation

Parsing, built-in rules and synchronous checks gate asynchronous cell and row rules. Rules consume only declared effective column values and typed projections, with detached and recursively frozen snapshots. The current limits are depth 16, 2,048 entries and 65,536 UTF-16 code units per snapshot, with up to 32 async rules per bundle. The pool is allocated on first use, permits eight live callbacks and holds up to 20,000 queued jobs per grid. An aborted callback keeps its live slot until settlement. Retiring a scope releases its queued work, result handlers and snapshots. A current batch reserves up to 8 MiB of estimated additional snapshot content.

Changing a staged dependency retires affected validation. Authoritative adoption compares current declared dependency values, including reported same-reference nested changes. Replacing a rule invalidates its prior result. A Save with required pending checks returns `validation-pending` and dispatches zero writes. Admission rechecks the validated snapshot and authority before invoking persistence, including after saving events. Server feedback is scoped to submitted rows and valid columns. Status and field messages remain accessible in the editor and batch summary.

The deterministic run passed 82 editing tests, including abort-ignorant validators, rapid re-edits, out-of-order settlement, rule replacement, detached nested values, unloaded dependencies, invalid projections, scoped server feedback and admission reentry. Chromium passed inline, local batch, external batch and async scenarios. Firefox 157.0 passed external pairing and async pending, error and stale-result checks. [Async tests](../packages/grid-core/src/features/editing/asyncValidation.test.ts) · [Chromium](performance/evidence/community-editing/batch-2-final-chromium.json.gz) · [Firefox async](performance/evidence/community-editing/batch-2-async-firefox.json) · [Firefox external](performance/evidence/community-editing/batch-2-external-firefox.json)

The initial 10,000-cell diagnostic reached 24.86 MiB with pending work. The revised implementation uses one compact entry for a single cell rule, shares dependency guards and removes per-job closures from the queue. In three reruns, the maximum queued heap was 12.63 MiB and settled heap was 9.59 MiB for 10,000 scalar drafts with a declared dependency. Across 1,000 and 10,000 cells, the largest stage/scheduling p95 was 0.051 ms and the largest settlement p95 was 0.032 ms. Each run recorded eight peak live jobs. These are bounded Core observations on the development host. Visible latency and final reference-machine qualification remain open. [Initial samples](performance/evidence/community-editing/batch-2-async-diagnostic-before.json) · [Compact scheduler samples](performance/evidence/community-editing/batch-2-async-diagnostic.json) · [Benchmark](../scripts/performance/editing-async-validation.mjs)

The Chromium workload ran 1,000 and 10,000 dirty cells in clustered, 125-column wide, and cross-row layouts with pagination and virtualization. Across the six runs, the largest stage p95 was 1.60 ms, the largest snapshot was 1.80 ms, and the largest discard was 2.20 ms. The viewport retained up to 63 draft previews and at most one editor, with zero writes and zero hosts remaining after discard. A separate 12-sample visible async check observed pending by the next animation frame at a p95 of 13.9 ms and settlement at 17.9 ms. These observations cover the tested viewport on this host. [Mounted workload](performance/evidence/community-editing/batch-2-mounted-workloads.json) · [Visible validation](performance/evidence/community-editing/batch-2-async-visible.json)

The full local suites passed 535 JavaScript tests across 60 files and 137 Blazor tests. The Blazor browser host built successfully. Two successive embedded builds produced the same JS and source map bytes. The frozen parent embedded JS was 263,200 bytes. [Candidate byte counts and SHA-256](performance/evidence/community-editing/batch-2-embedded-rebuild.json)

The built React, Vue, and Angular components each confirmed a save only after receiving the exact tagged terminal input. Each applied an independent unpaired result, rejected markers from retired scopes through A → B → A, and invoked persistence once. [Framework pairing](performance/evidence/community-editing/batch-2-framework-pairing.json)

### Late admission and receipt diagnostic

A bounded rerun on the first stacked head measured 110.5 and 154.5 ms for 10,000-cell mixed admission and reached 96.5 ms for receipt processing. Admission included synchronous validation. The alternating four-pair comparison against local E3 `e0594339a6601c6e619830d880abca0dfb588a74` showed substantial timing variation in both builds. The candidate now reuses the empty validation result, avoids recreating unchanged drafts during preflight, and stores a single position for rows with one canonical receipt entry. [Initial stacked samples](performance/evidence/community-editing/batch-2-post-e4-diagnostic.json) · [Matched samples before compaction](performance/evidence/community-editing/batch-2-admission-matched-before.json)

| 10,000-cell matched rerun | Local E3 range | Final candidate range |
| --- | ---: | ---: |
| Mixed admission including synchronous validation | 43.0–69.9 ms | 49.4–142.5 ms |
| Wide admission including synchronous validation | 16.8–34.3 ms | 19.8–27.1 ms |
| Receipt processing across both layouts | 16.4–58.9 ms | 13.6–25.9 ms |

Mixed admission remains **INCONCLUSIVE** on this host. Both versions exceeded 50 ms in some samples, and the candidate's largest wall-time sample recorded less process CPU time than its matched control. The numerical release gates remain unchanged. [Matched samples after compaction](performance/evidence/community-editing/batch-2-admission-matched-after.json)
