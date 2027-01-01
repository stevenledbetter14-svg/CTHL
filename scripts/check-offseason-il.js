#!/usr/bin/env node
'use strict';

// Guard for administrative offseason IL activations.
// Run on drafts, patch files, and bulk imports before approval, and on the
// current write-ups before every preview.
//
//   node scripts/check-offseason-il.js [file ...]
//
// Accepts WRITEUPS2027 JS files, JSON player maps, JSON arrays of write-ups,
// and patch JSON with edits[]. Reports only; never rewrites text.
// Exit status: 0 = clean, 1 = flagged content, 2 = unreadable or invalid input.

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const DEFAULT_FILE = path.join(__dirname, '..', 'data', 'writeups-2027.js');

// Reviewed legitimate exceptions only. Each entry must match exactly:
// { id: 'p...', field: 'text' | 'textLong', sentence: '...', reason: '...' }
const ALLOWLIST = [
  {
    id: 'pf0d9e99',
    field: 'text',
    sentence: "After returning from the injured list at season's end, Martin was added to the 40-man roster on November 17, 2026, protecting him from the Rule 5 draft.",
    reason: 'The November date refers to a genuine prospect addition to the 40-man roster, not his return from the injured list.'
  }
];

const ACTIVATION = /\b(?:activat|reinstat|reactiv)[a-z]*/i;
const MONTH = /\b(?:October|November|December|Oct|Nov|Dec)\b|\b\d{4}-(?:10|11|12)-\d{2}\b/i;

// "kept him on the 60-day injured list until Nov. 2"
const IL_UNTIL = /(?:\b60[- ]day\b|\binjured[- ]list\b|\bIL\b).*?\buntil\s+(?:(?:early|mid|late)[- ]*|the\s+)?(?:October|November|December|Oct|Nov|Dec)\b/i;
const IL_UNTIL_ISO = /(?:\b60[- ]day\b|\binjured[- ]list\b|\bIL\b).*?\buntil\s+\d{4}-(?:10|11|12)-\d{2}\b/i;

// Removal from the IL expressed without an activation/reinstatement word.
const IL_REMOVAL = /\b(?:removed?|removing|took|taken|taking|came|comes?|coming|back|returned?|returns|returning|restored?|restoring|moved?|moving|transferred?|off|out)\b[^,;]*?\b(?:off|from|out\s+of)\s+(?:the\s+)?(?:(?:10|15|60)[- ]day\s+)?(?:injured[- ]list|list|IL)\b|\b(?:off|out\s+of)\s+(?:the\s+)?(?:(?:10|15|60)[- ]day\s+)?(?:injured[- ]list|IL)\b/i;

// Don't split on month abbreviations ("Nov. 2") or initials ("C.J. Kayfus").
function sentences(text) {
  const protectedText = String(text)
    .replace(/\b(Oct|Nov|Dec|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Mr|Mrs|Ms|Dr|St|Jr|Sr|vs)\./gi, '$1\u0000')
    .replace(/\b([A-Z])\./g, '$1\u0000');
  return protectedText
    .split(/(?<=[.!?]["'”’)\]]*)\s+|\n+/u)
    .map(s => s.replace(/\u0000/g, '.').trim())
    .filter(Boolean);
}

function detect(sentence) {
  const hasDate = MONTH.test(sentence);
  if (hasDate && ACTIVATION.test(sentence)) {
    return 'activation/reinstatement with an October–December date';
  }
  const clauses = sentence.split(/[,;:]\s+|\s+(?:but|while)\s+/i);
  if (clauses.some(c => IL_UNTIL.test(c) || IL_UNTIL_ISO.test(c))) {
    return 'injured list until an October–December date';
  }
  if (hasDate && IL_REMOVAL.test(sentence)) {
    return 'removal from the IL with an October–December date';
  }
  return null;
}

function readJS(file) {
  const src = fs.readFileSync(file, 'utf8');
  const match = src.match(/\b(?:const|let|var)\s+(WRITEUPS2027\w*|\w*WRITEUPS\w*)\b/) ||
    src.match(/\bwindow\.(WRITEUPS2027\w*)\s*=/);
  const ctx = vm.createContext({});
  ctx.window = ctx;
  const name = match ? match[1] : 'WRITEUPS2027';
  return vm.runInContext(src + '\n;typeof ' + name + " !== 'undefined' ? " + name + ' : undefined;', ctx, {
    filename: file,
    timeout: 2000
  });
}

function entries(value) {
  if (!value || typeof value !== 'object') throw new Error('Expected player write-ups');

  if (Array.isArray(value)) {
    return value.flatMap((item, i) => {
      if (!item || typeof item !== 'object') throw new Error('Invalid array entry ' + i);
      const id = String(item.id ?? item.pool_id ?? i);
      if (item.field !== undefined && ('original' in item || 'replacement' in item)) {
        return entries({ edits: [item] });
      }
      return [[id, item]];
    });
  }
  if (Array.isArray(value.edits)) {
    // Check proposed replacements, not the original text being removed.
    return value.edits.map((edit, i) => {
      if (!edit || !['text', 'textLong'].includes(edit.field)) {
        throw new Error('Invalid patch edit ' + i);
      }
      let replacement = edit.replacement;
      if (replacement === undefined && typeof edit.original === 'string' && Array.isArray(edit.replacements)) {
        replacement = edit.original;
        for (const r of edit.replacements) replacement = replacement.replace(r.find, () => r.replace);
      }
      if (typeof replacement !== 'string') throw new Error('Missing replacement in patch edit ' + i);
      return [String(edit.id), { name: edit.name, [edit.field]: replacement }];
    });
  }
  if (value.WRITEUPS2027) return entries(value.WRITEUPS2027);
  if (value.writeups) return entries(value.writeups);
  if (typeof value.text === 'string' || typeof value.textLong === 'string') {
    return [[String(value.id ?? 'player'), value]];
  }
  return Object.entries(value);
}

function scan(value, file = '') {
  const list = entries(value);
  const hits = [];
  let fields = 0;
  for (const [id, record] of list) {
    if (!record || typeof record !== 'object') throw new Error('Invalid write-up for ' + id);
    for (const field of ['text', 'textLong']) {
      const text = record[field];
      if (text === undefined || text === null) continue;
      if (typeof text !== 'string') throw new Error(id + '.' + field + ' is not a string');
      fields++;
      for (const sentence of sentences(text)) {
        const reason = detect(sentence);
        if (!reason) continue;
        if (ALLOWLIST.some(a => a.id === id && a.field === field && a.sentence === sentence)) continue;
        hits.push({ file, id, name: record.name || '', field, reason, sentence });
      }
    }
  }
  if (!fields) throw new Error('No text or textLong write-ups found');
  return { players: list.length, fields, hits };
}

function scanFile(file) {
  const value = path.extname(file).toLowerCase() === '.json'
    ? JSON.parse(fs.readFileSync(file, 'utf8'))
    : readJS(file);
  return scan(value, file);
}

function main(args) {
  if (args.includes('--help') || args.includes('-h')) {
    console.log('Usage: node scripts/check-offseason-il.js [writeups.js|drafts.json|patch.json ...]');
    return;
  }
  const files = args.length ? args : [DEFAULT_FILE];
  let status = 0;
  for (const file of files) {
    try {
      const result = scanFile(file);
      for (const h of result.hits) {
        console.error(file + ': ' + h.id + (h.name ? ' ' + h.name : '') + ' [' + h.field + ']: ' + h.reason + '\n  ' + h.sentence);
      }
      console.log(file + ': ' + result.fields + ' write-ups scanned, ' + result.hits.length + ' hits');
      if (result.hits.length && status === 0) status = 1;
    } catch (err) {
      console.error(file + ': ' + err.message);
      status = 2;
    }
  }
  process.exitCode = status;
}

if (require.main === module) main(process.argv.slice(2));

module.exports = { detect, sentences, scan, scanFile };
