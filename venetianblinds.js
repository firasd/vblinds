#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');

const MIN_CONTEXT_RANGE = 10;
const MAX_CONTEXT_RANGE = 500;
const DEFAULT_SAMPLES = 20;
const DEFAULT_CONTEXT_RANGE = 120;
const LARGE_FILE_THRESHOLD = 100 * 1024 * 1024;

function printUsage() {
  const name = path.basename(process.argv[1] || 'venetianblinds.js');
  console.log(`Usage:
  node ${name} [--samples=<count>] [--context-range=<chars>] [--label=<name>] [--json] [<file>]

If <file> is omitted, input is read from stdin.

Options:
  --samples, -s          Number of evenly spaced samples. Minimum 2.
                         Default ${DEFAULT_SAMPLES}. Character 0 and the final
                         character are always included.
  --context-range, -c    Total characters to show around each sample.
                         Min ${MIN_CONTEXT_RANGE}, max ${MAX_CONTEXT_RANGE}, default ${DEFAULT_CONTEXT_RANGE}.
  --label                Name to report for input read from stdin.
                         Default (stdin).
  --json                 Emit machine-readable JSON.
  --help, -h             Show this help.

Examples:
  node ${name} macbeth.txt
  node ${name} --samples=12 macbeth.txt
  node ${name} -s 20 -c 200 reactdomroot.js
  cat macbeth.txt | node ${name}
`);
}

function fail(message) {
  console.error(`venetianblinds: ${message}`);
  console.error('Try --help for usage.');
  process.exit(1);
}

function parseIntegerOption(name, value) {
  if (value === undefined || value === '') {
    fail(`${name} requires a value`);
  }

  if (!/^\d+$/.test(value)) {
    fail(`${name} must be a positive integer`);
  }

  const number = Number(value);
  if (!Number.isSafeInteger(number)) {
    fail(`${name} is too large`);
  }

  return number;
}

function parseArgs(argv) {
  const options = {
    samples: DEFAULT_SAMPLES,
    contextRange: DEFAULT_CONTEXT_RANGE,
    json: false,
    label: '(stdin)',
    file: undefined,
  };

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];

    if (arg === '--help' || arg === '-h') {
      printUsage();
      process.exit(0);
    }

    if (arg === '--json') {
      options.json = true;
      continue;
    }

    if (arg === '--label') {
      if (argv[index + 1] === undefined) {
        fail('--label requires a value');
      }
      options.label = argv[index + 1];
      index += 1;
      continue;
    }

    if (arg.startsWith('--label=')) {
      options.label = arg.slice('--label='.length);
      continue;
    }

    if (arg === '--samples' || arg === '-s') {
      options.samples = parseIntegerOption(arg, argv[index + 1]);
      index += 1;
      continue;
    }

    if (arg.startsWith('--samples=')) {
      options.samples = parseIntegerOption('--samples', arg.slice('--samples='.length));
      continue;
    }

    if (arg === '--context-range' || arg === '--context_range' || arg === '-c') {
      options.contextRange = parseIntegerOption(arg, argv[index + 1]);
      index += 1;
      continue;
    }

    if (arg.startsWith('--context-range=')) {
      options.contextRange = parseIntegerOption(
        '--context-range',
        arg.slice('--context-range='.length),
      );
      continue;
    }

    if (arg.startsWith('--context_range=')) {
      options.contextRange = parseIntegerOption(
        '--context_range',
        arg.slice('--context_range='.length),
      );
      continue;
    }

    if (arg.startsWith('-')) {
      fail(`unknown option: ${arg}`);
    }

    if (options.file !== undefined) {
      fail(`expected one input file, got extra argument: ${arg}`);
    }

    options.file = arg;
  }

  if (options.samples < 2) {
    fail('--samples must be at least 2 so the head and tail can both be sampled');
  }

  if (
    options.contextRange < MIN_CONTEXT_RANGE ||
    options.contextRange > MAX_CONTEXT_RANGE
  ) {
    fail(
      `--context-range must be between ${MIN_CONTEXT_RANGE} and ${MAX_CONTEXT_RANGE} characters`,
    );
  }

  return options;
}

function lineStartsFor(text) {
  const starts = [0];
  for (let index = 0; index < text.length; index += 1) {
    if (text[index] === '\n') {
      starts.push(index + 1);
    }
  }
  return starts;
}

function lineAndColumnAt(lineStarts, position) {
  let low = 0;
  let high = lineStarts.length - 1;

  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    if (lineStarts[mid] <= position) {
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }

  const lineIndex = Math.max(0, high);
  return {
    line: lineIndex + 1,
    column: position - lineStarts[lineIndex] + 1,
  };
}

function countLines(text) {
  // Number of lines: count of \n plus 1 (for the final unterminated line),
  // but an empty file has 0 lines and a file ending in \n doesn't count a
  // trailing phantom empty line.
  if (text.length === 0) {
    return 0;
  }
  let count = 1;
  for (let index = 0; index < text.length; index += 1) {
    if (text[index] === '\n' && index !== text.length - 1) {
      count += 1;
    }
  }
  return count;
}

function samplePositions(textLength, samples) {
  if (textLength === 0) {
    fail('input is empty');
  }

  const lastPosition = textLength - 1;
  const gap = lastPosition / (samples - 1);

  if (gap < 1) {
    fail(
      `--samples=${samples} would overlap for a ${textLength}-character input; use at most ${textLength}`,
    );
  }

  const positions = [];
  const seen = new Set();

  for (let index = 0; index < samples; index += 1) {
    const position =
      index === samples - 1 ? lastPosition : Math.round(index * gap);

    if (seen.has(position)) {
      fail(
        `--samples=${samples} produced overlapping character positions near ${position}`,
      );
    }

    seen.add(position);
    positions.push(position);
  }

  return positions;
}

function makeSamples(text, positions, contextRange, textLength) {
  const lineStarts = lineStartsFor(text);
  const before = Math.floor(contextRange / 2);
  const after = contextRange - before - 1;

  return positions.map((position, index) => {
    const start = Math.max(0, position - before);
    const end = Math.min(text.length, position + after + 1);
    const location = lineAndColumnAt(lineStarts, position);
    const percent = textLength <= 1 ? 0 : (position / (textLength - 1)) * 100;

    return {
      sample: index + 1,
      position,
      percent,
      line: location.line,
      column: location.column,
      start,
      end,
      snippet: text.slice(start, end),
    };
  });
}

function makeLargeFileSamples(file, fileSize, positions, contextRange) {
  const before = Math.floor(contextRange / 2);
  const after = contextRange - before - 1;
  const descriptor = fs.openSync(file, 'r');

  try {
    return positions.map((position, index) => {
      const start = Math.max(0, position - before);
      const end = Math.min(fileSize, position + after + 1);
      const buffer = Buffer.alloc(end - start);
      const bytesRead = fs.readSync(descriptor, buffer, 0, buffer.length, start);
      const percent = fileSize <= 1 ? 0 : (position / (fileSize - 1)) * 100;

      return {
        sample: index + 1,
        position,
        percent,
        line: null,
        column: null,
        start,
        end: start + bytesRead,
        snippet: buffer.subarray(0, bytesRead).toString('utf8'),
      };
    });
  } finally {
    fs.closeSync(descriptor);
  }
}

function printTextOutput(label, textLength, lineCount, contextRange, samples) {
  console.log(`# venetianblinds`);
  console.log(`file: ${label}`);
  console.log(`characters: ${textLength}`);
  console.log(`lines: ${lineCount}`);
  console.log(`samples: ${samples.length}`);
  console.log(`context_range: ${contextRange}`);
  console.log('');

  for (const sample of samples) {
    const pct = sample.percent.toFixed(1);
    console.log(
      `--- sample ${sample.sample}/${samples.length} (${pct}%) char ${sample.position} line ${sample.line} col ${sample.column} range ${sample.start}:${sample.end}`,
    );
    process.stdout.write(sample.snippet);
    if (!sample.snippet.endsWith('\n')) {
      process.stdout.write('\n');
    }
    console.log('');
  }
}

function printLargeFileOutput(label, fileSize, contextRange, samples) {
  console.log(`# venetianblinds`);
  console.log(`file: ${label}`);
  console.log(`bytes: ${fileSize}`);
  console.log(`lines: unavailable (large-file mode)`);
  console.log(`samples: ${samples.length}`);
  console.log(`context_range: ${contextRange} bytes`);
  console.log(`position_unit: bytes`);
  console.log('');

  for (const sample of samples) {
    const pct = sample.percent.toFixed(1);
    console.log(
      `--- sample ${sample.sample}/${samples.length} (${pct}%) byte ${sample.position} range ${sample.start}:${sample.end}`,
    );
    process.stdout.write(sample.snippet);
    if (!sample.snippet.endsWith('\n')) {
      process.stdout.write('\n');
    }
    console.log('');
  }
}

function inspectLargeFile(options) {
  const stats = fs.statSync(options.file);
  const positions = samplePositions(stats.size, options.samples);
  const samples = makeLargeFileSamples(
    options.file,
    stats.size,
    positions,
    options.contextRange,
  );

  if (options.json) {
    console.log(
      JSON.stringify(
        {
          file: options.file,
          bytes: stats.size,
          characters: null,
          lines: null,
          positionUnit: 'bytes',
          samples: samples.length,
          contextRange: options.contextRange,
          results: samples,
        },
        null,
        2,
      ),
    );
    return;
  }

  printLargeFileOutput(
    options.file,
    stats.size,
    options.contextRange,
    samples,
  );
}

function readStdin() {
  try {
    return fs.readFileSync(0, 'utf8');
  } catch (error) {
    fail(`could not read stdin: ${error.message}`);
  }
}

function main() {
  const options = parseArgs(process.argv.slice(2));
  let text;
  let label;

  if (options.file !== undefined) {
    let stats;
    try {
      stats = fs.statSync(options.file);
    } catch (error) {
      fail(`could not stat ${options.file}: ${error.message}`);
    }

    if (stats.size > LARGE_FILE_THRESHOLD) {
      try {
        inspectLargeFile(options);
      } catch (error) {
        fail(`could not inspect ${options.file}: ${error.message}`);
      }
      return;
    }
  }

  if (options.file === undefined) {
    text = readStdin();
    label = options.label;
  } else {
    try {
      text = fs.readFileSync(options.file, 'utf8');
    } catch (error) {
      fail(`could not read ${options.file}: ${error.message}`);
    }
    label = options.file;
  }

  const lineCount = countLines(text);
  const positions = samplePositions(text.length, options.samples);
  const samples = makeSamples(text, positions, options.contextRange, text.length);

  if (options.json) {
    console.log(
      JSON.stringify(
        {
          file: label,
          characters: text.length,
          lines: lineCount,
          samples: samples.length,
          contextRange: options.contextRange,
          results: samples,
        },
        null,
        2,
      ),
    );
    return;
  }

  printTextOutput(label, text.length, lineCount, options.contextRange, samples);
}

main();
