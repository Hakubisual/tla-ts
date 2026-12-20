# Final report

The tla-ts-ideal run on the Hakubisual/tla-ts fork, from upstream `e637a8ba9` to `main` at `582fedd6`. The baseline is in `BASELINE.md`. Raw measurements are in `~/work/tla-ts-ideal-artifacts/`.

## Outcome

Every one of the 66 issues filed from the audit is closed. 23 pull requests merged, each with the full CI suite green. The fork removes 452 lines of source net, two correctness bugs in TypeScript module loading, one rare state-dropping race in parallel typed workers, all of the verified unused exports, and the only runtime import cycle. Model checking on the three benchmark specs is unchanged within noise. Three targeted hot paths run 17% to 42% fewer instructions.

## Before and after

Both sides were measured with the same script, `measure.ts`, on this host.

| Measure                                  |                Baseline `e637a8ba9` |                    Final `582fedd6` |                        Change |
| ---------------------------------------- | ----------------------------------: | ----------------------------------: | ----------------------------: |
| Source lines in `packages/tla-ts/src`    |                             474,106 |                             473,654 |                          -452 |
| Source files                             |                                 724 |                                 727 | +3 (3 single-purpose modules) |
| Type errors                              |                                   0 |                                   0 |                             0 |
| Lint warnings                            |                               3,531 |                               3,497 |                           -34 |
| knip unused exports                      |                                 107 |                                   8 |                           -99 |
| knip unused exported types               |                                  45 |                                  43 |                            -2 |
| Runtime import cycles                    |                                   1 |                                   0 |                            -1 |
| Import cycles counting type-only imports |                                 384 |                                 386 |                            +2 |
| Functions with complexity over 20        |                                 828 |                                 827 |                            -1 |
| Functions with complexity over 50        |                                 172 |                                 171 |                            -1 |
| Test files passing in CI                 |                                 190 |                                 191 |                            +1 |
| Tests passing in CI                      |                    19,086 of 19,225 |                    19,096 of 19,235 |                           +10 |
| Conformance cases passing                |                    75,631 of 75,631 |                    75,631 of 75,631 |                             0 |
| Self-check sample, 61 files              | 15 pass, 1 fault, 34 stop, 11 error | 15 pass, 1 fault, 34 stop, 11 error |                             0 |

The remaining knip entries are false positives the dead-code audit confirmed: names that generated code reaches through `new Function`, dynamic imports, and React fixture dependencies. The two extra type-only cycles come from `import type` in the new `accepted-compiled-spec.ts`; they vanish at runtime, and madge enumerates such cycles as DFS paths, so one changed edge reshuffles the count.

### Model checking

User-space instructions from `perf stat` on `node dist/cli.js -fp 0 -seed 0 <Spec>.tla`, both builds made the same way in separate worktrees, 11 pairs in alternating order. Run-to-run spread on one build is about 30%, so only the paired median is reported as a change.

| Spec                      | Distinct states | Baseline median |  Final median | Paired median change |
| ------------------------- | --------------: | --------------: | ------------: | -------------------: |
| `benchmarks/commit`       |         282,251 |   2,972,981,586 | 2,996,292,499 |               +0.24% |
| `benchmarks/queue`        |          44,044 |   1,687,147,634 | 1,676,544,359 |               -1.63% |
| `benchmarks/philosophers` |         128,889 |   2,270,782,919 | 2,287,192,629 |               +0.83% |

State counts and output are identical on all three. A first comparison against the baseline build in the main checkout showed +1.9% on `commit`; the same commit rebuilt in a worktree showed +4.0% against that build, so the gap came from build location and run order, not code.

### Targeted hot paths

Measured in each pull request with at least 9 interleaved runs per side on a model that exercises the path.

| Pull request | Path                                          | Instructions before |    After | Change |
| ------------ | --------------------------------------------- | ------------------: | -------: | -----: |
| #73          | Unsorted record literals                      |             3,833 M |  2,545 M | -33.6% |
| #74          | Linear key search                             |             9,290 M |  5,387 M | -42.0% |
| #80          | Typed-tier power sets                         |             2,294 M |  1,899 M | -17.2% |
| #87          | Generated typed-tier source                   |            13,476 B | 10,709 B | -20.5% |
| #89          | Module metadata key hashes                    |                 130 |       65 |   -50% |
| #77          | Code the CLI launcher loads before the worker |            50,136 B |    794 B | -98.4% |

## Correctness fixes

- #71: a typed worker could skip a successor whose hash's high word is 0 while the coordinator was half-way through writing the same slot, so its invariant went unchecked. A test drives the generated and generic workers with a partial slot.
- #70: a comment between `import` and `(` hid a dynamic import from the dependency collection, so the imported module was left out of the compiled model.
- #72: two caches of module resolution outlived a load, so a later compile in the same process could check stale files and report success for a model that violates an invariant.

## Pull requests

23 pull requests merged into `main`, each with the full CI run green (unit, slow, conformance in 12 shards), `dori verify-pr` passing, and a merge pinned to the reviewed head.

| PR                                                  | Title                                                                           | Merge      |
| --------------------------------------------------- | ------------------------------------------------------------------------------- | ---------- |
| [#65](https://github.com/Hakubisual/tla-ts/pull/65) | refactor(spec): remove unused exports and declarations                          | `299205ff` |
| [#66](https://github.com/Hakubisual/tla-ts/pull/66) | refactor(typed-tier): keep runtime helpers local                                | `c064f1b6` |
| [#67](https://github.com/Hakubisual/tla-ts/pull/67) | refactor(core): keep file-local names unexported                                | `6badfff8` |
| [#68](https://github.com/Hakubisual/tla-ts/pull/68) | refactor(prover): remove unused declarations                                    | `4c9fa7ab` |
| [#69](https://github.com/Hakubisual/tla-ts/pull/69) | refactor: remove unused parameters, exports and helpers                         | `2ff9cc9b` |
| [#70](https://github.com/Hakubisual/tla-ts/pull/70) | fix(typescript): collect dynamic imports separated from parentheses by comments | `dabc74f0` |
| [#71](https://github.com/Hakubisual/tla-ts/pull/71) | fix(checker): skip partial coordinator hashes in typed workers                  | `25135e7d` |
| [#72](https://github.com/Hakubisual/tla-ts/pull/72) | fix(typescript): resolve relative package imports on each load                  | `077818a2` |
| [#73](https://github.com/Hakubisual/tla-ts/pull/73) | refactor(evaluator): write record fields directly into sorted slots             | `ee660ae7` |
| [#74](https://github.com/Hakubisual/tla-ts/pull/74) | refactor(values): scan linear keys without capturing callbacks                  | `bae816c7` |
| [#75](https://github.com/Hakubisual/tla-ts/pull/75) | refactor(typescript): remove unused DOM lookup and locale re-exports            | `ff097ecd` |
| [#76](https://github.com/Hakubisual/tla-ts/pull/76) | refactor(dependencies): return only the failure flag on graph replay            | `055f9d35` |
| [#77](https://github.com/Hakubisual/tla-ts/pull/77) | refactor(cli): isolate program input detection before worker startup            | `24e4b71a` |
| [#78](https://github.com/Hakubisual/tla-ts/pull/78) | refactor(checker): scan definitions for declaration order                       | `1ac12d87` |
| [#79](https://github.com/Hakubisual/tla-ts/pull/79) | refactor(checker): remove the unused table index flag from FastEmitContext      | `09d251ab` |
| [#80](https://github.com/Hakubisual/tla-ts/pull/80) | refactor(checker): fill typed power sets directly                               | `e0d28fb3` |
| [#81](https://github.com/Hakubisual/tla-ts/pull/81) | refactor(typescript): share read span collection in compactCode                 | `4dabe8fa` |
| [#83](https://github.com/Hakubisual/tla-ts/pull/83) | docs: record the tla-ts-ideal baseline                                          | `ff418ced` |
| [#85](https://github.com/Hakubisual/tla-ts/pull/85) | refactor(typescript): reuse the unfiltered specifier map                        | `51777448` |
| [#86](https://github.com/Hakubisual/tla-ts/pull/86) | refactor(typescript): share the source position range check                     | `8f95b869` |
| [#87](https://github.com/Hakubisual/tla-ts/pull/87) | refactor(typed-tier): generate emitters only inside Next factories              | `a3d5e103` |
| [#88](https://github.com/Hakubisual/tla-ts/pull/88) | refactor(compile): break the TypeScript spec import cycle                       | `a14f83a4` |
| [#89](https://github.com/Hakubisual/tla-ts/pull/89) | refactor(typescript): reuse the module metadata key                             | `582fedd6` |

## Issues

66 issues were filed and all are closed: 57 by a merged pull request, 9 on evidence without a code change.

| Issue      | Finding                                                 | Why it closed without a change                                                                        |
| ---------- | ------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| #4, #7, #8 | Per-edge allocations in the general search (C2, C5, C7) | Implemented and measured with 9 interleaved runs per side; no change beyond run-to-run noise          |
| #9, #10    | Native crossing callbacks and worker encoding (C8, C9)  | Same, within noise (-0.08%, +0.09%)                                                                   |
| #16        | Graph-codec template and maker caches (C11)             | Removing them cost 14.3% more instructions on repeated graphs                                         |
| #19        | Intl code-unit caches (F6)                              | Removing them cost 2.4% more instructions on long strings                                             |
| #23        | README help flag (F10)                                  | `docs/cli.md` already documents `-h` and `-help`; AGENTS.md allows README edits only in Development   |
| #82        | Self-check fault in `instantiate` (S1)                  | Every checker path checks the binder first; 123 rules with a non-binding argument all reject normally |

## What review caught

- The gate review of #72 found a second stale cross-load resolution cache in `typescript/program.ts`. With only the first cache removed, a warm compile still reported success for a model that a fresh process reports as violating `bounded`. #72 now removes both, with a test that fails without the fix.
- CI's `check` job caught formatting in #66, #67 and #69 before merge.
- `dori verify-pr` caught commits made through the GitHub API under the account's own email; #83 was rebuilt under the repository identity.

## Residual items

- `accepted-compiled-spec.ts` keeps an identity-keyed WeakMap at module level. It proves that a compiled spec came from `compile()`, which object state cannot do, so the `no-module-state` rule is satisfied by isolating it in one module rather than by removing it.
- Lint warnings come mostly from cosmetic rules (`id-length`, `no-abbreviations`). The repository enforces them only on changed lines through `pnpm lint:changed`, and AGENTS.md asks to skip cosmetic rewrites, so they were reduced only where code changed.
- Type-only import cycles remain in the Z3, Zenon and Isabelle ports, which AGENTS.md requires to mirror upstream structure. They vanish at runtime.

## Ideal-state gate

- All 66 issues are closed and no pull request is open.
- The full CI suite passes on `main` `582fedd6` (run 50667961838), with conformance unchanged at 100%.
- No verified unused export remains, and there are no runtime import cycles.
- The added source lines carry no new comments, type assertions, non-null assertions or `any`; the one directive in the diff moved with its code.
- Diminishing returns: the last measured candidates (#4, #7, #8, #9, #10, #16, #19) changed nothing beyond noise or cost instructions, and the three benchmark specs no longer move between rounds.
