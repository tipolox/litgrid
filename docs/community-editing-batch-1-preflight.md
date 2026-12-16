# Community editing Batch 1 preflight

Batch 1 covers E1 keyed local inline editing and E2 built-in editors and synchronous validation under the MIT license. v1.4.0 is a target subject to future qualification. [Approved E0-R1 architecture](rfcs/e0-community-editing-architecture.md) · [examples](rfcs/e0-editing-api-examples.md) · [qualification plan](rfcs/e0-editing-implementation-plan.md)

## Repository and build identities

| Item | Identity |
| --- | --- |
| Fetched implementation base and PR #73 squash merge | `7bbcb8fc369404cf00055b363d161cdc5e93a534` |
| Architect-approved RFC head | `7e8498817ed75fabc85c759f46dda1fbfd9ff70d` |
| v1.3.0 tag and detached performance baseline | `2ab7ee2b952f3e3c664b288ecad5912fc0739ad6` |
| Branch | `feat/community-editing-foundation` |
| Architecture RFC blob | `e9e8b439814be0aaa3f9ff1699f0c1c7cc6e5fdc` |
| API and examples RFC blob | `2f94689187689cfae560e65831872a0789f45638` |
| Qualification plan RFC blob | `ff7fe28548ac8f7db4377834e276c877c96a134b` |

GitHub and `git ls-remote` agreed on `main`. The fetched tree matched each approved RFC blob. The implementation branch and v1.3.0 control used separate worktrees and frozen pnpm installs. Founder authorization covers the existing RFC budgets conditional on a successful preflight. [PR #73](https://github.com/tipolox/litgrid/pull/73)

## Source inspection

- Core adopts local rows by reference, rebuilds keyed selection state, applies transforms, and paginates. Explicit refresh goes through the same adoption path even for the same array. The external query controller accepts terminal states under its current request and query checks. [Core engine](../packages/grid-core/src/core/createGridEngine.ts) · [transforms](../packages/grid-core/src/features/transforms/applyDataTransforms.ts) · [selection coordination](../packages/grid-core/src/features/selection/selectionCoordination.ts) · [external query](../packages/grid-core/src/features/query/externalQuery.ts)
- Web keeps an index-based active-cell cursor, reconciles focus after Lit renders, derives mounted rows and columns independently, and invokes consumer renderers from each row template. B1 invalidates bounded sets of displayed rows with a full local adoption fallback. A cell-specific editing presentation dependency is needed for the renderer-isolation gate. [Web component](../packages/grid-web/src/components/DataGrid.ts) · [virtualizer exports](../packages/grid-renderer/src/index.ts) · [B1 evidence](b1-r1-correction-evidence.md)
- React synchronizes inputs from a committed effect and uses a render token in StrictMode. Vue buffers prop changes in its watcher and synchronizes declarative columns after render. Angular reads the current inputs in `ngOnChanges` and synchronizes again after view init. Each offers a point to compare `descriptor.data` with the exact framework-delivered `data` and apply scope before handoff. [React](../packages/grid-react/src/DataGrid.tsx) · [Vue](../packages/grid-vue/src/DataGrid.ts) · [Angular](../packages/grid-angular/src/DataGridComponent.ts)
- PR #71 preserves user-implemented structural handles and distinguishes concrete runtime capabilities. The test-only editing fixture uses the RFC's typed callback variance and exercises erased assignment with the existing public and packed declarations. [PR #71](https://github.com/tipolox/litgrid/pull/71) · [typed feasibility fixture](../tests/contracts/editing-feasibility.ts) · [packed contract runner](../scripts/check-packed-compatibility.mjs)

### Blazor managed data and interop pairing

`SynchronizeAsync` takes its semaphore before capture and re-reads inputs after the module import await. It captures `Data` as `IEnumerable<TItem>`, with source, notification, revision, and sync-mode values. `GetGridInputs` places that captured enumerable in `inputs["data"]` when data is included. Both init and update deliver one dictionary. The JS bridge applies config before data and retains a snapshot of successful input application for retries. A later managed render is detected by comparing captured values against current parameters after the await. [Managed capture and patch](../packages/grid-blazor/src/Components/DataGrid.razor.cs) · [JS entry](../packages/grid-blazor/src/index.ts) · [JS input synchronizer](../packages/grid-blazor/src/gridBindings.ts)

The pairing seam can capture the proposed managed marker in that same turn, require `ReferenceEquals(marker.Data, capturedData)`, and include a materialized tagged row snapshot and token in the same patch. A fresh same-reference descriptor needs its own transfer trigger even when the shipped `DataRevision` and notifications are unchanged. JS can construct the Web descriptor from the `data` field of that one patch so serialization cannot duplicate the array and break the required reference equality. The existing managed data field accepts arbitrary enumerables and current row keys and shapes still govern serialization. Preserve JSON scalar types in the token-related address and value fields.

A lost Server acknowledgment can cause the same patch to be attempted again. The bridge needs stable per-publication identity across serialization, scoped to the live component instance, to recognize retry delivery. Its successful-state fallback must never independently replay a publication marker with recovered or newer rows. Independent scope or disposal retires the marker, and an unpaired input can still follow normal data synchronization. This is a source-level feasibility review. It leaves managed APIs, retry tests, and bridge integration for a future adapter milestone.

### Chromium adapter fixtures

React StrictMode and an interrupted transition, Vue buffered changes, and Angular `ngOnChanges` with reordered inputs each produced the expected five observations. The committed input carried the exact array, a new same-reference descriptor paired correctly, an unpaired descriptor left the independent input ordinary, and the old marker stayed stale through A → B → A. Test-only probes exercised the three framework synchronization boundaries. [Fixture](../scripts/adapter-sync/editing-feasibility.mjs) · [raw traces](performance/evidence/community-editing/adapter-feasibility.json)

### Compatibility checks

| Check | Local result |
| --- | --- |
| Frozen install in both worktrees and package builds used by preflight | Passed |
| `pnpm typecheck:all` and `node scripts/typecheck-contracts.mjs` | Passed |
| `node scripts/check-packed-compatibility.mjs` with unpacked v1.3.0 Core, Renderer, Web, React and Vue archives | Passed |
| `tsc -p tsconfig.published-contracts.json` with emitted declarations | Passed |
| `ngc -p tsconfig.typed-columns-angular.json` and `vue-tsc -p tsconfig.vue-columns.json --noEmit` | Passed |
| React, Vue and Angular Chromium pairing fixtures | Passed |
| Blazor correlation seam | Source review complete |

## Calibration setup

The runner bundles the exact v1.3.0 emitted Web package with its Core and Renderer dependencies using Vite production mode. A and B serve copies of the same inspected byte buffer over loopback. The default run measures 10k, 30k, and 100k local rows crossed with 12/120 columns and keyed/unkeyed selection. It alternates order for 30 pairs in each of three fresh Chromium processes, with a seeded workload order and three warmups per side. Matching configurations use the same dataset contents, layout, and consumer renderer. B1 uses `refreshRow` with row key zero or `refreshRange` with the equivalent first displayed row when no key is configured. [Calibration runner](../scripts/performance/editing-calibration.mjs)

JS measures synchronous work, rendered latency waits for Lit and checks DOM or state, and usable latency uses a two-animation-frame proxy with a separate trusted keyboard/focus assertion in each browser realm. Renderer invocation and mounted-cell counters are recorded for each phase. A separate CDP allocation sampling pass records sampled allocations and DOM counts outside the latency pairs. Warmup also allocates the input arrays before measurement. p50 and p95 and paired bootstrap intervals are reported for each workload/phase. [Summary runner](../scripts/performance/summarize-editing-calibration.mjs)

Local runs used Windows build `10.0.26200`, an AMD Ryzen 5 3550H with eight logical processors, approximately 32 GB of memory and the Windows Balanced power scheme. The toolchain used Node `22.14.0`, pnpm `10.33.0`, Vite `8.0.8`, Playwright `1.64.1` and headless Chromium `156.0.8078.4`. The viewport was 1280 × 900 and the grid was 1000 × 400 with fixed 36 px rows, three rows of overscan, and one column of overscan.

Each initial control bundle had 123,598 bytes and SHA-256 `070915e55968b48f107ff7d6f71d5fcb62ec4865605893e59fdc2805cb11be02`. The checked-out frozen lockfile had SHA-256 `78d5a294c6621bd24ae5017f10c02af5c5469ebda034740c48cc61f938154837`.

## Calibration results

The first run collected 1,080 pairs and 72 allocation profiles. All renderer and mounted-cell counts matched across the byte-identical controls. The approved allowances still left 195 of 432 timing comparisons inconclusive across the six operations. The inconclusive counts were 44 for JS, 110 for rendered latency, and 41 for the usable proxy. For 100k rows and 120 columns with keys, p95 rendered data replacement was 33.2 ms for A and 18.1 ms for B. The paired 95% interval for B minus A was [−30.1, −0.7] ms with an allowance of 0.905 ms. The p95 JS differences for that same operation changed sign across the three sessions. The renderer counts and workload checks establish parity, while the latency differences show that this host and protocol cannot reliably distinguish regressions of the approved size.

The diagnostic rerun measures both key modes at 10k/12, 30k/12 and 100k/120 under a fresh seed. Both bundle URLs load in separate same-origin iframes in one page, each with the original logical viewport and a visual scale of 0.49. This keeps both controls visible without switching tabs between samples. It uses the same number of independent sessions and pairs per workload, with the same confidence rule and numerical allowances.

The rerun collected 540 pairs and 36 allocation profiles with identical bundle hashes. All renderer and mounted-cell counts matched again. The same rule classified 107 of 216 timing comparisons as inconclusive, including 23 JS, 62 rendered and 22 usable comparisons. At keyed 30k/12, the p95 JS config synchronization was 19.0 ms for A and 11.6 ms for B. The paired 95% interval was [−28.3, 2.4] ms against an allowance of 0.58 ms. The diagnostic isolates tab switching as an insufficient explanation. It does not establish a cause for the remaining variance. The gate uses the approved allowances in both runs.

| Protocol | Raw observations and CDP profiles | Paired p50/p95 with intervals |
| --- | --- | --- |
| Full local A/A | [Seed 1701 raw JSON compressed](performance/evidence/community-editing/calibration-1701.json.gz) | [Seed 1701 summary](performance/evidence/community-editing/summary-1701.json) |
| Shared-renderer diagnostic A/A | [Seed 1702 raw JSON compressed](performance/evidence/community-editing/calibration-1702.json.gz) | [Seed 1702 summary](performance/evidence/community-editing/summary-1702.json) |

In the detached control worktree, run `pnpm install --frozen-lockfile` and `pnpm --filter @tipolox/litgrid-web... build`. Run the commands below serially from the implementation worktree. The summarizer writes the full results before returning an unsuccessful gate status. The committed summarizer reproduced the original summary byte for byte.

```powershell
node scripts/performance/editing-calibration.mjs ../community-editing-baseline .private/community-editing/calibration-1701.json 1701
node scripts/performance/summarize-editing-calibration.mjs .private/community-editing/calibration-1701.json .private/community-editing/summary-1701.json
node scripts/performance/editing-calibration.mjs ../community-editing-baseline .private/community-editing/calibration-1702.json 1702 --shared-renderer
node scripts/performance/summarize-editing-calibration.mjs .private/community-editing/calibration-1702.json .private/community-editing/summary-1702.json
```

The runs use warmed local fixed-height workloads. They do not qualify cold startup, variable geometry, transformed or external datasets, full adapter timing, or an editing candidate. The two-frame proxy is separate from hardware input or a captured compositor paint. CDP allocation counts are sampled estimates. Initial frozen installation was denied when pnpm attempted to create the project symlink in its shared store. Frozen installation completed in both worktrees with the approved execution mode.

## Checkpoint disposition

| Checkpoint | Result |
| --- | --- |
| 0 · Reproducible timing calibration | **NO-GO**. The complete run and independent diagnostic exceed the approved A/A noise allowances. |
| 1 · E1 controller and Web host | Gated by Checkpoint 0. |
| 2 · E2 editors and synchronous validation | Gated by E1 qualification. |
| 3 · Consolidated candidate qualification | Gated by E1 and E2. |

The draft is available for architectural review of the calibration evidence. Progression to E1 and Batch 2 is **NO-GO** on these results. Controller semantics, frozen data ownership, publication and recovery races, actual editor focus and virtualization, and candidate performance remain unqualified.

### Revised development disposition

After independent review of `eff9cd50bdfaf868c43cfc0ba7a6ec477da1b765`, the founder authorized implementation of E1 and E2 on this draft branch while timing calibration remains inconclusive. The original A/A results and NO-GO remain the numerical qualification record. Progression from E1 to E2 requires functional, compatibility, isolation and structural performance acceptance. A reproducible material candidate regression also stops draft progression. Numerical qualification at the approved budgets remains a merge gate, and merge requires independent architect review and founder authorization. [Verify](https://github.com/tipolox/litgrid/actions/runs/46761050087) · [Candidate artifact qualification](https://github.com/tipolox/litgrid/actions/runs/46761050055)

The preflight adds the calibration and summary runners, the Chromium pairing fixture, and the compile-only type fixture with packed-runner inclusion. Related work covers adapter reliability, keyed cold start, B1 refresh and future native hosts. [#27](https://github.com/tipolox/litgrid/issues/27) · [#43](https://github.com/tipolox/litgrid/issues/43) · [#62](https://github.com/tipolox/litgrid/issues/62) · [#4](https://github.com/tipolox/litgrid/issues/4)

### E1 development checkpoint

The shared Core controller owns the inline buffer, immutable write admission, provisional 30-second dispatch and 10-second publication deadlines, and up to 32 unresolved row guards per scope. The application owns rows and persistence. A receipt can settle only with the latest successful tagged adoption. Recovery uses the existing attempt to request fresh authority. Web owns the editor, keyed focus and viewport lifetime. Framework bindings apply scope before matching a marker to the exact committed input. The embedded Blazor bundle was rebuilt from the shared runtime.

Eleven deterministic transition tests passed. Chromium covered F2, double-click, Enter, Escape, Tab, Shift+Tab, IME, both virtual axes, delayed focus and A → B → A. Frozen application rows stayed unchanged. Disabled and opted-in idle mounted with 72 renderer calls each. Across 1,000 start/cancel cycles and ten scope retirements, zero extra renderer calls occurred and no retired host survived two forced collections. Real React, Vue and Angular bindings passed paired, unpaired, stale and scope-retirement checks. Source and packed declaration checks and 137 Blazor tests passed. [Chromium evidence](performance/evidence/community-editing/e1-inline-browser.json) · [Adapter evidence](performance/evidence/community-editing/e1-adapter-integration.json)

Early Chromium fixture loading timed out twice before the module was served directly. A later run found 54 extra renderer calls across F2/cancel when intermediate viewport focus reinitialized the cursor. Anchoring the keyed cell before editor focus eliminated the calls on rerun. The first NuGet restore was blocked by the sandbox network restriction and passed on the authorized retry.

E1 passed the revised development gate. Approved numerical qualification and progression to Batch 2 remain open.

### E2 development checkpoint

E2 adds text, number, checkbox, date and typed select editors to the same inline lifecycle. Numeric parsing consumes the entire input and accepts finite numbers. Date parsing validates the calendar directly. The controls keep invalid raw input available for correction. Required, range and length checks run before the synchronous cell and row validators. Validating a cross-field dependency uses the projected effective values and freezes detached snapshots. Invalid values, malformed results and validator exceptions prevent persistence.

Chromium passed all four E2 scenarios alongside the E1 regression cases. It verified labeled errors across suspension, numeric and calendar validation, cross-field rejection with zero writes, native checkbox keyboard handling, typed selections and read-only gating. In the geometry check, the editor was 34 px tall in a 36 px light-theme row and 54 px tall in a 56 px dark-theme row. [Combined Chromium evidence](performance/evidence/community-editing/e2-browser.json)

### Consolidated functional qualification

The runnable implementation checkpoints are E1 (`a2a93f99b7aced60138a05bcb0aadd58839bad28`) and E2 (`6924803591a03953195f3adc62532abfd78d97fc`). The measured implementation includes the sorted-focus and historical A3 fixture corrections at `beb8e3287b88bcec834d89e75df0776976a2ca62`. This checkpoint proved focus restoration when sorting moves the keyed neighbor outside the mounted window and when filtering removes the edited row. The historical A3 substitution now provides an inert editing lookup while exercising the original selection algorithm. [Final Chromium evidence](performance/evidence/community-editing/final-inline-browser.json)

| Check | Result |
| --- | --- |
| Frozen pnpm dependencies and package builds | Passed |
| JavaScript and .NET suites | 479 JavaScript tests and 137 Blazor tests passed |
| Source, packed and published declaration compatibility | Passed, including legacy refs, typed eligibility and detached validator contexts |
| Strict Angular and Vue templates | Passed |
| Shared Web and framework browser regression | Passed for 14 editing scenarios, React/Vue/Angular pairing, 12 existing framework lifecycle checks, Vue declarative workloads, column alignment, selection and external query |
| Blazor browser and packaged artifacts | Passed, with regenerated embedded JS and source map, managed recovery and remount coverage |
| B1 and A3 | Exact-head browser qualification passed. A3 also passed 750 local transitions and 50 external commits in the deterministic differential. |

The sorted-focus test initially failed when its target moved out of the mounted window. Focus now waits for keyed mounting and stays guarded by the current focus epoch. The earlier A3 run failed on Linux and Windows while compiling the pre-A3 selection module. The fixture correction preserves that module's measured selection path. The local selection browser command initially had no Vite server on port 5174 and passed when run against the documented harness. [Earlier A3 failure](https://github.com/tipolox/litgrid/actions/runs/47403701936) · [Corrected A3 run](https://github.com/tipolox/litgrid/actions/runs/47404539348)

All five workflows passed on `beb8e3287b88bcec834d89e75df0776976a2ca62`. [Verify](https://github.com/tipolox/litgrid/actions/runs/47404539305) · [Candidate artifacts](https://github.com/tipolox/litgrid/actions/runs/47404539522) · [A3](https://github.com/tipolox/litgrid/actions/runs/47404539348) · [B1](https://github.com/tipolox/litgrid/actions/runs/47404539028) · [External query](https://github.com/tipolox/litgrid/actions/runs/47404539332)

### Bounded calibration refinement

The refinement ran four fresh Chromium processes with a single visible measurement surface at a time, independent same-origin realms, balanced pair order and label crossover between processes. Eight warmups and one forced collection preceded each workload. The runner preserved frame offsets, frame intervals, heap and browser task counters. Confidence intervals resample browser processes first and contiguous five-pair blocks within each selected process. The machine remained on the Windows Balanced scheme. Node reported 2,096 MHz across the eight logical CPUs at each sample start, which does not establish per-operation frequency. No other local builds or tests ran during sampling.

The refined A/A control served byte-identical 123,598-byte bundles. Across 480 matched ordinary pairs, 107 of 144 comparisons passed and 37 remained inconclusive, with zero renderer-count differences. The benchmark-only 4 ms delay was detected for both key modes at p50 and p95. The keyed p95 estimate was 3.6 ms with a 95% interval of 1.5–4.4 ms against its 0.5 ms allowance. This measures the stated positive control. The original and refined A/A qualification results remain open.

[Protocol runner](../scripts/performance/editing-diagnostic.mjs) · [Statistics](../scripts/performance/summarize-editing-diagnostic.mjs) · [Refined A/A raw observations](performance/evidence/community-editing/refined-control.json.gz) · [Refined A/A summary](performance/evidence/community-editing/refined-control-summary.json)

### Exact-build A/B and lifecycle results

The A/B comparison used v1.3.0 `2ab7ee2b952f3e3c664b288ecad5912fc0739ad6` and candidate `beb8e3287b88bcec834d89e75df0776976a2ca62`. Both packages used the same frozen lockfile and production bundle settings. Baseline SHA-256 was `070915e55968b48f107ff7d6f71d5fcb62ec4865605893e59fdc2805cb11be02` at 123,598 bytes. Candidate SHA-256 was `2e971d7b0e7807eb96eb19838bc64904c851e5ba3874172e501488d0f298b8fb` at 158,654 bytes.

The runner collected 1,560 ordinary A/B pairs and 840 additional opted-in observations through 10k, 30k and 100k rows, 12 and 120 columns, both key modes, and a representative variable-height case. Ordinary enabled and disabled operations covered mount, data and config synchronization, selection, B1 refresh and both-axis scrolling. Editor operations timed start, cancel, explicit resume, validation and stage. Validation and application callback intervals were sampled separately. Untagged full data adoption was a separate model operation. The stage fixture used controlled rejection to measure the presentation path without authoritative recalculation. Tagged acceptance and sorted and filtered adoption were covered by the functional Chromium suite.

| Comparisons | PASS | FAIL | INCONCLUSIVE |
| --- | ---: | ---: | ---: |
| Non-editable A/B JS | 147 | 0 | 9 |
| Non-editable A/B rendered | 74 | 0 | 82 |
| Non-editable A/B usable proxy | 156 | 0 | 0 |
| Candidate editable idle vs disabled | 87 | 0 | 39 |
| Absolute p95 start, cancel, resume, stage and synchronous validation | 91 | 0 | 0 |

Renderer counts matched across all ordinary A/B pairs. Start, cancel, resume, validation and stage each invoked zero renderers in the measured presentation path. Validation and stage each invoked at most one synchronous validator. The unkeyed 10k/12 p95 rendered mount difference was +5.3 ms, with a 95% interval of −0.8 to +12.2 ms against a 1.0 ms allowance. It remains INCONCLUSIVE. Reported PASS values describe the sampled comparisons. Qualification remains open where calibration or individual comparisons are inconclusive.

A separate lifecycle check used the same hashed candidate bundle in three fresh Chromium sessions, 30 pairs each, with a 12-frame both-axis burst beginning from an editable idle grid or a mounted editor that then suspended. An interval above 25 ms was the missed-frame proxy at nominal 60 Hz. At 10k/12, both scroll budgets passed. At 100k/120, p95 frame deltas were −16.5, +16.5 and +16.5 ms, with missed-frame deltas of −2.8, +6.1 and +8.1 percentage points. Both wide-grid scroll gates remain INCONCLUSIVE because the sessions show material effects in opposite directions. Post-warmup retained JavaScript heap increased by at most 51,876 bytes across the tested 1,000-cycle samples after two forced collections. The separate Chromium disposal probe found zero retained editor hosts.

[A/B raw observations](performance/evidence/community-editing/candidate-performance.json.gz) · [A/B classifications](performance/evidence/community-editing/candidate-performance-summary.json) · [Frame and heap observations](performance/evidence/community-editing/lifecycle.json.gz)

Build both worktrees with their frozen lockfile before running the commands. Use a single active performance process and record the power scheme in `LITGRID_POWER_SCHEME`.

```powershell
node scripts/performance/editing-diagnostic.mjs ../community-editing-baseline .private/community-editing/refined-control.json
node scripts/performance/summarize-editing-diagnostic.mjs .private/community-editing/refined-control.json .private/community-editing/refined-control-summary.json
node scripts/performance/editing-diagnostic.mjs ../community-editing-baseline .private/community-editing/candidate-performance.json .
node scripts/performance/summarize-editing-diagnostic.mjs .private/community-editing/candidate-performance.json .private/community-editing/candidate-performance-summary.json
node scripts/performance/editing-lifecycle-qualification.mjs .private/community-editing/lifecycle.json
```

The refined protocol covers warmed Chromium timings on this Windows host. Cold startup and numerical workloads under active sort/filter/search remain unqualified. Usable latency uses a two-frame proxy. The accessibility qualification covers the Chromium keyboard and DOM relationships. Firefox, WebKit, and assistive technology remain unqualified. The embedded Blazor runtime passed qualification with its existing managed inputs. A managed editing API and production Blazor token/data handoff remain outside Batch 1.

### Review disposition

**GO for independent architectural review. NO-GO for merge or Batch 2.** E1 and E2 passed the revised development gates. The approved numerical merge gate remains open, including the wide-grid scrolling results. The final draft preserves all original calibration measurements.

- Review ownership, scope retirement, callback reentry, latest-tag publication and explicit row-guard recovery.
- Review native control keys, keyed focus after authoritative adoption, suspension and disposal.
- Review zero disabled-path and unrelated presentation renderer work, heap evidence, and the timed cases that remain inconclusive.
- Verify legacy declarations, real adapter pairing and the embedded Blazor bundle at the same source revision.
- Record independent architect and founder disposition for numerical qualification before considering merge.

## Batch 1-R1 · Correctness hardening and qualification

The review started from `1355b8c5d4886c9532cb2fc7d79fc37e2519631b` on draft PR #74. GitHub and the local worktree agreed on the reviewed head and the approved implementation base `7bbcb8fc369404cf00055b363d161cdc5e93a534`. All original and refined pre-R1 evidence is retained. The numerical budgets and original NO-GO remain in force.

| Finding | Disposition |
| --- | --- |
| R1-01 · Admission | Corrected. The saving notification is a provisional reservation. Admission linearizes after that notification and the final liveness, reachability, authority, schema and configuration checks, immediately before invoking the captured callback. Equivalent options with the same callbacks and rule dependencies preserve the draft and the reservation. A semantic change before admission stops dispatch and preserves the draft when its scope remains live. An admitted write retains the captured persistence and reconciliation callbacks. |
| R1-02 · Publication and recovery | Corrected. Scope retirement invalidates all attempt capabilities, including callbacks in progress. Reconciliation timeout releases its single-flight reservation before notifying recovery. Restored schema requires a fresh compatible publication. Recovering an older guarded row leaves unrelated drafts and guards intact. Canonical values are captured once and malformed entries stay in recovery. |
| R1-03 · Native keyboard | Corrected. Plain Enter and Escape belong to the native picker. Ctrl/Command+Enter saves and Ctrl/Command+Delete cancels the grid edit. Tab and Shift+Tab retain grid navigation when the picker passes the event through. The Chromium and Firefox fixtures cover popup keys, the nullable picker, errors and busy behavior. Chromium also covers IME and focus restoration. |
| R1-04 · Sparse navigation | Corrected synchronous blocking. The search walks only potentially editable columns in current displayed order and yields after a roughly 4 ms slice. A changed view, authority, schema or focus intent cancels the old search. There is no idle scan or per-cell index. Arbitrary predicates still require one call for each candidate considered. |
| R1-05 · Suspended presentation | Corrected. The preview binds to its mounted cell, adopted row, renderer and display position. Both-axis recycling disposes the old host. Same-reference full refresh and immutable row replacement invalidate the preview. Targeted presentation stages invoke only the edited-cell renderer when a preview is required. |
| R1-06 · Bundle | Investigated. Size and static module contribution measurements are below. |
| R1-07 · Wide scrolling | Investigated and optimized. Rechecks and action-panel work now follow relevant state and view changes. The independent timing disposition is below. |

Before the fix, a validator that called configure with different rules or callbacks could return successfully and dispatch the earlier policy. A saving-event consumer could also replace persistence before the earlier callback ran. The added deterministic matrix reproduced eight failures on the reviewed controller. It also exercises data and schema reentry, callback freezing after dispatch, a scope change during persistence or reconciliation, late completion, overlapping recovery and abandonment, contradictory rejection, malformed receipts, guarded-row capacity and isolation between guarded rows. [Controller tests](../packages/grid-core/src/features/editing/controller.test.ts)

The application still owns writes and authoritative inputs. The approved recovery API reuses the save token so an application may publish a fresh authoritative reload. The application must check the reconciliation signal before publishing after a timeout or abandonment. The same token cannot identify whether a late application-side dataset was loaded by one cancelled callback or by an independent authorized reload. The grid ignores the retired callback's reported outcome and never resends an accepted write.

Before the preview correction, the cache could keep the same proposed value and mounted cell while the renderer's authoritative row changed. The Chromium fixture stages a rejected proposal with an expensive renderer, returns from both axes and changes the renderer's row context with both same-reference and immutable adoption. Both changes now repaint just that proposed-value preview in addition to the normal authoritative render. Its trace records row, column, value and index across recovery, abandonment, scope retirement and disposal.

The first full local Vitest run timed out in the existing 30k/120 Blazor virtualization test under concurrent load. A Windows package rebuild also collided with a concurrent pack operation, which left the first Web archive incomplete. Both checks were repeated serially. The first Blazor browser attempt failed to bind port 5186. The local Firefox content page crashed in the restricted launch, and the authorized retry passed. WebKit is absent and assistive-technology coverage remains unqualified.

### Regression and structural evidence

Correctness commit `a2367c210022c53605fcdd5c6402de38ffcc4792` covers admission, recovery and picker keys. Corrected production source `fd77fb5d5095cb8a690620ecea04e1524cbb9451` adds yielding navigation and isolates suspended presentation. File-level changes and the final evidence commit are identified in PR #74.

The serial local suite passed all 497 JavaScript tests, including 48 editing controller or validation tests, and 137 Blazor tests. Source, packed and published declarations, `typecheck:all`, and strict Angular and Vue templates passed. Chromium passed 17 editing scenarios, Firefox passed six targeted scenarios, and the React, Vue and Angular pairing probes passed. Existing external-query and alternate-port Blazor browser regressions passed. A second Blazor build reproduced its embedded JS and source map byte for byte. The first expensive-renderer run observed pending initial Lit work in the start sample. The corrected fixture establishes a settled viewport before counting presentation operations. [Chromium](performance/evidence/community-editing/r1-chromium-final.json) · [Firefox](performance/evidence/community-editing/r1-firefox-retry.json) · [Adapter pairing](performance/evidence/community-editing/r1-adapters.json)

All five exact-source GitHub Actions workflows passed, including candidate artifact qualification and A3/B1. [Verify](https://github.com/tipolox/litgrid/actions/runs/47476793979) · [Candidate artifacts](https://github.com/tipolox/litgrid/actions/runs/47476793924) · [A3](https://github.com/tipolox/litgrid/actions/runs/47476793926) · [B1](https://github.com/tipolox/litgrid/actions/runs/47476793955) · [External query](https://github.com/tipolox/litgrid/actions/runs/47476793941)

### R1-04 · Sparse navigation

The 100k-row, 120-column fixture enables one column with predicates for the first row only, the last row only, or both endpoints. It also exercises filtered 50-row pages in both directions. The first four cases still make 99,999 predicate calls when finding or ruling out a distant eligible cell. The longest initial synchronous call dropped from 279.7 ms to 4.9 ms in the bounded local probes. Completed searches took up to 84.1 ms after yielding. Trusted Tab and Shift+Tab reached the correct far keyed endpoint in 128.0 ms and 135.7 ms, including the two-frame usable proxy. Filtered-page probes considered 49 candidates, and trusted focus took 45.8 and 54.2 ms. These are diagnostic observations. Total latency is still noticeable when opaque predicates require a long search and the grid must resolve the neighbor against the applicable view. [Before](performance/evidence/community-editing/r1-sparse-before.json) · [Corrected](performance/evidence/community-editing/r1-sparse-final.json)

### R1-06 · Exact bundle size and tree shaking

| Exact production Web bundle | Minified bytes | Gzip bytes | Brotli bytes |
| --- | ---: | ---: | ---: |
| v1.3.0 `2ab7ee2b952f3e3c664b288ecad5912fc0739ad6` | 123,598 | 31,477 | 27,438 |
| Reviewed Batch 1 source `beb8e3287b88bcec834d89e75df0776976a2ca62` | 158,654 | — | — |
| R1 `fd77fb5d5095cb8a690620ecea04e1524cbb9451` | 162,000 | 43,271 | 37,726 |
| Increase from v1.3.0 | 38,402 | 11,794 | 10,288 |

Rolldown's pre-minification rendered-length estimates identify the main contributors. DataGrid contributes about 120.6 KB overall, with about 27.0 KB from the editing controller, 18.0 KB from the host, 8.2 KB from validation and 2.4 KB from the built-in controls. These figures are module estimates before chunk minification and compression. A registration-only entry retained the controller and host. Explicitly using the capability probe added 147 minified bytes. A Core-only factory entry emitted 17,820 minified bytes and tree-shook the editing controller and validator exports, retaining a small amount of shared module initialization. The lockfile and third-party runtime dependencies are unchanged. The low-risk probes found little removable export overhead. The static shared host and controller remain the main contributors. [Bundle probe](performance/evidence/community-editing/r1-bundle-probe.json)

### R1-07 · Wide both-axis scroll

The source-level profile at the correctness commit ran 12 eligibility rechecks during a 12-frame burst with an already-suspended buffer. The corrected candidate runs zero in that state and at most one when an editor transitions into suspension. The instrumented view recorded 3,060 consumer renderer calls for each comparable mode. The editor was disposed at step 1 in all profiled active bursts. The action panel incurred four DOM mutations on transition and zero in the already-suspended bursts. Suppressing only its layout in separate diagnostic runs reduced observed layout passes from 16 to 14 in each of three active bursts, including preparation and restoration. The full timing runs kept the panel enabled. Neither steady-state profile mounted a preview on the offscreen edited cell. Frame offset, layout, host timings, renderer counts and long-task observations are in the raw record.

| 100k rows and 120 columns | p95 frame budget, +2 ms | Missed-frame budget, +2 pp |
| --- | --- | --- |
| Byte-identical editable idle A/A | PASS | INCONCLUSIVE |
| Active editor at start vs editable idle | PASS | INCONCLUSIVE |
| Already suspended vs editable idle | PASS | INCONCLUSIVE |

The three independently launched Chromium sessions used 30 balanced pairs per mode, with identical scroll positions and a 12-frame burst. A/A missed-frame differences ranged from −1.4 to +3.1 percentage points, with a clustered 95% interval from −3.7 to +5.0 percentage points. The corresponding intervals were −4.8 to +4.4 for active and −2.9 to +5.8 for suspended. Neither interval qualifies the +2-point budget. This records a source-supported reduction in redundant work and leaves wide-grid missed-frame qualification open. It does not establish a hardware cause. [Before the performance correction](performance/evidence/community-editing/r1-lifecycle-before.json) · [Paired raw observations](performance/evidence/community-editing/r1-lifecycle.json.gz)

### Corrected exact-build A/B disposition

The candidate and v1.3.0 used the same frozen lockfile, Vite production settings and isolated local execution. Three sessions covered 540 ordinary A/B pairs, 270 cold-document pairs and 270 editable observations. Warm paths include active sort, filter, search and subsequent authoritative data replacement. Cold measurements use a fresh document with module caching disabled in the running Chromium process. The cold rendered clock includes module readiness and the first checked Lit render. The cold JS clock measures synchronous adoption after setup. The usable clock is the two-frame proxy. [Raw timings and artifact hashes](performance/evidence/community-editing/r1-candidate.json.gz) · [All comparison classifications](performance/evidence/community-editing/r1-candidate-summary.json)

| Comparison group | PASS | FAIL | INCONCLUSIVE |
| --- | ---: | ---: | ---: |
| Warm ordinary JS | 84 | 0 | 36 |
| Warm ordinary rendered | 50 | 1 | 69 |
| Warm ordinary usable proxy | 119 | 0 | 1 |
| Cold document | 7 | 1 | 10 |
| Editable idle vs disabled | 35 | 0 | 19 |
| Absolute editing p95 | 39 | 0 | 0 |

The active-transform subset of the warm rows has 83 PASS, 0 FAIL and 61 INCONCLUSIVE. Ordinary and cold paired renderer counts matched. Start, cancel, resume, validation and stage invoked zero renderers. The two failures are reported below.

| Workload | Baseline | R1 | R1 minus baseline · paired 95% interval | Allowance |
| --- | ---: | ---: | ---: | ---: |
| Warm unkeyed mount at 30k/12, rendered p95 | 18.4 ms | 27.6 ms | +9.2 ms · +2.5 to +13.8 ms | 0.92 ms |
| Cold unkeyed mount at 10k/12, rendered p50 | 13.8 ms | 15.8 ms | +2.0 ms · +1.1 to +2.5 ms | 0.69 ms |

Each failure exceeded its allowance in all three sessions. Warm synchronous adoption p95 for the failed case was 0.3 ms on both builds. Cold module-ready p50 increased from 7.0 to 8.6 ms in the failed cold case. That timing includes local transfer and module evaluation. These phase measurements narrow the failure without attributing it solely to the bundle size or the host. The historical positive control established detection of its injected 4 ms delay. It did not qualify the smaller budgets.

**GO for independent review. NO-GO for merge.** The bounded R1 cycle ends with two consistent rendered-mount failures and unresolved comparisons, including wide-grid missed frames. Retake qualification on a dedicated reference machine with a fixed 60 Hz display, recorded browser and scheduler versions, thermal and CPU-frequency telemetry, and no concurrent jobs. Predeclare balanced sessions and sample counts. Measure byte-identical controls for cold and warm mount, active transforms and wide idle/suspended scrolling before the exact A/B run. Keep module readiness, synchronous adoption, Lit completion, layout and frame presentation separate. Use the approved thresholds and retain every run.

## Batch 1-R2 · Isolate optional editing costs

Reviewed draft head `ca2fa44bd74e6c19f7704f41a088313a4d989f39` and `main` at `7bbcb8fc369404cf00055b363d161cdc5e93a534` were verified before changes. The exact v1.3.0 control is `2ab7ee2b952f3e3c664b288ecad5912fc0739ad6`. Pre-R1 source is `beb8e3287b88bcec834d89e75df0776976a2ca62`, and the reviewed R1 bundle comes from `fd77fb5d5095cb8a690620ecea04e1524cbb9451`. Its bytes match the reviewed draft head. The first R2 production trial is `fb13417c73c2f7bdf64c55496c992d341dbaa676`. Final measured source is `6c84232ec6051995a5af76065e4a92dc9f7515d2`. The final evidence commit leaves package source and embedded assets identical to the measured source. The original and R1 evidence was preserved.

### Checkpoint A · Confirmed costs and unsuccessful hypotheses

The diagnostic verifies the previously recorded production hashes for v1.3.0, pre-R1 and R1. It measures the two disputed workloads under matched inputs and checks the first cell, mounted-cell count and renderer count. It also runs three disabled-only ablations, omitting the five initialized editing fields, editing CSS, or the inline-host module. The four blocks in each of two independent sessions are directional diagnostics. They are separate from the timed qualification and have no PASS or FAIL disposition. The first setup was blocked by linked-worktree ownership checks. A follow-up hit the old emitted-field regex. Exact hashes and emitted-code assertions were verified after those setup corrections.

| Diagnostic | Observation |
| --- | --- |
| Warm rendering | R1 rendered p95 was 42.4 ms versus 34.4 ms for the control in this small run. Per-session deltas were +8.0 and +12.1 ms. Removing the five field assignments reduced R1 p95 to 20.8 ms, with control-relative deltas of −15.9 and −0.1 ms. The trace still shows layout and scrollbar measurement dominating the mounted phase. A constructor-field ablation changes instance shape and does not isolate its scheduling impact. |
| Cold module | The traced loopback response body took 0.7 ms for v1.3.0 and 0.6 ms for R1. One trace recorded V8 background compilation at 5.4 ms for v1.3.0 and 9.3 ms for R1. Removing the host reduced that trace to 5.1 ms and shrank the minified bundle by 30,115 bytes. The disabled-only host ablation still showed a +2.4 ms pooled cold rendered estimate versus v1.3.0. Static module work is a measurable contributor. These single traces do not account for the entire rendered regression. |
| CSS and registration | Removing editing CSS moved the cold rendered estimate by −3.1 ms versus R1, but the warm estimate worsened. Registration was 0.1–0.2 ms in the fresh-document traces and 0.4–0.5 ms in the fresh-process probes. Shadow-root and stylesheet initialization was about 1 ms in the traced fresh-document builds. The result supports removing unused style work from the default path. It does not establish that the CSS alone caused both regressions. |
| Core and synchronous adoption | The traced warm R1 adoption took 0.1 ms. The separate instrumented Core initialization probe measured 0.7 ms inside 2.8 ms of construction. There was no consistent adoption signal warranting a Core algorithm change. |
| Layout, usable frames and allocations | The sampled first-update path includes two calls to scrollbar measurement plus spacer geometry reads. In the R1 warm trace, the two scrollbar calls totaled 10.6 ms and the trace counted three layout operations. Heap deltas were about 927 KB for warm R1 versus 961 KB for warm v1.3.0. A minor collection appeared in the field-omission trace, so the allocation observations do not isolate a persistent R1 difference. Raw render scheduling, usable-frame proxy and trace events are available. |

The separate fresh-process probes report browser launch, module readiness and the first usable frame independently. They are diagnostic single observations per exact production build. The cold qualification instead starts a fresh document with a no-store module inside a running browser process. [Diagnostic raw observations](performance/evidence/community-editing/r2-diagnostics.json) · [Phase and trace summary](performance/evidence/community-editing/r2-diagnostics-summary.json) · [Example cold R1 trace](performance/evidence/community-editing/r2-trace-candidate-cold.json.gz)

### Checkpoint B · Production changes and bundle

Editing bookkeeping is allocated when valid editing options are set. Disabled instances retain the ordinary mount and data paths, with no editing controller or host and no editing stylesheet. The host attaches editor styles only when mounting the first editor or recovery controls and removes them on retirement. The existing post-render hook measures scrollbar width without the duplicate first-render call. Same-reference adoption, scope retirement, recovery, public declarations and the shared adapter architecture retain their contracts. The Core lookup and framework input synchronization were inspected and left in place. The registration-only Web build retains the static inline-host dependency.

| Exact production entry | Minified bytes | Gzip bytes | Brotli bytes |
| --- | ---: | ---: | ---: |
| v1.3.0 | 123,598 | 31,477 | 27,438 |
| Pre-R1 | 158,654 | 42,132 | 36,769 |
| R1 | 162,000 | 43,271 | 37,726 |
| First R2 trial | 162,445 | 43,484 | 37,964 |
| Final R2 | 162,461 | 43,492 | 37,976 |

Final R2 added 461 minified bytes relative to R1. The improvement is runtime isolation of setup and styles. The complete editing feature stays in the static bundle.

**Architecture option for review.** If cold mount fails on a stable reference machine, prototype an explicit editing entry point alongside the existing registration entry. Test a consumer with the baseline registration alone and a consumer that statically enables editing before mounting. Keep synchronous editing after registration and preserve a compatible current entry during rollout. JavaScript wrapper users would need one shared activation path and clear initialization ordering. The registration-only and editing-enabled package variants would require declaration, strict template and clean packed-consumer qualification. Blazor would need a deliberate embedded-asset choice and token/data pairing coverage for its managed bridge. An asynchronous import instead would add readiness and failure behavior for F2, controlled publication and interop. It would require separate architecture approval. The disabled-only host ablation indicates approximately 30 KB of minified code is attached to the shared registration graph. It is an upper-bound diagnostic, since that variant cannot edit.

### Checkpoints C and D · Qualification disposition

The first targeted run executed 30 block pairs per workload in each of three fresh Chromium processes. Each block ran two byte-identical v1.3.0 labels and the exact R2 bundle. Label order rotated and reversed with session and workload crossover. Warm runs preloaded the module and reused prepared rows. Cold runs used fresh documents and a no-store module. The summary uses 2,000 paired process-and-block bootstrap draws. Rendered timing used first Lit completion and asserted the first cell. Mounted-cell and renderer counts matched across every block. None of the timed observations used the trace instrumentation.

| Failed R1 gate | R1 baseline → candidate | First R2 baseline → candidate | R2 A/B delta and 95% interval | R2 result |
| --- | ---: | ---: | --- | --- |
| Warm unkeyed 30k/12 rendered p95 | 18.4 → 27.6 ms | 25.9 → 24.7 ms | −1.2 ms [−13.2, +8.6] | INCONCLUSIVE |
| Cold unkeyed 10k/12 rendered p50 | 13.8 → 15.8 ms | 16.7 → 17.5 ms | +0.8 ms [−0.4, +2.7] | INCONCLUSIVE |

The approved relative/absolute formula is unchanged. The contemporaneous A/B allowances are 1.30 ms warm and 0.835 ms cold. Both classifications remain inconclusive using the original R1 workload allowances of 0.92 and 0.69 ms. The result therefore does not depend on the measured baseline shifting. The byte-identical control intervals were [−9.9, +17.3] ms warm and [−1.2, +2.0] ms cold for the primary comparisons. Across both controls there were 13 PASS, zero FAIL and 11 INCONCLUSIVE budgeted comparisons. Uncertainty covers warm rendered p50/p95, cold rendered p50/p95, cold usable p95 and candidate cold JS p95. Module readiness is diagnostic. [Targeted raw observations](performance/evidence/community-editing/r2-targeted.json) · [All targeted comparisons](performance/evidence/community-editing/r2-targeted-summary.json)

The first R2 production bundle also ran the three-session fixed 100k/120 both-axis lifecycle probe. P95 frame differences passed for the byte-identical control, active editor and already-suspended state. Missed-frame intervals remained inconclusive in all three modes. The A/A interval was −5.4 to +5.5 percentage points, versus the approved ±2-point A/A noise band. The active interval was −5.8 to +4.5 points and the suspended interval was −6.8 to +3.1 points. The separate retained-heap project ran 1,000 editor cycles per sample with two forced collections. The largest increase was 69,660 bytes and the retained-heap gate passed. Chromium scenarios found zero extra renderer calls for start/cancel and zero detached editor hosts after collection. [Wide-scroll evidence](performance/evidence/community-editing/r2-wide-lifecycle.json.gz) · [Heap and lifecycle evidence](performance/evidence/community-editing/r2-disposal.json.gz) · [Chromium functional and structural evidence](performance/evidence/community-editing/r2-chromium.json)

The full numerical matrix was not repeated on this machine. Its byte-identical controls cannot resolve the mount and wide missed-frame allowances. Data/config synchronization, active transforms, editable idle and the full absolute editor timing matrix remain unqualified at R2. The R1 numbers remain historical evidence. A stable reference machine was unavailable in this environment.

### Reference-machine execution

Use a dedicated machine with fixed 60 Hz, the pinned Node/pnpm/Chromium toolchain, a quiet system, and recorded frequency, power and thermal state. Run the commands serially with no other builds, tests or browser workloads. Verify hashes, run the mount A/A and A/B first, and preserve every session. If the controls distinguish the budgets, run the full warmed matrix and the cold/transform supplement. Use the approved intervals and budgets and preserve module readiness, synchronous adoption, Lit completion and usable-frame proxy separately.

```powershell
pnpm install --frozen-lockfile
pnpm --filter '@tipolox/litgrid-web...' build
node scripts/performance/editing-r2-mount.mjs qualify ../community-editing-baseline . .private/community-editing/r2-reference-mount.json
node scripts/performance/summarize-editing-r2-mount.mjs .private/community-editing/r2-reference-mount.json .private/community-editing/r2-reference-mount-summary.json
node scripts/performance/editing-diagnostic.mjs ../community-editing-baseline .private/community-editing/r2-reference-full.json .
node scripts/performance/editing-diagnostic.mjs ../community-editing-baseline .private/community-editing/r2-reference-cold-transforms.json . --r1
node scripts/performance/summarize-editing-diagnostic.mjs .private/community-editing/r2-reference-full.json .private/community-editing/r2-reference-full-summary.json
node scripts/performance/summarize-editing-diagnostic.mjs .private/community-editing/r2-reference-cold-transforms.json .private/community-editing/r2-reference-cold-transforms-summary.json
node scripts/performance/editing-r1-lifecycle.mjs .private/community-editing/r2-reference-scroll.json
node scripts/performance/editing-lifecycle-qualification.mjs .private/community-editing/r2-reference-disposal.json
```

Prepare the detached v1.3.0 comparison worktree at the SHA above with the same frozen-install and Web build commands before running the reference commands from the R2 worktree.

### Final measured source and regression results

The first production correction removed a method that appears in the emitted public `DataGrid` declaration. The compatibility correction restores `firstUpdated(): void` and keeps geometry measurement in `updated()`. The emitted signature was verified. This changed the production artifact, so both targeted protocols were run once on the new bytes and the earlier results were retained.

| Final-source comparison | Baseline → candidate | Paired 95% interval | Result |
| --- | ---: | --- | --- |
| Warm 30k/12 unkeyed rendered p95, A/B | 30.4 → 25.4 ms | [−9.5, +0.1] ms | PASS for the sampled A/B comparison |
| Cold 10k/12 unkeyed rendered p50, A/B | 17.8 → 19.2 ms | [−1.7, +3.4] ms | INCONCLUSIVE |
| Warm rendered p95, byte-identical A/A | 30.4 → 26.2 ms | [−10.5, +6.0] ms | INCONCLUSIVE |
| Cold rendered p50, byte-identical A/A | 17.8 → 18.4 ms | [−2.4, +1.8] ms | INCONCLUSIVE |

The final targeted run had 15 PASS, zero FAIL and nine INCONCLUSIVE comparisons. The warm A/B PASS is unchanged at the historical 0.92 ms allowance. Its A/A control still prevents a warm merge qualification claim. Other unresolved comparisons include warm rendered p50, cold rendered p95, the cold A/A usable p95, and candidate cold synchronous p95. Renderer and mounted-cell counts still matched.

The final 100k/120 lifecycle run was INCONCLUSIVE for p95 under idle A/A, active, and suspended conditions. A/A itself showed a full-frame difference in one session. The active and A/A missed-frame budgets remained inconclusive. The suspended missed-frame comparison passed numerically, with a 95% interval of −9.3 to +1.1 percentage points, while its A/A control remained inconclusive. Keep the entire wide-grid merge gate open. [Final targeted raw](performance/evidence/community-editing/r2-final-targeted.json) · [Final targeted summary](performance/evidence/community-editing/r2-final-targeted-summary.json) · [Final wide-scroll evidence](performance/evidence/community-editing/r2-final-wide.json.gz)

On final production source `6c84232ec6051995a5af76065e4a92dc9f7515d2`, Verify passed all 497 JS and 137 Blazor tests, source and packed contracts, published declarations, strict Vue/Angular templates and its browser regressions. A3, B1, external-query, and candidate artifact qualification also passed. The local serial suite was interrupted after exact-source Verify completed so the final timing run could execute in isolation. The separate Blazor embedded JS and source map reproduced byte for byte. The first local adapter run timed out during Vite fixture startup. The final-source rerun passed React, Vue and Angular pairing and 18 Chromium editing scenarios. WebKit is absent on the current machine. [Verify](https://github.com/tipolox/litgrid/actions/runs/47554303214) · [Candidate artifact qualification](https://github.com/tipolox/litgrid/actions/runs/47554303287) · [A3](https://github.com/tipolox/litgrid/actions/runs/47554303389) · [B1](https://github.com/tipolox/litgrid/actions/runs/47554303283) · [External query](https://github.com/tipolox/litgrid/actions/runs/47554303268) · [Final Chromium scenarios](performance/evidence/community-editing/r2-final-chromium.json) · [Final adapter pairing](performance/evidence/community-editing/r2-final-adapters.json)

The final Firefox run passed six targeted editing scenarios in the same launch mode used for R1. Assistive-technology coverage was outside the local run. [Final Firefox scenarios](performance/evidence/community-editing/r2-final-firefox.json)

**GO for independent review. NO-GO for merge.** The earlier rendered failures did not reproduce as FAIL in the bounded R2 runs. Both primary A/A controls and the wide-grid controls still leave numerical qualification unresolved. The reference-machine plan above specifies the next measurement environment.

## Batch 1 final lifecycle check

Verified main `7bbcb8fc369404cf00055b363d161cdc5e93a534` and draft PR #74 at reviewed head `1351d1a4b97e784a2630ff206e38e128877027fc` before the correction. All five workflows had passed on the reviewed head. The final tested package source and embedded assets are at `f5c311a06bbcbb2caeaf016aa2ecc561ab8f2a97`. See the draft for the final evidence commit and its exact-head CI status. [Draft PR #74](https://github.com/tipolox/litgrid/pull/74)

### Reproduction and correction

With A rows adopted, switch `editing.scopeKey` to B, disable editing, then enable B before assigning B rows. The reviewed build returned an editing handle on the old rows because disabling discarded the pending-data flag. Chromium reproduced the bypass. The corrected grid retains only the existing lightweight bookkeeping while a new scope needs authoritative data. Disabling immediately retires the handle and host. An in-flight adoption started before retirement cannot satisfy the new generation. Refresh can recalculate the previous source while the guard is pending. Explicit data assignment in the current generation establishes authority, including when it arrives with editing disabled. The grid releases unused bookkeeping once the guard is satisfied. Grids that never opt in still allocate no editing state, controller or host. There are no new per-cell operations or public API requirements. The application still coordinates the scope and its dataset. [Browser reproduction](performance/evidence/community-editing/final-lifecycle-before-browser.json) · [Web lifecycle tests](../packages/grid-web/src/components/DataGrid.editingLifecycle.test.ts)

### Regression evidence

- Chromium passed 19 scenarios. The new case covers the pending B guard, F2 while blocked, bare refresh, disable/re-enable during a synchronous `selection-change` callback, a retired handle, and starting with fresh B data. Earlier A → B → A coverage still rejects stale publication and callbacks. Structural checks cover opted-out renderer parity, targeted renderer isolation, lazy styles and editor disposal. Firefox passed six targeted native-editor scenarios. [Chromium observations](performance/evidence/community-editing/final-lifecycle-chromium.json) · [Firefox observations](performance/evidence/community-editing/final-lifecycle-firefox.json)
- The focused Vitest run passed 48 Core editing tests. Local Web jsdom workers encountered startup timeouts after attempting both worker modes and the CI-pinned Node version. Exact-head Verify tracks the full JS suite, including the four new deterministic lifecycle cases.
- The affected package build and all 137 managed Blazor tests passed. The embedded Blazor rebuild matched byte-for-byte. SHA-256 for `litgrid-blazor.js` is `5bd11075a2e344b06231de2da8574f0ff51f76d33fa3d102b75fc71717464e4f` and for its source map is `2d9bf273cecbf027189cf945049ac60547b05484bf1c0cdc81fd90a9f1bf74a7`.

**GO for focused architectural review. NO-GO for merge.** Earlier rendered-mount failures did not reproduce as FAIL in the bounded R2 run. Mount control uncertainty, wide-grid frame and missed-frame uncertainty, and the unqualified full final matrix remain open. The reference-machine gate and existing thresholds stand. This check added functional and structural evidence only. Preserve the historical R2 results and run the reference-machine protocol against the final source before merge.

The proposed Batch 2 baseline is the final reviewed head of draft PR #74. The stacked PR would target `feat/community-editing-foundation`. Branch creation awaits explicit founder authorization, and E3/E4 implementation awaits the orchestrator’s approved assignment. [Batch 2 implementation plan](community-editing-batch-2-plan.md)
