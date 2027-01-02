# joel-ifc-validator

The program of `server/validation-runner` on the shared hp-server: it gives files received by a project the same score the browser gives. No open ports, one model at a time.

## Limits

| | |
|---|---|
| Largest model | 300 MB. A larger one is left unchecked with the reason, never rejected |
| Memory | 2 GB, plus 1 GB of swap |
| Takes no model | while the server has less than 1.9 GB available, so never beside `joel-ifc-worker` at work |
| Stops the model it is reading | when the server falls under 350 MB available. The API sends it again, three times at most |
| Network | that of `joel-ifc-worker`: DNS and HTTPS on the internet, nothing at home |

Measured on the server (i5 M520, 3.3 GB) on 2027-01-02, with the limits above:

| Model | Score | Score and client's requirements | Server's lowest available |
|---|---|---|---|
| 22 MB | 3 s, 201 MB | 7 s, 276 MB | 2,241 MB |
| 90 MB | 8 s, 528 MB | 15 s, 701 MB | 1,804 MB |
| 262 MB | 16 s, 1,075 MB | 52 s, 1,660 MB | 871 MB |
| 364 MB | 21 s, 1,351 MB | 48 s, 1,947 MB | 607 MB |

## Update

```bash
npm run build:runner
scp dist-runner/runner.mjs dist-runner/web-ifc-node.wasm hp-server:/srv/stacks/joel-ifc-validator/dist-runner/
scp server/validation-runner/Dockerfile hp-server/joel-ifc-validator/compose.yaml hp-server:/srv/stacks/joel-ifc-validator/
ssh hp-server 'cd /srv/stacks/joel-ifc-validator && docker compose build'
```

## Turn on and off

Needs the same `RUNNER_TOKEN` (32 characters or more) in the API and in `.env` here, and a feature that validates files on in the API. Without them the API answers 404 and nothing is checked.

```bash
cd /srv/stacks/joel-ifc-validator
docker compose up -d        # on
docker logs joel-ifc-validator
docker compose stop         # off; it stays off after a restart of the server
```
