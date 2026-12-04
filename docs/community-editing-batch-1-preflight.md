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
