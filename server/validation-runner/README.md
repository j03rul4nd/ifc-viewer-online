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
| `MAX_FILE_MB` | 3072 | larger files are refused with a reason |
| `WORK_DIR` | system temp | files are deleted after each job |

Memory: about four times the largest model. `--once` does one job and exits.
