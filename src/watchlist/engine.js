'use strict';

const { RULES, DEFAULTS } = require('./rules');

/**
 * Run every rule over every row and return at most one finding per campaign:
 * the most severe one. Rules that need volume turn into a "hold" when the
 * sample is thin, so the message says why nothing was proposed.
 */
function run(rows, { rules = RULES, config = {} } = {}) {
  const cfg = { ...DEFAULTS, ...config };
  const findings = [];
  const holds = [];

  for (const row of rows) {
    const candidates = [];
    for (const rule of rules) {
      const result = rule.evaluate(row, cfg);
      if (!result) continue;
      if (rule.needsVolume && row.installs < cfg.minInstalls) {
        holds.push({ rowId: row.id, ruleId: rule.id, reason: `thin sample (${row.installs} installs)` });
        continue;
      }
      candidates.push({
        id: `${row.id}:${rule.id}`,
        rowId: row.id,
        network: row.network,
        campaign: row.campaign,
        ruleId: rule.id,
        severity: rule.severity,
        ...result,
      });
    }
    candidates.sort((a, b) => b.severity - a.severity);
    if (candidates.length) findings.push(candidates[0]);
  }

  findings.sort((a, b) => b.severity - a.severity || a.campaign.localeCompare(b.campaign));
  return { findings, holds };
}

module.exports = { run };
