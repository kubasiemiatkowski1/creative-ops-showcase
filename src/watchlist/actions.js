'use strict';

/**
 * Apply and Undo for watchlist proposals.
 *
 * Safety rules:
 *   - Idempotent: a second click on Apply returns the first result.
 *   - Drift check: if the live value no longer matches what the finding saw
 *     (someone changed it by hand), refuse instead of overwriting.
 *   - Undo only restores when the live value is still what Apply set.
 *   - Every change is written to a ledger with who, when, before and after.
 *
 * Adapters wrap each ad network API behind the same two calls:
 *   read(rowId, type) -> current value
 *   write(rowId, type, value)
 */

class MemoryLedger {
  constructor() {
    this.entries = new Map();
    this.byFinding = new Map();
    this.next = 1;
  }
  async findByFinding(findingId) {
    const id = this.byFinding.get(findingId);
    return id ? this.entries.get(id) : null;
  }
  async get(id) {
    return this.entries.get(id) || null;
  }
  async add(entry) {
    const id = String(this.next++);
    const saved = { ...entry, id };
    this.entries.set(id, saved);
    this.byFinding.set(entry.findingId, id);
    return saved;
  }
  async update(id, patch) {
    const saved = { ...this.entries.get(id), ...patch };
    this.entries.set(id, saved);
    return saved;
  }
}

function createActions({ adapters, ledger, now = () => new Date() }) {
  function adapterFor(network) {
    const a = adapters[network];
    if (!a) throw new Error(`no adapter for ${network}`);
    return a;
  }

  async function apply(finding, user) {
    const existing = await ledger.findByFinding(finding.id);
    if (existing && !existing.undoneAt) return { status: 'already-applied', entry: existing };

    const adapter = adapterFor(finding.network);
    const { type, from, to } = finding.proposal;
    const live = await adapter.read(finding.rowId, type);
    if (live !== from) return { status: 'drifted', live, expected: from };

    await adapter.write(finding.rowId, type, to);
    const entry = await ledger.add({
      findingId: finding.id,
      network: finding.network,
      rowId: finding.rowId,
      campaign: finding.campaign,
      ruleId: finding.ruleId,
      proposal: finding.proposal,
      user,
      appliedAt: now().toISOString(),
      undoneAt: null,
    });
    return { status: 'applied', entry };
  }

  async function undo(entryId, user) {
    const entry = await ledger.get(entryId);
    if (!entry) return { status: 'not-found' };
    if (entry.undoneAt) return { status: 'already-undone', entry };

    const adapter = adapterFor(entry.network);
    const { type, from, to } = entry.proposal;
    const live = await adapter.read(entry.rowId, type);
    if (live !== to) return { status: 'drifted', live, expected: to };

    await adapter.write(entry.rowId, type, from);
    const updated = await ledger.update(entryId, { undoneAt: now().toISOString(), undoneBy: user });
    return { status: 'undone', entry: updated };
  }

  return { apply, undo };
}

module.exports = { createActions, MemoryLedger };
