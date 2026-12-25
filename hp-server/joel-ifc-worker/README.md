# joel-ifc-worker

Runner of the `large_frag` jobs of `cf-jobs`: it asks for work, downloads the IFC, converts
it to .frag in a child process and uploads the result. One job at a time, no open ports.

Tests: `npm ci` in `runner/`, then `npx vitest run --root hp-server/joel-ifc-worker/runner`

## The same model as the site

The conversion is the browser's own worker, `src/workers/ifc-parser.worker.ts`, bundled into
`runner/engine.mjs`. Only two things differ, in `scripts/runner-engine/`: the IFC is read from
disk instead of from a `File`, and the result is compressed with the importer's own library.

After any change to that worker or to what it imports (the classes it keeps, the far
coordinates, the speed-ups): `node scripts/build-runner-engine.mjs`, and deploy the runner.
`scripts/runner-engine.test.ts` fails while `engine.mjs` is behind or the library versions
differ, and compares the model of both sides on four real files.

## Limits (compose.yaml)

| Setting | Value | Why |
|---|---|---|
| `MAX_IFC_BYTES` | 600 MB | same as `ROLE_MAX_BYTES.ifc_in` in `cf-jobs/worker.js` |
| `mem_limit` / `memswap_limit` | 2 GB / 4 GB | the second one is RAM plus swap |
| `CHILD_HEAP_MB` | 2000 | JavaScript heap of the conversion |
| `CHILD_MAX_MB` | 3000 | RAM plus swap of one conversion; less for a smaller file (`childLimits`) |
| `MIN_FREE_MB` | 1900 | with less memory available on the host, no job is taken |
| `HOST_FLOOR_MB` | 350 | under this during a conversion, it is stopped: `host_pressure` |
| `MIN_FREE_DISK_MB` | 1024 | left free on disk after the IFC and its largest possible result |
| `JOB_TIMEOUT_S` | 900 | longest conversion |

The IFC is read from disk piece by piece, never loaded whole. Measured on the home server
(2 GB + 2 GB swap): 366 MB in 58 s with a peak of 1,866 MB; 554 MB in 83 s with a peak of
2,080 MB. Both files repeat one real model, so a more varied one may need more.

A damaged file can pass the header check and then ask for all the memory there is. The
runner looks at the conversion every second and stops it over its limit, before the
container reaches its own: the job fails as `oom`, or as `timeout` after `JOB_TIMEOUT_S`.
Neither is tried again. When the host runs low, a conversion that takes more than is usual
for its size is `oom` too; otherwise it is `host_pressure`, tried later. On a host with little
to spare, a damaged file of about 150 MB or more can still count as `host_pressure`.

`/work` is a named volume on disk. What a killed run leaves there is removed at start-up,
so never run two runners on one volume.

## Deploy

Before the Worker that lets 600 MB files in; the whole order is in `cf-jobs/README.md`.

1. Wait until no conversion is running (the log ends in `done`, `failed` or `runner up`).
2. Copy this folder to the stack and rebuild: `docker compose up -d --build`.
3. Check that the volume is writable: `docker compose exec joel-ifc-worker sh -c 'touch /work/ok && rm /work/ok'`.
   If it is not, the volume was created by an older image: `docker compose down`, remove
   that volume and start again.
4. The log says `runner up: … max IFC 629145600 B`.

The memory-and-swap limit needs swap on the host and cgroup swap accounting; `docker compose up`
warns when the kernel does not support it.
