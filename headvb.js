#!/usr/bin/env node
'use strict';
// headvb: `head`, plus an evenly spaced look through the rest.
//
//   some command | headvb [head options]
//   headvb [head options] FILE...
//
// Prints the input's total lines and characters, then (only when the input is
// well over what `head` will show) a short vblinds overview of the whole of it,
// then runs `head` with exactly the options and files given. It exists so that the last stage of a pipeline can
// show what `head` cut off instead of letting the first lines pass for the whole.
// The count and overview go to stderr, so stdout is exactly head's: `... | headvb > f`
// and `... | headvb | grep x` behave as they would with head.

const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const args = process.argv.slice(2);
const vblinds = path.join(__dirname, 'venetianblinds.js');

// Head options that take a value as the next argument.
const takesValue = new Set(['-n', '-c', '--lines', '--bytes']);
const files = [];
let shown = 10;           // lines head will print
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === '--') { files.push(...args.slice(i + 1)); break; }
  if (a === '-n' || a === '--lines') { shown = Math.abs(parseInt(args[i + 1], 10)) || shown; i++; continue; }
  let m = a.match(/^(?:-n|--lines=)(\d+)$/) || a.match(/^-(\d+)$/);
  if (m) { shown = parseInt(m[1], 10); continue; }
  if (takesValue.has(a)) { i++; continue; }
  if (a.startsWith('-') && a !== '-') continue;
  files.push(a);
}

function run(cmd, cmdArgs, input, out = 'inherit') {
  const r = spawnSync(cmd, cmdArgs, { input, stdio: [input === undefined ? 'inherit' : 'pipe', out, 'inherit'] });
  if (r.error) {
    process.stderr.write(`headvb: ${cmd}: ${r.error.message}\n`);
    return 2;
  }
  return r.status === null ? 1 : r.status;
}

// Overview only when the input is over 3x what head shows; small samples so it stays short.
const VB_ARGS = ['--samples', '8', '--context-range', '160'];

function summary(buf, label) {
  const text = buf.toString('utf8');
  const lines = text.length === 0 ? 0 : text.split('\n').length - (text.endsWith('\n') ? 1 : 0);
  process.stderr.write(`# headvb: ${label}: ${lines} lines, ${text.length} characters; head shows ${Math.min(shown, lines)}\n`);
  if (lines > 3 * shown) {
    run(process.execPath, [vblinds, ...VB_ARGS, `--label=${label}`], buf, process.stderr.fd);
    process.stderr.write('\n# head\n');
  }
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
  summary(input, '(stdin)');
  // head reads the buffered input from a temp file, not a pipe: head stops reading
  // once it has its lines, and writing the rest into a closed pipe is an EPIPE.
  const os = require('os');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'headvb-'));
  const tmp = path.join(dir, 'stdin');
  try {
    fs.writeFileSync(tmp, input);
    status = run('head', [...args.filter((a) => a !== '-'), tmp]);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
} else {
  for (const f of files) {
    if (f === '-') continue;
    let buf;
    try { buf = fs.readFileSync(f); } catch (error) { process.stderr.write(`# headvb: ${f}: ${error.message}\n`); continue; }
    summary(buf, f);
  }
  status = run('head', args);
}
process.exit(status);
