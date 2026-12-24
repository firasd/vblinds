# VenetianBlinds.js

Get a quick, evenly spaced look through a text file.

`venetianblinds` samples a file from beginning to end and prints a small
context window around each sampled character position. It is meant for those
moments where `head` and `tail` are not enough: scraped DOM dumps, logs, source
files, generated blobs, exported transcripts, or any other text where you want
to peek through the whole thing without opening all of it.

The first character and final character are always included.

Files larger than 100 MiB are sampled with bounded-memory random-access reads.
In this large-file mode, positions and context ranges are measured in bytes and
line/column counts are omitted. Smaller files retain character-based positions
and line/column reporting. Input read from stdin still uses the in-memory path.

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

## Commands

Installed globally (`npm i -g github:firasd/vblinds`) it provides:

- `vblinds` (also `venetianblinds`): the sampler described here.
- `headvb`: `head`, plus a look at what `head` leaves out. It prints the total
  lines and characters, then (when the input is over 3x what head shows) a short
  8-sample, 160-character `vblinds` overview, then runs `head` with exactly the options and files
  you gave it. Use it as the last stage of a pipeline in place of `head`:

```bash
some_command | headvb -n 20
headvb -n 50 big.log
```

The count and overview go to stderr, so stdout is exactly what `head` would
print: `some_command | headvb > first.txt` and `some_command | headvb | grep x`
work as they would with `head`.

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

## Full Example

**Command:**

```
 curl -s https://wikimedia.org/api/rest_v1/metrics/pageviews/top/en.wikipedia/all-access/2020/03/30 > /tmp/wikitop.txt && npx github:firasd/venetianblinds /tmp/wikitop.txt
```

**Output:**

```# venetianblinds
file: /tmp/wikitop.txt
characters: 58093
samples: 20
context_range: 120

--- sample 1/20 char 0 line 1 col 1 range 0:60
{"items":[{"project":"en.wikipedia","access":"all-access","y
^

--- sample 2/20 char 3057 line 1 col 3058 range 2997:3117
c_in_Germany","views":74674,"rank":49},{"article":"Grim_Sleeper","views":73953,"rank":50},{"article":"Lion","views":7334
                                                            ^

--- sample 3/20 char 6115 line 1 col 6116 range 6055:6175
ania_32","views":44217,"rank":103},{"article":"Dua_Lipa","views":44177,"rank":104},{"article":"Nick_Carter_(musician)","
                                                            ^

--- sample 4/20 char 9172 line 1 col 9173 range 9112:9232
e":"2020_coronavirus_pandemic_in_the_Czech_Republic","views":36427,"rank":156},{"article":"Kevin_Richardson_(musician)",
                                                            ^

--- sample 5/20 char 12230 line 1 col 12231 range 12170:12290
":207},{"article":"Pablo_Escobar","views":30686,"rank":208},{"article":"Dwayne_Johnson","views":30656,"rank":209},{"arti
                                                            ^

--- sample 6/20 char 15287 line 1 col 15288 range 15227:15347
"rank":258},{"article":"Tedros_Adhanom","views":26801,"rank":259},{"article":"2020_coronavirus_pandemic_in_California","
                                                            ^

--- sample 7/20 char 18345 line 1 col 18346 range 18285:18405
":24029,"rank":309},{"article":"Influenza","views":24020,"rank":310},{"article":"Belarus","views":23996,"rank":311},{"ar
                                                            ^

--- sample 8/20 char 21402 line 1 col 21403 range 21342:21462
phen_Hawking","views":22082,"rank":362},{"article":"Template:2019–20_coronavirus_pandemic_data/United_States_medical_cas
                                                            ^

--- sample 9/20 char 24460 line 1 col 24461 range 24400:24520
n_body_temperature","views":20809,"rank":414},{"article":"Special:Watchlist","views":20800,"rank":415},{"article":"List_
                                                            ^

--- sample 10/20 char 27517 line 1 col 27518 range 27457:27577
cle":"Uncut_Gems","views":19415,"rank":466},{"article":"Robert_H._Garff","views":19350,"rank":467},{"article":"Richard_J
                                                            ^

--- sample 11/20 char 30575 line 1 col 30576 range 30515:30635
{"article":"Sex_Education_(TV_series)","views":18314,"rank":518},{"article":"Theresa_Tam","views":18297,"rank":521},{"ar
                                                            ^

--- sample 12/20 char 33632 line 1 col 33633 range 33572:33692
ews":17084,"rank":573},{"article":"2020_coronavirus_pandemic_in_New_Zealand","views":17066,"rank":574},{"article":"Wikip
                                                            ^

--- sample 13/20 char 36690 line 1 col 36691 range 36630:36750
:626},{"article":"Natalie_Portman","views":15999,"rank":627},{"article":"Tupac_Shakur","views":15998,"rank":628},{"artic
                                                            ^

--- sample 14/20 char 39747 line 1 col 39748 range 39687:39807
British_TV_series)","views":15246,"rank":682},{"article":"John_Cena","views":15236,"rank":683},{"article":"Heath_Ledger"
                                                            ^

--- sample 15/20 char 42805 line 1 col 42806 range 42745:42865
"article":"Elephant","views":14379,"rank":734},{"article":"San_Francisco_plague_of_1900–1904","views":14379,"rank":734},
                                                            ^

--- sample 16/20 char 45862 line 1 col 45863 range 45802:45922
85},{"article":"Alexander_the_Great","views":13748,"rank":786},{"article":"Spenser_Confidential","views":13743,"rank":78
                                                            ^

--- sample 17/20 char 48920 line 1 col 48921 range 48860:48980
urity_Act","views":13289,"rank":837},{"article":"Assassin's_Creed","views":13284,"rank":838},{"article":"Cillian_Murphy"
                                                            ^

--- sample 18/20 char 51977 line 1 col 51978 range 51917:52037
},{"article":"White_House_Coronavirus_Task_Force","views":12684,"rank":892},{"article":"Harvey_Weinstein","views":12682,
                                                            ^

--- sample 19/20 char 55035 line 1 col 55036 range 54975:55095
":"Henry_Cavill","views":12380,"rank":944},{"article":"Starlink","views":12366,"rank":945},{"article":"IAI_Westwind","vi
                                                            ^

--- sample 20/20 char 58092 line 1 col 58093 range 58032:58093
:999},{"article":"Roger_Ailes","views":11867,"rank":1000}]}]}
                                                            ^
```
## License

Unlicense.
