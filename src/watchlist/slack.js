'use strict';

/**
 * Slack Block Kit messages. Each finding gets an Apply button; once applied,
 * the message is replaced with the result and an Undo button. Button values
 * carry ids only: the server looks the finding up again before acting.
 */

const LABEL = { 3: 'Act now', 2: 'Act today', 1: 'Opportunity' };

function describe(p) {
  return p.type === 'budget' ? `budget ${p.from} -> ${p.to}` : `${p.from} -> ${p.to}`;
}

function findingsMessage(findings, { title = 'Campaign watchlist' } = {}) {
  if (!findings.length) {
    return { text: `${title}: nothing to do`, blocks: [{ type: 'section', text: { type: 'mrkdwn', text: `*${title}*\nNothing to do today.` } }] };
  }
  const blocks = [{ type: 'header', text: { type: 'plain_text', text: title } }];
  for (const f of findings) {
    blocks.push({
      type: 'section',
      block_id: f.id,
      text: { type: 'mrkdwn', text: `*${LABEL[f.severity] || 'Note'}* · ${f.network} · ${f.campaign}\n${f.reason}\nProposed: ${describe(f.proposal)}` },
      accessory: {
        type: 'button',
        action_id: 'watchlist_apply',
        text: { type: 'plain_text', text: 'Apply' },
        value: f.id,
        confirm: {
          title: { type: 'plain_text', text: 'Apply change?' },
          text: { type: 'plain_text', text: `${f.campaign}: ${describe(f.proposal)}` },
          confirm: { type: 'plain_text', text: 'Apply' },
          deny: { type: 'plain_text', text: 'Cancel' },
        },
      },
    });
  }
  return { text: `${title}: ${findings.length} item(s)`, blocks };
}

function appliedBlock(entry) {
  return {
    type: 'section',
    block_id: entry.findingId,
    text: { type: 'mrkdwn', text: `Applied by <@${entry.user}>: ${entry.campaign} ${describe(entry.proposal)}` },
    accessory: {
      type: 'button',
      action_id: 'watchlist_undo',
      text: { type: 'plain_text', text: 'Undo' },
      value: entry.id,
    },
  };
}

module.exports = { findingsMessage, appliedBlock };
