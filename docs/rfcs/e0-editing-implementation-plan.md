# E0 — Implementation and qualification plan

**Status** · Proposed. E0 ends with a documentation-only draft PR. Implementation requires independent architectural review and founder approval. The release candidate is v1.4.0, subject to compatibility, accessibility and performance qualification. [Architecture RFC](e0-community-editing-architecture.md) · [API examples](e0-editing-api-examples.md)

## Milestones

### E1 — Core engine and keyed local inline editing

- **Scope and exclusions** · Build the lazy headless controller and shared Web host. Support one keyed cell, explicit text columns, string parse and basic local immutable commit handoff, cancel, keyed focus and viewport suspension. Wire authoritative observation through normal local adoption. Exercise same-reference application refresh as an existing input path. Exclude batch UI, general custom editor APIs, async validation, remote editing and release promotion.
- **Dependencies** · E0 approves ownership, API boundary, identity, focus model and quantitative test protocol. Consult #27 and the compatibility fix in #71. Establish adapter mount and publication timing constraints before freezing commands.
- **Acceptance and tests** · Use frozen application rows to prove ownership. Cover start, raw buffer changes, stage, cancel, duplicate commands, no-op, accepted/rejected publication in both callback/adoption orders, same-reference refresh, conflicting values, changed key/scope and detach. Chromium covers F2 and double-click, existing Enter/Space behavior, Enter/Escape/Tab directions, virtual suspension and focus fallback. Differential tests compare opted-out local/external behavior with v1.3.0. Compile a Web/React/Vue/Angular adapter contract spike and review the Blazor wire shape.
- **Performance gate** · Pass non-editable, idle, text start/cancel, single cell and vertical/horizontal scroll gates. Instrument visible row/cell renderer counts and disabled-path allocations.
- **Compatibility risk** · Legacy structural types, active-cell navigation, same-reference adoption, keyed-selection cost and composition/focus.
- **Deliverables** · One small Core/Web implementation PR, state-machine tests, baseline paired traces, and an adapter contract feasibility report. External and batch proposals remain reviewable.

### E2 — Built-in editors and synchronous validation

- **Scope and exclusions** · Finish text, number, checkbox, date and select, typed parsing, sync cell/row/cross-field rules, and accessible error state. Exclude async/network validation and the framework-native extension surface.
- **Dependencies** · E1 controller and shared editor-host interface.
- **Acceptance and tests** · Prove empty, null, zero, false, invalid numeric/date, select availability and keyboard-native behavior. Cross-field rules read effective values; include deterministic typing, initial focus, IME, errors after editor close and metadata-only updates. Add browser and assistive-technology smoke checks.
- **Performance gate** · Meet cell-stage and sync validation gates. Instrument validator and sibling renderer invocation counts.
- **Compatibility risk** · Legacy render/accessor behavior, type coercion, nested path handling, locale, native popup and screen reader differences.
- **Deliverables** · Editors, extensible synchronous rule pipeline, accessibly labelled errors and typed/browser coverage.

### E3 — Batch editing and external reconciliation

- **Scope and exclusions** · Explicit batch commands, multiple cells/rows, review summary, revert/discard, immutable snapshot, async persistence handoff, canonical publication and server conflict handling. Introduce external editing in a separate reviewable slice after local batch. Exclude asynchronous validator execution until E4.
- **Dependencies** · E1 transaction seam and E2 validation/context semantics. External slice also requires verified query/scope ordering, loaded-key lookup and a receipt review.
- **Acceptance and tests** · Transaction matrices cover mixed rows, one blocking error preventing dispatch, retry IDs, concurrent input, canonicalization, partial-service failure, changed columns/keys, matching and mismatching publications, scope invalidation and unknown write outcomes. Differential external tests exercise stale/duplicate request IDs, unknown totals, filters, page changes, unloaded keys, tenant A → B → A and off-page receipt handling. Pure-local tests exercise committed ordering/search while drafts are displayed.
- **Performance gate** · Meet 1k/10k draft memory, commit, discard and mixed visible/off-page benchmarks. Record application persist and local model adoption separately.
- **Compatibility risk** · Query intent and stale acceptance, remote identity uniqueness, pagination and selection preservation, save success with refresh failure, reentrant adapter publication.
- **Deliverables** · Local batch PR and external correctness PR, shared summary/actions, differential test harness and published persistence contract candidate.

### E4 — Asynchronous and server-originated validation

- **Scope and exclusions** · Async cell/row validators, pending indicators, cancellable work, stale-result rejection, integration of server issues and retry guidance. The application runs validators or service requests it explicitly provides and remains responsible for service authorization.
- **Dependencies** · E2 validation revisions and E3 commit/cancellation contract. A deterministic race harness can be prepared after E2.
- **Acceptance and tests** · Drive deferred promises out of order, abort-ignorant handlers, subsequent edits in the same/different rows, new data and schema revisions, invalid targets, scope and disposal, save while pending, and canonical success after a superseded validation. Show keyboard/screen-reader behavior without status chatter and retry after resolution.
- **Performance gate** · Meet async scheduler/settlement thresholds and concurrency limits. Count retained operations after rapid edits or cancellation.
- **Compatibility risk** · Unexpected promise rejections, lingering references, stale error announcements and saving a snapshot different from the validated snapshot.
- **Deliverables** · Async pipeline and typed contract, server issue routing, deterministic race fixtures and measured validation evidence.

### E5 — Custom editors and framework host extension

- **Scope and exclusions** · Publish the neutral factory, custom parsing/snapshots and focus/key/owned-popup behavior. Qualify framework-native editor hosting in separate small slices. General framework-native cell renderers remain in #4.
- **Dependencies** · E1 lifecycle, E2 editor semantics, E4 async contract for final export, and agreement with #4 on DOM ownership, app context and teardown. Prove React portal, Vue Teleport and Angular injector paths. Separately prove the Blazor JS editor registration and one bounded managed host.
- **Acceptance and tests** · Exactly-once disposal, factory exception cleanup, raw buffer pause/resume, composition, popup event ownership and no stale action after dispose. Verify React StrictMode, Vue app context, Angular injector and Blazor reattachment; document viable managed extension with a usage example.
- **Performance gate** · Same non-editable and idle budgets; at most one mounted host; custom host overhead bounded by its own measured fixture; zero retained instances after teardown/GC.
- **Compatibility risk** · Framework reconciliation, Shadow DOM focus, DOM ownership, interop latency and accidentally mounting editors during ordinary rendering.
- **Deliverables** · Neutral extension PR, small native-host PRs or documented dependency blockers with founder review, host ownership tests and benchmarks. A release claiming all five surfaces needs a qualified custom-editor route on each.

### E6 — Cross-framework integration and published consumers

- **Scope and exclusions** · Complete optional options/events/methods in all adapters and package declaration contracts, with counterpart behavior through the same engine. Exclude framework-specific state engines and release actions.
- **Dependencies** · Start declaration/interop fixtures with E1; final end-to-end matrix needs E3–E5. Adapter PRs can proceed in parallel once the corresponding controller contract is approved.
- **Acceptance and tests** · Run packed npm legacy and editing fixtures. Cover direct Web, React legacy refs/StrictMode, Vue buffered props/events, Angular strict templates, zone/zoneless and OnPush, Blazor WASM/Server bridge retry, dispose and embedded-bundle behavior. Confirm same externally visible transitions in all five.
- **Performance gate** · Pass baseline and idle paired gates per wrapper. Measure adapter scheduling, DOM readiness and usable latency separately, including Blazor interop and fixed loopback latency.
- **Compatibility risk** · Structural ref narrowing, generic typed column variance, declarative/object-column precedence, stale adapter refs, C# JSON casing and NuGet JS bundle drift.
- **Deliverables** · Adapter PRs, declaration snapshot diff, actual packed consumer evidence and interop parity report.

### E7 — Performance, accessibility and release qualification

- **Scope and exclusions** · Run final paired baselines, memory and browsers/assistive technology, then qualify candidate artifacts. Release execution requires separate authorization.
- **Dependencies** · Implementation and adapter qualification, calibrated candidate thresholds and browser/AT access. Documentation can be drafted in parallel.
- **Acceptance and tests** · Complete the matrix below on a versioned candidate against v1.3.0. Keep raw samples and exact commands, versions, SHAs and package checksums. Capture Firefox/WebKit and AT limitations as explicit dispositions.
- **Performance gate** · Every agreed row/column/workload budget passes or receives documented owner disposition based on reproducible evidence. Re-run any ambiguous pair with clean browsers and matching builds.
- **Compatibility risk** · Browser-specific focus/event sequencing, cold keyed allocation, slow machines, platform-dependent Blazor lifecycle and cross-package mismatch.
- **Deliverables** · Release decision, reproducible evidence, accessibility and compatibility sign-off, and package contents and embedded-bundle hashes.

### E8 — Documentation and interactive showcase

- **Scope and exclusions** · Write Community roadmap/release wording, five framework guides and an accessible playground covering inline, batch, validation and custom editors. Use a deterministic mock store with a failed-save and conflict path. No demonstration deployment without release approval.
- **Dependencies** · Start outlines once E0 is approved; examples depend on E6, and publication language on E7.
- **Acceptance and tests** · Compile examples against candidate packages and run accessible keyboard smoke checks, including save rejection, retry and discard. Review links, edition wording and accessibility with the release docs.
- **Performance gate** · Keep demo optional and run a representative interaction smoke. Production package benchmarks remain on minimal consumers.
- **Compatibility risk** · Docs drifting from approval and examples teaching implicit mutation, persistence or unbounded framework rendering.
- **Deliverables** · README/API/guide updates, interactive showcase source and reproducible consumer snippets.

E1 precedes E2 and the E3 local foundation. The external E3 slice and E4 pipeline can overlap once batch, publication and validation seams are stable. The E5 host prototype can start after E1 and #4 agreement; final host contract follows E2/E4. E6 fixtures start early; final E6 depends on E3–E5 and precedes final E7. E8 writing overlaps E6/E7 and its final qualification uses the approved candidate.

## Validation matrix

| Layer | Required cases and evidence |
| --- | --- |
| Core and transitions | Table-driven plus seeded state-machine tests against a simple reference model keyed by scope/row/column. Assert original/proposed snapshots, no writes to frozen base data, dirty counts, one editor, batch atomicity, deterministic commit/cancel/revert, all-rejected/stale/superseded outcomes and idempotent retries. Include `1` vs `'1'`, duplicate/invalid keys, change-back, deleted rows and equality edge cases. |
| Differential and v1.3.0 regression | Compare source/model and event sequences under no editing for selection, paging, transforms, B1 refresh, clipboard, keyboard, column controls/alignment, inference and geometry. Extend existing A3 differential/fuzz and B1 browser harnesses where relevant. Fixed seeds and replay journal. |
| TypeScript and published packages | `typecheck:all`, source contracts, emitted declaration check, npm pack clean consumers and strict Angular/Vue templates. Retain old user-written structural mocks, object/callback refs and export/assignment snapshots; add proposed edits as positive/negative fixtures. Run supported framework peer endpoints and .NET consumer builds from packed assets. |
| Direct Web and browsers | Chromium primary automation, Firefox and WebKit for keyboard, actual focus order, composed events, native editors, scroll/unmount and update timing where Playwright supports them. Real Safari and supported Windows browsers for representative smoke if available. Verify property assignment, event payloads and Shadow DOM focus from real user inputs. |
| React / Vue / Angular | React StrictMode double setup/cleanup and stale closures; concurrent/reordered publication; Vue `shallowRef`, batched watchers and declarative column precedence; Angular input order, OnPush, zone/zoneless, injector teardown and strict templates. No duplicate callbacks and no grid state created during framework render. |
| Blazor | Server and WASM, .NET supported versions, static versus interactive transition, JSON identity/value/cancellation, failed handoff/retry, disconnect/reconnect and async dispose. Build packed NuGet consumer and hash native embedded JS against the intended build; compare behavior with npm/Web. Keep shipped `DataRevision`, notification and `RefreshDataAsync` semantics. |
| Accessibility and virtualization | Use keyboard-only, NVDA/Firefox and VoiceOver/Safari where available, automated accessibility checks and manual announcement/focus review. Check F2, double-click, Enter/Escape/Tab/Shift+Tab, composition, native controls, pending states, summary reachability and focus restoration. Cover fixed/variable rows, both virtual axes, hidden/moved columns, overscan boundaries, high capped offsets and remount/disposal. |
| External and concurrency | Preserve request IDs, stale/terminal response handling, totals, loading/error and `refreshQuery` events. Test independent tenant and selection scopes, same-scope query navigation, unloaded/deleted keys, local mutable inputs, reordered responses, concurrent app writes and delayed publication. No old tenant payload or active actions on current grid. |
| Memory and performance | Warm/cold paired benchmarks, renderer/validator/editor counters, heap snapshots after dispose, browser workload traces and exact package identity. Include raw Chrome traces, a Firefox/WebKit lifecycle/performance smoke and reproducible test fixtures. |

Existing suites include [Core B1 refresh tests](../../packages/grid-core/src/core/rowRefresh.test.ts), [external query browser checks](../../scripts/external-query-browser-check.mjs), [B1 targeted browser runner](../../scripts/performance/b1-targeted-browser.mjs), [A3 differential fuzzer](../../scripts/performance/a3-production-fuzz.mjs), [Core benchmark](../../packages/grid-core/src/core/GridEngine.bench.ts), [benchmark inventory](../performance-benchmarks.md), and [keyed selection evidence](../performance/keyed-selection.md). Reuse existing versioned workloads where practical and preserve the baseline path.

## Proposed performance gates

Qualify production-built packages from exact baseline and candidate SHAs. Record machine/OS, browser/runtime versions, fixture seed, build flags, viewport dimensions, overscan, active transforms and editor type. Use at least three fresh browser sessions per comparison with 30 randomized or alternating pairs each. Include byte-identical A/A, per-run p50/p95, paired differences and confidence intervals; rerun noisy results. For a regression gate compare both p50 and p95 against absolute/relative allowances below. A materially noisy A/A means the result is inconclusive. Report cold startup separately from warm operation. Preserve historical #43 evidence and source-specific selection behavior. [Issue #43](https://github.com/tipolox/litgrid/issues/43)

Measure three clocks. **JS** times the engine/host synchronous work, including scheduling overhead. **Rendered** tracks from input or command through adapter handoff and completed Lit update with DOM assertions. **Usable** uses Event Timing/next paint where supported, or a documented two-frame proxy plus a trusted keyboard/focus assertion. Label proxies; do not treat microbenchmarks or a resolved Promise as a visible paint. Async measures include queue and settlement separately from the supplied wait time; record network and Blazor round-trip delays explicitly.

Use keyed and unkeyed read-only controls; editable local grids at 10k, 30k and 100k rows, with 12 columns and a 120-column wide workload, fixed and variable heights, and active sort/filter/search variants. Include external 20/100-row pages with known and unknown totals. Measure browser/Web across the full matrix and qualify representative stable workloads on all adapters. Include default and expensive consumer renderers to detect accidental sibling execution.

| Workload | Proposed gate on reference hardware |
| --- | --- |
| Non-editable mount, data/config synchronization, scrolling, selection and B1 | Candidate regression ≤ max(5%, 0.5 ms) for JS/rendered phase and ≤ max(5%, one 60 Hz frame) for usable phase. Zero editing controller/host allocation and zero extra renderer calls. Compare default and keyed startup independently. |
| Editable, idle | Against identical candidate with editing disabled, JS/rendered p95 overhead ≤ max(8%, 1 ms) and usable p95 overhead ≤ one frame. Zero per-cell editing state and zero validator or framework editor mounts. |
| Start, cancel and explicit resume | Text editor p95 JS ≤ 4 ms, rendered ≤ 16.7 ms, usable ≤ 50 ms for an already-mounted cell. Measure any required scroll separately. Live editor host count is at most one. |
| Individual stage, status and revert | p95 JS ≤ 4 ms, rendered ≤ 16.7 ms and usable ≤ 50 ms. No source array clone/global scan. No unrelated consumer renderer/validator calls in a presentation-only update. If publication needs transforms, measure that work against the baseline model-adoption path. |
| Sync and async validation | Sync framework overhead p95 ≤ 2 ms per dirty row (report callback time separately). Async p95 scheduling and settlement overhead each ≤ 4 ms excluding supplied delay; visible pending and settlement p95 ≤ 50 ms. Proposed cap of eight concurrent validator jobs per grid, with coalescing by effective target and zero stale writes. |
| 1k/10k dirty cells | Exercise clustered/wide and cross-row drafts, mounted/offscreen. Incremental stage p95 follows the cell budget as the batch grows. Snapshot and discard p95 JS ≤ 12 ms (1k) / 50 ms (10k); discard visible state usable ≤ 100 ms at 10k. Measured retained editing state ≤ 16 MiB at 10k simple scalar drafts. |
| Commit / authoritative adoption | Snapshot validation/dispatch and accepted receipt reconciliation p95 JS ≤ 16.7 ms each at 1k and ≤ 50 ms each at 10k, excluding app callbacks/validators and full model adoption. Participant render invalidation is coalesced. Report model recalculation against the existing full-adoption baseline, service latency, and usable feedback after each phase. |
| Scrolling with an active or suspended editor | At 60 Hz, p95 frame duration regression ≤ 2 ms against editable idle and dropped-frame rate increase ≤ 2 percentage points, under matched workloads. Zero invisible retained hosts, offscreen editor remounts or forced scroll during suspension. |
| Dispose and repeated mounting | In 1,000 start/cancel/suspend/remount cycles and ten scopes/disconnections, all editor instances disposed, zero old-scope callbacks applying, zero detached hosts/roots retained after disposal and two forced collections in the instrumented browser, and retained heap increase ≤ 1 MiB against post-warmup idle. Record outstanding validators and interop references. |

Measure candidate application-visible outcomes under 10k, 30k and 100k row datasets with the same scripts and baseline input. Collect both 60 Hz rates and machine-independent render/allocation counters. These numerical thresholds are review proposals and require calibration before E1. A fast baseline without keyed semantics cannot qualify the keyed path.

## E0 PR verification

Review the docs for internal links, API/example consistency, relative source anchors and Git whitespace. Confirm the diff contains exactly the three RFC files. Use the existing lockfile and run the applicable Verify workflow and contributing checks: TypeScript quality, source fixtures, JS regression suite, package build, packed and published declaration checks, strict Angular/Vue, existing browser checks, and Blazor build/test and browser recovery where the environment supports them. The path-scoped B1 workflow is supplementary; its existing runner can also be invoked against baseline runtime. Record exact results and limitations in the draft PR. [Contributing](../../CONTRIBUTING.md) · [Verify workflow](../../.github/workflows/verify.yml) · [B1 workflow](../../.github/workflows/b1-targeted-refresh.yml)

E0 verification covers the existing repository and proposal text. Editing implementation and its qualification belong to E1–E8. Begin E1 only after independent architectural review and founder approval of identity, ownership, publication and performance approach.
