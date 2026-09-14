# Backend runtime crash diagnosis

> Subsequent execution is owned by [the final acceptance plan](tanstack_final_acceptance_plan.md). This file preserves historical captures; old process/session references are not current availability claims.

## Observed evidence

- 2026-09-14 02:11:27 kernel: monolith tokio worker invalid opcode, process exit 132.
- 2026-09-14 02:36:43 kernel: monolith tokio worker segfault at 0x1e; 6620 no longer listening.
- No matching apport dump. Current shell core limit is zero; GDB exists and ptrace_scope is 1.
- No proven root cause. Do not infer instruction incompatibility, business-code bug, or hardware failure from the signal alone.

## Authorized diagnostic steps

1. Verify executable timestamp, target process and recent kernel evidence → retain exact signals and times without credentials.
2. Start only the stopped StackLoom backend under GDB with existing configuration → health 200; on fatal signal capture threads/backtraces without argument/local-variable values. Do not change system-wide core/ptrace settings.
3. Exercise a bounded read-only application flow → correlate any crash with stack and request phase. Do not create users/tenants or change passwords, permissions, migrations, or CPU flags.
4. If reproducible, trace the implicated owner and propose the smallest evidence-backed fix; if not reproduced, report exact observation window and keep root cause unresolved. No speculative dependency upgrades or successful-health-as-fix claims.
5. Record remaining process state and results; stage only task-owned diagnostic documentation or justified fixes, no commit/deploy.

## Diagnostic result

- GDB started the existing stopped backend without recompilation or config changes. Tool session: 50939. Inferior stdout/stderr redirected to /dev/null to avoid credential-bearing application debug logs. GDB frame arguments/entry values disabled; fatal stop prints all thread stacks (8 frames each). No core file containing process memory is generated.
- Debugged backend /ping returned 200. Existing opt-in live Web/H5 test passed in 23.7 seconds, including real menu/history navigation, cross-client bearer denial, independent refresh/logout and protected-page access after logout. No SIGILL/SIGSEGV during this bounded run; this is not long-duration stability evidence.
- Host metadata: x86_64 Intel Core i9-14900KF, microcode 0x12f, BIOS 1603 dated 2023-12-04. Historical Git apport report records signal 7 on 2026-09-12. These facts alone do not establish hardware instability or a firmware fix; no host settings changed.
- Offline address-to-symbol mapping without a complete crash stack is insufficient to identify a caller/root cause. Do not attribute failure to Rust string routines, the session-isolation change, or CPU compatibility based on this evidence.
- Initial disposition was to keep session 50939 running for fatal-signal capture. It subsequently stopped on SIGILL and exited; the earlier successful smoke test did not establish stability.

## Subsequent fatal-signal captures

- Session 50939 captured SIGILL in `core::str::pattern::MultiCharEqSearcher::next<IsWhitespace>`; the all-thread output was truncated, so it did not establish the crashing thread's complete caller chain.
- Session 21209 independently reproduced SIGILL at runtime address `0x00005555575418ff`. The focused stack establishes `sysinfo::unix::linux::process::refresh_procs` → `_get_process_data` → `parse_stat_file` (`process.rs:922`) → `Vec::extend` → `split_whitespace` → the string searcher. This identifies the crashing path, not the underlying cause.
- Installed sysinfo is 0.33.1. Its parser validates UTF-8 before splitting. The owning monitor calls `System::new_all` and periodic `refresh_all`, while consuming only the current process's CPU/memory metrics. Narrowing process collection is a possible separate optimization, not yet a proven crash fix.
- Session 21209 exited after capture; port 6620 was confirmed empty. Session 97795 now runs the unchanged backend under GDB, additionally capturing code bytes and instructions around the next fatal program counter. Arguments and locals remain suppressed; no core dump or host configuration change.
- No business-code edits. Root cause remains unresolved. Next: compare live fault instructions with executable code, then choose an evidence-backed repair. Do not infer CPU incompatibility or blame the dependency solely from its presence in the stack.

## Single-worker diagnostic comparison

- Session 97795 subsequently captured SIGSEGV at unsymbolized address `0x00007fff03bf5ed0`; frames 0–10 were unsymbolized/invalid-looking, followed by the same string-split frames. This is consistent with a damaged control-flow/stack state, but does not identify whether software undefined behavior, generated code, or hardware caused it. The debugger exited; the preceding health 200 is no longer a running-service claim.
- Started session 41019 with only the process-local environment override `RAYON_NUM_THREADS=1`, the same binary and GDB argument suppression. No source/config file changes. This is a diagnostic concurrency comparison, not a permanent tuning recommendation or a proven repair. A short crash-free interval cannot establish causality or stability.
- Next action: capture any fatal signal from session 41019 and compare with the multi-worker failures. If it remains running, report the actual observation interval before drawing conclusions; do not label reduced concurrency as fixed.

## Isolated reproduction plan

1. Add an explicitly invoked `infra-system` example using the installed sysinfo dependency only at runtime. It must not initialize app configuration, database, Redis, sessions or workers. Keep source in the real repository, not a temporary worktree.
2. Run a bounded 60-sample process scan with the current all-process refresh path, then the current-PID-only CPU/memory refresh path. Use the same binary/dependencies and record exit status/sample completion. Limit samples to 250 ms intervals; this is reproduction, not a production performance benchmark.
3. If the isolated scan crashes, capture its stack separately from the serving backend. If it does not, do not treat that as clearing the dependency or proving a fix. Preserve the running single-worker backend comparison and report its actual uptime.
4. No production collector changes until evidence supports the repair. Verify example compilation/execution and whitespace; no unrelated builds or frontend regression reruns.

### Isolated reproduction findings

- The initial synchronous main-thread probe passed 60 all-process samples (about 4,500–4,600 tracked process/task entries) and 60 current-PID samples (exactly one tracked entry). A host-visible all-process repeat also passed. These are bounded passes, not stability proof.
- Updated the probe to match the collector's Tokio spawned-task context. It still initializes no application configuration, database, Redis, auth or business jobs.
- The Tokio all-process probe exited 139 (SIGSEGV) after printing sample 40 and before sample 50 in session 82676. Its chained current-PID command therefore did not run. This independently reproduces a native failure without the application's login/database/business flows.
- Started focused GDB capture for the isolated all-process probe (24088), and a separate current-PID Tokio probe (54243). Keep each result separate; do not infer current-PID success from the aborted chained command.

## Narrow mitigation and acceptance

- GDB repeat 24088 completed all 60 samples normally; GDB itself returned 1 because post-exit register/stack commands had no live inferior. This is not another application failure. Current-PID Tokio probe 54243 completed 60 samples, always one process, exit 0.
- Change only the monitor's System refresh selection: preserve complete CPU and memory refresh; refresh CPU/memory for the current PID only. Resolve the PID once. If unavailable, preserve zero process metrics without falling back to all-process scanning. Preserve snapshot fields, frequency, disk/network/temperature/power code and one-second cadence.
- Use one private refresh helper at initialization and each tick. Add focused checks for current-PID-only process tracking, system CPU/memory data and the unavailable-PID path. Do not alter existing unrelated collector tests.
- This removes unnecessary detail parsing on the demonstrated failing path; it is a mitigation, not proof of the underlying native-corruption cause. sysinfo 0.33.1 still enumerates process/task directories before filtering. No dependency upgrade, database change or permanent Rayon environment override.
- Verify focused tests and compilation, then restart only the task-owned backend with default Rayon configuration under diagnostic capture. Verify /ping and a bounded observation interval; clearly report that duration, not permanent stability.

### Mitigation verification

- Changed only `infra-system/src/monitor/collector.rs` production code; the example is explicitly invoked diagnostic code. Current-PID selection, unavailable-PID behavior and actual background snapshot publication are covered by three new focused tests; the existing initialization test remains unchanged. All four collector tests passed.
- `cargo build --offline -p app` and `cargo build --offline --bin monolith` passed. Existing warnings: unused local neocrates patch and apalis-redis future incompatibility. No dependency versions changed.
- Whitespace and example formatting checks passed. Collector rustfmt reports two pre-existing formatting differences in untouched RAPL code; preserve those unrelated lines. New import formatting matches rustfmt.
- The old single-Rayon-worker backend ran 514 seconds without a captured fatal signal, then was intentionally stopped with SIGTERM after verifying PID 3802992 owned port 6620. Its SIGTERM debugger output is not a spontaneous crash.
- Started the rebuilt backend in GDB session 42312 with `RAYON_NUM_THREADS` explicitly unset. Listener PID 4020085; initial /ping 200. This restores default multi-thread behavior, without any permanent environment/config edit.
- Reuse the existing live Web/H5 session/menu regression against the approved API destination after restarting the backend. This checks affected service continuity; it does not establish indefinite native-process stability.
- Post-restart live regression passed in 22.8 seconds: Web/H5 login, real menu/history navigation without document reload, wrong-client bearer denial, independent refresh/logout and protected-page rejection after logout. Web UI `http://admindev.ooiai.com` with configured Desktop Chrome viewport; H5 `http://h5dev.ooiai.com`, 390×844 touch viewport; both UI hosts mapped locally, credential-bearing API requests limited to `https://stackloom.digidoug.tech`. No business-data mutation or credential artifacts.
- At the first post-regression observation, PID 4020085 had run 77 seconds with 66 threads; GDB session 42312 had no fatal-signal output. Record a final health/uptime check before handoff. Underlying native corruption remains unresolved; do not claim permanent stability from this bounded validation.

### First mitigation failed; refine the boundary

- Session 42312 subsequently captured SIGSEGV in `crossbeam_epoch::internal::Local::pin`, through `crossbeam_deque::Stealer::steal` and `rayon_core::registry::WorkerThread::steal`. The backend exited and /ping returned connection failure. Current-PID filtering alone is therefore NOT a sufficient crash mitigation; the earlier 77-second observation and live test do not override this failure.
- Verified Cargo feature graph: infra-system is the sole sysinfo 0.33.1 consumer. Its default features are component/disk/network/system/user/multithread, where multithread enables Rayon. Installed source provides a sequential iterator path when multithread is absent.
- Disable only sysinfo's optional multithread feature, explicitly preserving all five other default capabilities and the same version. Retain current-PID detail selection to keep sequential work bounded. Do not globally limit Rayon/Tokio or remove Rayon from unrelated image/other dependencies.
- Acceptance: Cargo feature graph has no sysinfo multithread; all collector tests and the executable build pass; bounded all/current probes complete without the optional parallel path; restart the stopped backend with no Rayon environment override and check live continuity plus at least three minutes of observation. This remains a scoped workaround for the captured native failure, not a claim that the underlying library/toolchain/hardware fault is identified.

### Sequential sysinfo verification

- Feature graph confirms sysinfo retains component/disk/network/system/user and no longer enables multithread. Cargo.lock changed only sysinfo's optional Rayon edge; package versions unchanged. Reverse Rayon graph still includes image/imageproc/lopdf/neocrates and other original consumers.
- All four collector tests passed with this final feature set. Rebuilt monolith and process_scan_probe successfully. Both all-process and current-PID Tokio probes completed 60 samples, exit 0 (session 20533); the current-PID table stayed at one entry.
- New diagnostic service: GDB 5160, inferior PID 4118616; Rayon override unset. Initial check: /ping 200, 34 threads, uptime 48 seconds. No fatal-signal capture at that point. Earlier session 42312 is a failed mitigation, not the currently running service.
- Final live Web/H5 regression passed in 23.7 seconds under the final feature set, including menu/history, independent refresh/logout and wrong-client denial. Same approved destinations and viewports as recorded above; no business-data mutation.
- Final observation: PID 4118616 remained alive for 207 seconds with 34 threads; /ping 200; GDB 5160 produced no fatal-signal output. Three-minute bounded observation satisfied. Keep this task-owned diagnostic service running; a future `make server` uses the same committed-to-disk code/config selection without an environment override, but still requires checking listener ownership.
- Outcome: scoped mitigation and reduced process-detail collection verified for this interval. Underlying native-corruption cause remains open, and other Rayon consumers were not stress-tested. If another fatal signal occurs, collect session 5160 before selecting another change; do not claim permanent stability or introduce broader single-thread settings automatically.
- Final changes are limited to the collector, its sysinfo feature selection, the resulting Cargo.lock dependency edge, the explicit diagnostic example, and this plan. No frontend production code, migrations, database schema, credentials, host settings or upstream source edits. No commit or deployment.
