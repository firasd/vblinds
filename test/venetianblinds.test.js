'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const test = require('node:test');

const cli = path.resolve(__dirname, '..', 'venetianblinds.js');
const { NODE_TEST_CONTEXT: ignoredTestContext, ...childEnv } = process.env;

function runCli(args) {
  return spawnSync(process.execPath, args, {
    encoding: 'utf8',
    env: childEnv,
  });
}

function withTempDir(callback) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'vblinds-'));
  try {
    callback(directory);
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
}

test('keeps character-based output for small files', () => {
  withTempDir((directory) => {
    const file = path.join(directory, 'small.txt');
    fs.writeFileSync(file, 'alpha\nbeta\ngamma\n');

    const result = runCli([cli, '--samples=3', '--json', file]);

    assert.equal(result.status, 0, result.stderr);
    assert.notEqual(result.stdout, '', JSON.stringify(result));
    const output = JSON.parse(result.stdout);
    assert.equal(output.characters, 17);
    assert.equal(output.lines, 3);
    assert.equal(output.results.length, 3);
    assert.equal(output.results[0].line, 1);
  });
});

test('samples a sparse large file with bounded memory', () => {
  withTempDir((directory) => {
    const file = path.join(directory, 'large.txt');
    const size = 101 * 1024 * 1024;
    const descriptor = fs.openSync(file, 'w');
    fs.ftruncateSync(descriptor, size);
    fs.writeSync(descriptor, Buffer.from('begin'), 0, 5, 0);
    fs.writeSync(descriptor, Buffer.from('middle'), 0, 6, Math.floor(size / 2));
    fs.writeSync(descriptor, Buffer.from('end'), 0, 3, size - 3);
    fs.closeSync(descriptor);

    const result = runCli([
      '--max-old-space-size=32',
      cli,
      '--samples=3',
      '--json',
      file,
    ]);

    assert.equal(result.status, 0, result.stderr);
    assert.notEqual(result.stdout, '', JSON.stringify(result));
    const output = JSON.parse(result.stdout);
    assert.equal(output.bytes, size);
    assert.equal(output.characters, null);
    assert.equal(output.lines, null);
    assert.equal(output.positionUnit, 'bytes');
    assert.equal(output.results.length, 3);
    assert.match(output.results[0].snippet, /begin/);
    assert.match(output.results[1].snippet, /middle/);
    assert.match(output.results[2].snippet, /end/);
  });
});

test('headvb overview names the file, and stdout is exactly head output', () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'headvb-test-'));
  const headvb = path.join(__dirname, '..', 'headvb.js');
  const text = Array.from({ length: 1000 }, (_, i) => `line ${i}\n`).join('');

  try {
    const file = path.join(directory, 'big file.log');
    fs.writeFileSync(file, text);

    const named = spawnSync(process.execPath, [headvb, '-n', '2', file], { encoding: 'utf8' });
    assert.equal(named.status, 0, named.stderr);
    assert.equal(named.stdout, 'line 0\nline 1\n');
    assert.ok(named.stderr.includes(`\nfile: ${file}\n`));

    const piped = spawnSync(process.execPath, [headvb, '-n', '2'], { input: text, encoding: 'utf8' });
    assert.equal(piped.status, 0, piped.stderr);
    assert.equal(piped.stdout, 'line 0\nline 1\n');
    assert.ok(piped.stderr.includes('\nfile: (stdin)\n'));
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
});
