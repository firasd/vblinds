#!/usr/bin/env node
'use strict';
// headvb: `head`, plus an evenly spaced look through the rest.
//
//   some command | headvb [head options]
//   headvb [head options] FILE...
//
// Prints a vblinds overview of the whole input (default settings, which include
// the total character and line counts), then runs `head` with exactly the
// options and files given. It exists so that the last stage of a pipeline can
// show what `head` cut off instead of letting the first lines pass for the whole.

const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const args = process.argv.slice(2);
const vblinds = path.join(__dirname, 'venetianblinds.js');

// Head options that take a value as the next argument.
const takesValue = new Set(['-n', '-c', '--lines', '--bytes']);
const files = [];
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === '--') { files.push(...args.slice(i + 1)); break; }
  if (takesValue.has(a)) { i++; continue; }
  if (a.startsWith('-') && a !== '-') continue;
  files.push(a);
}

function run(cmd, cmdArgs, input) {
  const r = spawnSync(cmd, cmdArgs, { input, stdio: [input === undefined ? 'inherit' : 'pipe', 'inherit', 'inherit'] });
  if (r.error) {
    process.stderr.write(`headvb: ${cmd}: ${r.error.message}\n`);
    return 2;
  }
  return r.status === null ? 1 : r.status;
}

let status = 0;
if (files.length === 0 || (files.length === 1 && files[0] === '-')) {
  let input;
  try {
    input = fs.readFileSync(0);
  } catch (error) {
    process.stderr.write(`headvb: could not read stdin: ${error.message}\n`);
    process.exit(2);
  }
  run(process.execPath, [vblinds], input);
  process.stdout.write('\n# head\n');
  status = run('head', args, input);
} else {
  for (const f of files) {
    if (f === '-') continue;
    run(process.execPath, [vblinds, f]);
  }
  process.stdout.write('\n# head\n');
  status = run('head', args);
}
process.exit(status);
