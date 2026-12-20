import { subscribe, unsubscribe } from "node:diagnostics_channel";
import { join } from "node:path";
import { Worker } from "node:worker_threads";
import { expect, it } from "vite-plus/test";
import {
  createChunkExpander,
  type TypedChunk,
  type TypedWorkerProgram,
} from "../../src/typed-tier-runtime";
import type { TypedWorkerMessage } from "../../src/typed-tier-workers";

const DIST = join(import.meta.dirname, "../../dist/index.js");
const tlaTs: typeof import("../../src") = await import(DIST);

const getWorkerProgram = async (config: string) => {
  let program: TypedWorkerProgram | undefined;
  const observeWorker = (event: unknown) => {
    if (
      !event ||
      typeof event !== "object" ||
      !("worker" in event) ||
      !(event.worker instanceof Worker)
    )
      return;
    const worker = event.worker;
    const postMessage = worker.postMessage;
    worker.postMessage = (message: TypedWorkerMessage, transferList) => {
      worker.postMessage = postMessage;
      worker.postMessage(message, transferList);
      if (message.kind === "program") program = message.program;
    };
  };
  subscribe("worker_threads", observeWorker);
  try {
    await tlaTs.check({
      source: String.raw`---- MODULE PartialSlot ----
EXTENDS Naturals
VARIABLES x, y
Init == x \in 1..2048 /\ y = 0
Next == x = 2048 /\ x' = 1224958050 /\ y' = 1814965801
Positive == x > 0
Bounded == x <= 2048
====`,
      config: `INIT Init\nNEXT Next\nCHECK_DEADLOCK FALSE\n${config}`,
      workers: 2,
    });
  } finally {
    unsubscribe("worker_threads", observeWorker);
  }
  if (!program) throw new Error("The checker did not send a typed worker program");
  return program;
};

it.each(["generated", "generic"])(
  "the %s worker checks a successor once despite a partial coordinator slot",
  async (mode) => {
    const chunk: TypedChunk = {
      kind: "chunk",
      first: 2047,
      count: 1,
      depth: 1,
      bytes: new Uint8Array(new SharedArrayBuffer(8)),
    };
    new Int32Array(chunk.bytes.buffer).set([2048, 0]);
    const coordHashes = new Int32Array(new SharedArrayBuffer(16));
    coordHashes[2] = 1;
    const partial = { ...chunk, coordHashes, coordMask: 1 };
    const constraint = mode === "generic" ? "\nCONSTRAINT Positive" : "";
    const passing = await getWorkerProgram(`INVARIANT Positive${constraint}`);
    const failing = await getWorkerProgram(`INVARIANT Bounded${constraint}`);
    const reference = createChunkExpander(passing).expand(chunk);
    expect([...reference.records.subarray(3, 7)]).toEqual([1, 8, 1, 0]);
    expect(createChunkExpander(failing).expand(chunk).isFailed).toBe(true);

    const worker = createChunkExpander(passing);
    expect({
      sent: worker.expand(partial).records[3],
      repeated: worker.expand(partial).records[3],
      isFailed: createChunkExpander(failing).expand(partial).isFailed,
    }).toEqual({ sent: 1, repeated: 0, isFailed: true });
  },
);
