# Creative Ops Showcase

Patterns from an internal platform I built for a mobile games publisher's marketing team to handle the day-to-day work on ad creatives: uploading them to ad networks, testing and analyzing them, and generating new ones with AI.

The real platform is private. This repo is a clean-room rewrite of the engineering patterns behind it, with demo data. No code, data or business logic from the original are included.

The UA agent that runs on the same platform has its own repo: **[ua-agent](https://github.com/kubasiemiatkowski1/ua-agent)**.

## What the platform does

- **About 25 tools** behind one sign-in: one web page and one function folder per tool.
- **Creative upload** to six ad networks from one queue, with rate-limit handling and retries.
- **Creative testing and analytics** that join ad network, attribution and warehouse data.
- **AI generation** of images, video and copy, routed across several model vendors.
- **Shipping by merge:** every merge request gets a preview site, and a merge deploys only the functions it changed.

## Architecture

```mermaid
flowchart LR
  subgraph Web["Web app (static hosting)"]
    P[Tool pages]
  end
  subgraph Fn["Cloud functions (one folder per tool)"]
    A[Auth check on every call]
    T[Tool handlers]
    Q[Upload queue]
    G[LLM gateway]
  end
  subgraph Ext["Outside services"]
    N[Ad network APIs]
    D[(Warehouse and attribution)]
    L[LLM and media model APIs]
  end
  P --> A --> T
  T --> Q --> N
  T --> D
  T --> G --> L
```

## Patterns in this repo

Each folder runs on its own with Node 20+ and has tests. There are no dependencies to install.

| Folder | Pattern | Why it helps |
|---|---|---|
| [`src/tools/example-tool`](src/tools/example-tool), [`src/shared/auth.js`](src/shared/auth.js) | One folder per tool, every callable wrapped in a sign-in and allowed-domain check. | New tools are added without touching the others, and no endpoint can ship without auth. |
| [`src/deploy-affected`](src/deploy-affected) | Diffs the merge, follows `require` chains, and deploys only the functions whose code changed, with a reason per function in the log. Changes to shared config deploy everything. | A merge ships a handful of functions instead of the whole large set, and nobody deploys from a laptop and overwrites someone else's live code. |
| [`src/llm-gateway`](src/llm-gateway) | One gateway for every LLM call: reserves worst-case cost against daily, monthly and per-feature caps, settles to the real cost, logs every call. A CI check fails the build if any other file imports a provider SDK. | AI spend stays predictable when many tools and scheduled jobs call models. A blocked call is a normal, handled outcome. |

## Run it

```bash
npm test                    # all tests
npm run check:llm-imports   # the CI guard
```

## Stack of the original

Firebase (hosting, Cloud Functions v2 on Node 22, Realtime Database, Firestore, Storage), Google Cloud Secret Manager and Scheduler, GitLab CI, Slack apps, the Model Context Protocol, and several LLM and media model APIs. Built by two people, both coding with AI agents.

## Note

All names and numbers here are made up for the demo.
