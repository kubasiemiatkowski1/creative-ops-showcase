# Creative Ops Showcase

Patterns from an internal platform I built for a mobile games publisher's marketing team. The platform runs the day-to-day work of ad creatives: uploading them to ad networks, testing and analyzing them, generating new ones with AI, and watching campaigns with an agent that proposes changes in Slack.

The real platform is private. This repo is a clean-room rewrite of the engineering patterns behind it, with demo data and placeholder rules. No code, data, thresholds or business logic from the original are included.

## What the platform does

- **About 25 tools** behind one sign-in: one web page and one function folder per tool.
- **Creative upload** to six ad networks from a single queue, with rate-limit handling and retries.
- **Creative testing and analytics** joined from ad network, attribution and warehouse data.
- **AI generation** of images, video and copy, routed across several model vendors.
- **An agentic UA loop:** a daily watchlist finds campaigns that need attention, posts them to Slack with Apply and Undo buttons, logs every change, and scores how each change worked out. An AI agent can query the same data through an MCP server.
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
    W[Watchlist job]
    G[LLM gateway]
    M[MCP server]
  end
  subgraph Ext["Outside services"]
    N[Ad network APIs]
    D[(Warehouse and attribution)]
    L[LLM and media model APIs]
    S[Slack]
  end
  Agent[AI agent] --> M
  P --> A --> T
  T --> N
  T --> D
  T --> G --> L
  W --> D
  W -->|findings with Apply and Undo| S
  S -->|button click| T
  M --> T
```

## Patterns in this repo

Each folder runs on its own with Node 20+ and has tests. There are no dependencies to install.

| Folder | Pattern | Why it helps |
|---|---|---|
| [`src/llm-gateway`](src/llm-gateway) | One gateway for every LLM call: reserves worst-case cost against daily, monthly and per-feature caps, settles to the real cost, logs every call. A CI check fails the build if any other file imports a provider SDK. | AI spend stays predictable when many tools and scheduled jobs call models. A blocked call is a normal, handled outcome. |
| [`src/deploy-affected`](src/deploy-affected) | Diffs the merge, follows `require` chains, and deploys only the functions whose code changed, with a reason per function in the log. Changes to shared config deploy everything. | A merge ships a handful of functions instead of the whole large set, and nobody deploys from a laptop and overwrites someone else's live code. |
| [`src/watchlist`](src/watchlist) | Pure rule functions over campaign rows, a thin-sample guard that turns weak signals into holds, Slack Block Kit messages with Apply and Undo, and an action handler that is idempotent, refuses to overwrite manual changes, and writes a ledger. | An agent can propose real changes to live ad spend while a person stays in control, and every change can be audited and reversed. |
| [`src/mcp-server`](src/mcp-server) | A dependency-free Model Context Protocol server over stdio, so the protocol is easy to read. | Lets an AI agent (for example in Slack) answer questions from the same data the web pages show. |
| [`src/tools/example-tool`](src/tools/example-tool), [`src/shared/auth.js`](src/shared/auth.js) | One folder per tool, every callable wrapped in a sign-in and allowed-domain check. | New tools are added without touching the others, and no endpoint can ship without auth. |

## Run it

```bash
npm test                    # all tests
npm run check:llm-imports   # the CI guard
npm run mcp                 # MCP server on stdio
```

To try the MCP server, run `npm run mcp` and paste one line:

```json
{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"watchlist","arguments":{}}}
```

## Stack of the original

Firebase (hosting, Cloud Functions v2 on Node 22, Realtime Database, Firestore, Storage), Google Cloud Secret Manager and Scheduler, GitLab CI, Slack apps, the Model Context Protocol, and several LLM and media model APIs. Built with two people, both coding with AI agents.

## Note

All names, numbers and rules here are made up for the demo. Thresholds in [`src/watchlist/rules.js`](src/watchlist/rules.js) show the shape of a rule, not advice on how to run campaigns.
