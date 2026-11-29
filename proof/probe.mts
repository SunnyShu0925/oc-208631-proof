import { channel } from "node:diagnostics_channel";
// Runtime probe for issue #208631: runs the real diagnostic memory sampler
// inside a memory-limited cgroup v2 container and reports pressure decisions.
import { readFileSync } from "node:fs";
import { onInternalDiagnosticEvent } from "/oc/src/infra/diagnostic-events.ts";
import { createDiagnosticMemorySampler } from "/oc/src/logging/diagnostic-memory.ts";

const phase = process.argv[2] ?? "unknown";
const cg = (f: string) => {
  try {
    return readFileSync(`/sys/fs/cgroup/${f}`, "utf8").trim();
  } catch {
    return undefined;
  }
};
const stat = Object.fromEntries(
  (cg("memory.stat") ?? "")
    .split("\n")
    .map((l) => l.split(" "))
    .map(([k, v]) => [k, Number(v)]),
);

// Anonymous-memory control: hold a buffer larger than the 90% threshold.
let hold: Buffer | undefined;
if (phase === "anon-hot") {
  hold = Buffer.alloc(950 * 1024 * 1024);
  hold.fill(1);
}

const pressures: unknown[] = [];
onInternalDiagnosticEvent((e) => {
  if (e.type === "diagnostic.memory.pressure") {
    pressures.push({
      level: e.level,
      reason: e.reason,
      usedBytes: e.usedBytes,
      limitBytes: e.limitBytes,
      thresholdBytes: e.thresholdBytes,
    });
  }
});
let criticalChannelEvents = 0;
channel("openclaw.memory.critical").subscribe(() => {
  criticalChannelEvents += 1;
});

const sampler = createDiagnosticMemorySampler(() => true);
sampler.sampleMemory(false);
await new Promise((resolve) => setImmediate(resolve));

const rssAnon =
  Number(readFileSync("/proc/self/status", "utf8").match(/^RssAnon:\s+(\d+)/m)?.[1] ?? 0) * 1024;
console.log(
  JSON.stringify({
    phase,
    memoryMax: cg("memory.max"),
    memoryCurrent: cg("memory.current"),
    inactiveFile: stat.inactive_file,
    rssAnon,
    constrainedMemory: process.constrainedMemory(),
    availableMemory: process.availableMemory(),
    pressures,
    criticalChannelEvents,
    holdBytes: hold?.length ?? 0,
  }),
);
