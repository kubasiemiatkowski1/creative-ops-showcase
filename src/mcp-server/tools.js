'use strict';

/**
 * Tools the MCP server exposes to an AI agent. Each tool is read-only, has a
 * JSON Schema for its input, and returns compact text the agent can quote.
 * Data here is demo data; in production each tool calls the same data layer
 * the web pages use, with the caller's permissions.
 */

const { _listCreatives } = require('../tools/example-tool');
const { run } = require('../watchlist/engine');

const DEMO_CAMPAIGNS = [
  { id: 'c1', network: 'net-a', campaign: 'Game A / US / Video', spend: 900, installs: 120, conversions: 9, cpa: 14.5, targetCpa: 10, dailyBudget: 300 },
  { id: 'c2', network: 'net-b', campaign: 'Game B / UK / Playable', spend: 400, installs: 80, conversions: 12, cpa: 6.8, targetCpa: 10, dailyBudget: 150 },
  { id: 'c3', network: 'net-a', campaign: 'Game A / DE / Image', spend: 60, installs: 4, conversions: 0, cpa: 0, targetCpa: 10, dailyBudget: 50 },
];

const TOOLS = [
  {
    name: 'list_creatives',
    description: 'List ad creatives with spend, installs and CPI. Filter by game and status.',
    inputSchema: {
      type: 'object',
      properties: {
        game: { type: 'string', description: 'Game name, e.g. "Game A"' },
        status: { type: 'string', enum: ['testing', 'live'] },
      },
    },
    handler: (args) => {
      const rows = _listCreatives(args);
      if (!rows.length) return 'No creatives match.';
      return rows.map((r) => `${r.id} ${r.game} ${r.format} ${r.status} spend=${r.spend} installs=${r.installs} cpi=${r.cpi}`).join('\n');
    },
  },
  {
    name: 'watchlist',
    description: "Today's campaign watchlist: what needs action, what is on hold and why.",
    inputSchema: { type: 'object', properties: {} },
    handler: () => {
      const { findings, holds } = run(DEMO_CAMPAIGNS);
      const lines = findings.map((f) => `[${f.ruleId}] ${f.campaign}: ${f.reason}`);
      for (const h of holds) lines.push(`[hold] ${h.rowId}: ${h.reason}`);
      return lines.join('\n') || 'Nothing to do.';
    },
  },
];

module.exports = { TOOLS };
