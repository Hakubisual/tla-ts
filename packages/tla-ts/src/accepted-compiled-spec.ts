import type { CompileOptions } from "./compile";
import type { ProveOptions } from "./prover/prove";
import type { PreparedModule } from "./tlc/order";

const createCompiledSpecRegistry = () => {
  const acceptedCompiledSpecs = new WeakMap<
    readonly PreparedModule[],
    { readonly source: string; readonly config: string; readonly program: CompileOptions }
  >();

  const markAcceptedCompiledSpec = (
    preparedModules: readonly PreparedModule[],
    source: string,
    config: string,
    program: CompileOptions,
  ) => {
    acceptedCompiledSpecs.set(preparedModules, { source, config, program });
  };

  const isPreparedModules = (value: unknown): value is readonly PreparedModule[] =>
    Array.isArray(value);

  const getCompiledProgram = (spec: ProveOptions): CompileOptions | undefined => {
    if (!("preparedModules" in spec) || !isPreparedModules(spec.preparedModules)) return undefined;
    const accepted = acceptedCompiledSpecs.get(spec.preparedModules);
    return accepted?.source === spec.source ? accepted.program : undefined;
  };

  const isAcceptedCompiledSpec = (
    preparedModules: readonly PreparedModule[],
    source: unknown,
    config: unknown,
  ): boolean => {
    const accepted = acceptedCompiledSpecs.get(preparedModules);
    return accepted !== undefined && accepted.source === source && accepted.config === config;
  };

  return { markAcceptedCompiledSpec, getCompiledProgram, isAcceptedCompiledSpec };
};

export const compiledSpecs = createCompiledSpecRegistry();
