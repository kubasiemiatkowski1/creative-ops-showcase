'use strict';

/**
 * One folder per tool. The folder exports its functions and the entry point
 * merges every tool's exports, so a tool can be added, tested and deployed on
 * its own without touching the others.
 *
 * In production these handlers are wrapped in the platform's callable / HTTP
 * function types; here they are plain async functions so they run anywhere.
 */

const { callable } = require('../../shared/auth');

const DEMO_CREATIVES = [
  { id: 'cr-101', game: 'Game A', format: 'video', status: 'testing', spend: 820, installs: 410 },
  { id: 'cr-102', game: 'Game A', format: 'playable', status: 'live', spend: 4300, installs: 2950 },
  { id: 'cr-201', game: 'Game B', format: 'image', status: 'testing', spend: 95, installs: 22 },
];

function listCreatives({ game, status } = {}, source = DEMO_CREATIVES) {
  return source
    .filter((c) => (!game || c.game === game) && (!status || c.status === status))
    .map((c) => ({ ...c, cpi: c.installs ? Math.round((c.spend / c.installs) * 100) / 100 : null }));
}

exports.exampleListCreatives = callable(async (data) => ({ creatives: listCreatives(data) }));
exports._listCreatives = listCreatives;
