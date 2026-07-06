# VenetianBlinds.js

Get a quick, evenly spaced look through a text file.

`venetianblinds` samples a file from beginning to end and prints a small
context window around each sampled character position. It is meant for those
moments where `head` and `tail` are not enough: scraped DOM dumps, logs, source
files, generated blobs, exported transcripts, or any other text where you want
to peek through the whole thing without opening all of it.

The first character and final character are always included.

## Usage

```bash
node venetianblinds.js path/to/file.txt
```

After cloning from GitHub:

```bash
gh repo clone firasd/venetianblinds
cd venetianblinds
node venetianblinds.js ../some-file.txt
```

You can also run it directly through `npx` from the GitHub repo:

```bash
npx github:firasd/venetianblinds path/to/file.txt
```

## Options

```text
--samples, -s          Number of evenly spaced samples. Minimum 2, default 20.
                       Character 0 and the final character are always included.

--context-range, -c    Total characters to show around each sample.
                       Min 10, max 500, default 120.

--context_range        Alias for --context-range.

--json                 Emit machine-readable JSON.

--help, -h             Show usage.
```

## Examples

Sample a play in 20 slices, using the default sample count:

```bash
node venetianblinds.js macbeth.txt
```

Use a wider context window:

```bash
node venetianblinds.js --context-range=300 macbeth.txt
```

Choose a specific number of samples:

```bash
node venetianblinds.js --samples=12 macbeth.txt
```

Get compact JSON for another script:

```bash
node venetianblinds.js --samples=8 --json reactdomroot.js
```

Example text output:

```text
# venetianblinds
file: macbeth.txt
characters: 128338
samples: 5
context_range: 80

--- sample 2/5 char 32084 line 1192 col 10 range 32044:32124
ese deeds must not be thought
After these ways; so, it will make us mad.

MAC
         ^
```

Each sample reports:

- sample number
- character position
- line and column
- snippet range
- snippet text
- a caret marking the sampled position within its line

## Sampling Rules

Samples are deterministic and evenly spaced over the file's text. The tool uses
Node's UTF-8 file reading and JavaScript string positions, so reported character
positions are JavaScript string indexes rather than raw byte offsets.

If the requested number of samples would cause overlapping character positions,
the command exits with an error instead of silently duplicating samples. For an
empty file, it also exits with an error.

Line numbers are best-effort helpers for humans. If the input is a browser DOM
dump or minified file with everything on one line, the reported line number may
simply be `1`, while character position still gives the exact sampled location.

## License

Unlicense.
