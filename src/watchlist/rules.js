'use strict';

/**
 * Example rules. The thresholds are placeholders to show the shape, not
 * recommendations. Each rule is a pure function of one campaign row, so it is
 * easy to test, replay over history and explain in a message.
 *
 * Row shape:
 *   { id, network, campaign, spend, installs, conversions, cpa, targetCpa, dailyBudget }
 */

const DEFAULTS = {
  minInstalls: 30,       // below this, results are noise: hold, never act
  overTarget: 1.3,       // CPA this far above target -> cut budget
  underTarget: 0.8,      // CPA this far below target -> room to scale
  budgetStep: 0.2,       // size of one budget move
  noConversionSpend: 3,  // spend this many target CPAs with zero conversions -> pause
};

const round2 = (n) => Math.round(n * 100) / 100;

const RULES = [
  {
    id: 'no-conversions',
    severity: 3,
    evaluate(row, cfg) {
      if (row.conversions > 0 || row.spend < cfg.noConversionSpend * row.targetCpa) return null;
      return {
        reason: `Spent ${row.spend} with no conversions (${cfg.noConversionSpend}x target CPA)`,
        proposal: { type: 'status', from: 'active', to: 'paused' },
      };
    },
  },
  {
    id: 'cpa-over-target',
    severity: 2,
    needsVolume: true,
    evaluate(row, cfg) {
      if (row.cpa <= row.targetCpa * cfg.overTarget) return null;
      return {
        reason: `CPA ${row.cpa} is ${Math.round((row.cpa / row.targetCpa - 1) * 100)}% over target`,
        proposal: { type: 'budget', from: row.dailyBudget, to: round2(row.dailyBudget * (1 - cfg.budgetStep)) },
      };
    },
  },
  {
    id: 'room-to-scale',
    severity: 1,
    needsVolume: true,
    evaluate(row, cfg) {
      if (row.cpa >= row.targetCpa * cfg.underTarget) return null;
      return {
        reason: `CPA ${row.cpa} is well under target ${row.targetCpa}`,
        proposal: { type: 'budget', from: row.dailyBudget, to: round2(row.dailyBudget * (1 + cfg.budgetStep)) },
      };
    },
  },
];

module.exports = { RULES, DEFAULTS };
