# Baseline

Measured on the Hakubisual/tla-ts fork at upstream commit `e637a8ba9` (2026-12-20), Node 26.15.1, pnpm 10.12.1, Linux x64, AMD EPYC 7763 (12 cores), with other workloads present on the host. Raw outputs are in `~/work/tla-ts-ideal-artifacts/baseline/`.

## Size

| Package                | TypeScript files in `src` |   Lines |
| ---------------------- | ------------------------: | ------: |
| `packages/tla-ts`      |                       724 | 474,106 |
| `packages/website`     |                       133 |  14,396 |
| `packages/lint-plugin` |                        44 |   1,572 |

The largest `packages/tla-ts/src` areas are `prover` (203,634 lines), `typescript` (96,902), and `step-engine` (24,326).

## Build

| Measure                          |                             Value |
| -------------------------------- | --------------------------------: |
| `pnpm install --frozen-lockfile` |                               7 s |
| `pnpm build` wall time           |                            23.7 s |
| `pnpm build` peak memory         |                           1.12 GB |
| `packages/tla-ts/dist`           | 37 MB, 7.29 MB of top-level `.js` |

## Static analysis

| Tool                  | Command                                           | Result                                                                                                                                                 |
| --------------------- | ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| TypeScript            | `pnpm run typecheck:packages`                     | 0 errors, 12.4 s                                                                                                                                       |
| Formatter             | `pnpm run check`                                  | 2,317 files formatted                                                                                                                                  |
| Linter                | `pnpm exec vp lint`                               | 0 errors, 3,531 warnings in 1,491 files                                                                                                                |
| knip 5                | scoped to `packages/tla-ts`                       | 0 unused files, 107 unused exports, 45 unused exported types, 2 unused dev dependencies                                                                |
| knip 5                | repository root                                   | fails to load `packages/website/vite.config.ts`                                                                                                        |
| madge 8               | `--circular` from `src/index.ts` and `src/cli.ts` | 384 cycles counting type-only imports, most in `prover/smt/solver`; 1 runtime cycle (`compile.ts` and `typescript/spec/api.ts`) with `skipTypeImports` |
| Cyclomatic complexity | TypeScript compiler API, every function in `src`  | 32,991 functions, average 4.04; 2468 over 10, 828 over 20, 172 over 50                                                                                 |

Warnings by rule, top ten: `id-length` 1,745, `consistent-type-assertions` 341, `no-abbreviations` 319, `no-non-null-assertion` 265, `no-module-state` 185, `boolean-prefix` 169, `no-comments` 116, `no-caches` 89, `no-destructuring` 50, `prefer-bitsets` 33. `packages/tla-ts/src` holds 3,446 of them.

Most complex functions: `solveGraph` in `dependencies.ts:3946` (267), `createDefinitionFacts` in `dependencies.ts:1839` (263), `compactCode` in `typescript/spec/compile.ts:986` (227), `planModel` in `typescript/spec/model.ts:835` (203), `(anon)` in `sany/selectors.ts:171` (196), `linkModule` in `environment.ts:2841` (188).

## Model checking

`node --max-old-space-size=6144 dist/cli.js -fp 0 -seed 0 <Spec>.tla`, median of 5 runs, wall time including Node startup. Instructions are user-space instructions from `perf stat -e instructions:u` on one run.

| Spec                      | Distinct states | Median wall | Instructions | Task clock |
| ------------------------- | --------------: | ----------: | -----------: | ---------: |
| `benchmarks/queue`        |          44,044 |      473 ms |      1.683 G |     612 ms |
| `benchmarks/philosophers` |         128,889 |      562 ms |      2.226 G |     817 ms |
| `benchmarks/commit`       |         282,251 |      682 ms |      2.936 G |   1,014 ms |

Self time in a CPU profile of `benchmarks/commit` (877 ms sampled): generated step code `_emit` 22.4%, another generated function 9.3%, typed-tier search functions about 17%, module compilation (`compileSourceTextModule`) 6.1%, garbage collection 2.7%.

## TypeScript checking

| Command                           | Wall time |                                 Peak memory |
| --------------------------------- | --------: | ------------------------------------------: |
| `tla counter.ts` (README example) |    0.60 s |                                      184 MB |
| `tla --help`                      |    0.14 s | 74 MB, prints `unrecognized option: --help` |

## Tests

The full suite was taken from upstream's own CI run of `e637a8ba9` ([run 50643340004](https://github.com/aidenybai/tla-ts/actions/runs/50643340004)) instead of this host, which is shared and kept under a load cap. The fork runs the same `ci.yml` on every pull request.

| Measure                              |                                              Value |
| ------------------------------------ | -------------------------------------------------: |
| Test files                           |                                         190 passed |
| Tests                                |              19,086 passed of 19,225 (139 skipped) |
| Test jobs                            | 8, 2427 s of runner time, longest `test 2/2` 687 s |
| `typecheck` / `build` / `check` jobs |                                 51 s / 46 s / 23 s |

## Conformance

The conformance runner checks tla-ts output against recorded TLC, SANY and tlapm output, in 12 CI shards.

| Measure           |                          Value |
| ----------------- | -----------------------------: |
| Cases             | 75,631 of 75,631 pass (100.0%) |
| Shard runner time |    3943 s total, 441 s longest |

## Module loading

A CPU profile of `tla counter.ts` splits into the launcher thread, which waits, and the worker thread that compiles and checks. In the worker, 221 ms of 1,417 ms sampled (15.6%) is module compilation and linking, and 372 ms is inside the TypeScript compiler. The heaviest tla-ts chunks by self time are `search.js` 86 ms, `dependencies.js` 78 ms and `code-tree.js` 62 ms. Profiling slows the run; the unprofiled wall time is 0.60 s.

## Self-check

`self-check` runs tla-ts on its own source files. A full pass over 724 files at one file at a time did not fit the host's load cap, so the baseline uses a fixed sample: the sorted `src` TypeScript files, every 12th one, 61 files (`selfcheck-sample.txt`). It ran on two cores with two files at a time.

| Verdict                                              | Files |
| ---------------------------------------------------- | ----: |
| pass                                                 |    15 |
| stop (the spec is outside what the checker explores) |    34 |
| error                                                |    11 |
| fault                                                |     1 |

The fault comes from self-check calling the exported `instantiate` in `src/prover/zenon/check/terms.ts:68` on its own with a non-binding argument; every checker path checks the binder kind first, and all 123 checker rules reject such an argument normally, so it is not a defect (issue #82, closed). Of the errors, eight files exceed the spec size that fits Node's heap, one runs out of heap, one imports `node:crypto`, and `src/step-engine/native-values.ts` did not finish in 22 minutes and was stopped. The run took 2,054 s.
