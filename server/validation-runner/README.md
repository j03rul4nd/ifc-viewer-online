# Validation runner

Gives files uploaded to the paid backend the same score the browser gives. It only makes outgoing calls: no open ports, no database password.

```bash
npm run build:runner
API_URL=https://<api> RUNNER_TOKEN=<secret of the API> node dist-runner/runner.mjs
```

It needs `jsdom` installed beside it (`npm i jsdom`) only outside this repo. With Docker, see `compose.yaml`. Run two or more at once to go faster: each file goes to one of them.

| Setting | Default | |
|---|---|---|
| `POLL_S` | 10 | seconds between questions when idle |
| `JOB_TIMEOUT_S` | 600 | a file that takes longer is tried again, three times at most |
| `MAX_FILE_MB` | 3072 | larger files are left unchecked, with the reason; never called bad files |
| `MIN_FREE_MB` | 0 | on a shared computer: takes no file while the host has less memory available |
| `HOST_FLOOR_MB` | 0 | stops the file it is reading when the host falls under this |
| `MEMINFO_PATH` | `/proc/meminfo` | where the host's memory is read |
| `WORK_DIR` | system temp | files are deleted after each job |

Memory: about four times the largest model. `--once` does one job and exits.
