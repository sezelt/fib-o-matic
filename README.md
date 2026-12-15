# FIB-o-matic

A self-contained, single-HTML-file web app for **generating and viewing FEI dual-beam
microscope streamfiles (`.str`)** — for FIB milling or EBID deposition — producing
2D and 2.5D (slice-stack) patterns from parametric shapes, text, images, or 3D STL models.

Just open `index.html` in a browser. No install, no dependencies, no network access
required (everything, including the duck logo, is inlined).

Based on **[pyMPSG](https://github.com/Aypac/pyMPSG)** — the Python Micro Pattern
Stream Generator by René Vollmer, licensed under the
[Apache License 2.0](https://www.apache.org/licenses/LICENSE-2.0). The generation
core here is a from-scratch JavaScript port of pyMPSG's model and reproduces
its instruction sequences for the reference cases (see *Tests*), including
pyMPSG's own quirks. No pyMPSG source code is included, but since this app is
derivative in spirit, the full Apache 2.0 license text is bundled in
`LICENSE-APACHE-2.0.txt`, and an attribution notice is embedded at the top of
`index.html` (it travels with the single file).

## Features

**Generate**

- **Parametric 2.5D shapes** — circle, ring, rectangle, dome (spherical sag), cone /
  frustum with slopes, hole with chamfer. Scanned with pyMPSG's two-handed spiral
  (inside-out or outside-in) or a serpentine raster.
- **Text** — multi-line, ~14 fonts (including Comic Sans), bold/italic, 2D uniform
  depth or 2.5D beveled relief, edge-threshold control.
- **Images** — any PNG/JPEG/GIF/WebP → 2.5D height map with live clipped preview,
  black/white clip levels, gamma (intensity → depth curve `t^γ`), invert, target
  feature size in µm.
- **3D STLs (binary + ASCII)** — sliced horizontally into a 2.5D stack. Arbitrary
  scale factor (1 model unit → X µm; CAD exports are usually mm) with a live readout
  of the resulting physical bbox, DAC-pixel extent, slice count, and write-field fit.
- **Write strategy** — layer thickness, scan pattern (spiral/serpentine), and
  write direction: **top-down** (FIB milling — slice 1 is the model top, work
  proceeds into the material) or **bottom-up** (EBID deposition — slice 1 is the
  substrate side, later passes stack on top). Direction controls STL slice
  ordering; depth-map inputs yield the same dwell sequence either way.
- **Machine & material setup** — beam current I_B, milling rate µ, step size ds
  (≈ beam diameter), zoom, pixel translation factor, DAC bits, dwell-time resolution
  (50/100/200/400 ns), layer thickness. Presets for common FIB/EBID cases; derived
  values (pixel size, ns per µm, write field) shown live. Every field has a hover
  tooltip explaining it.
- **Smart download names** — files are named after their source
  (`circle_5_1.str`, `FIB.str`, `gear_2x.str`, …); >8 M-instruction patterns are
  split into `_part0, _part1, …` like pyMPSG does.

**View / import**

- Drop or pick any `.str` file — the viewer renders it (viridis depth colormap,
  y-up) and reports **everything the file contains**: header
  (`s16`, time resolution), repetitions, N per part, dwell totals, unique pixels,
  detected scan passes/slices, deepest feature, extra `w/m/x/y/h/o` commands,
  parse notes for anything odd.
- Slice slider with cumulative-depth / depth-up-to-slice / single-slice-dwell modes.
- Beam-path animation of the full instruction sequence (speed/trail/scrub controls).
- Hover readout in µm and DAC pixels, scale bar, zoom/pan, PNG export.
- Dense-raster rendering when feasible, automatic point-cloud fallback for
  huge-coordinate-span patterns (no OOM on fine-pixel-size files).

## The `.str` format (as written)

Downloads and imports both mirror Y across the DAC range using
`2^dacBits - 1 - y`. Reopening a download restores the original preview orientation.

```
s16[,50ns]        ← DAC bits, optional non-100ns dwell resolution
<repetitions>     ← 1 for 100 ns, >1 when dwell resolution differs
<N>               ← number of instructions in this file
<dwell> <x> <y>   ← dwell steps, DAC coords 0…65535 (center 32768)
...
0                 ← terminator (on the same line as the last instruction, per pyMPSG)
```

## The math (pyMPSG's model)

- pixel size = `translation_factor / zoom / 2^dacBits` µm (factor 207200 default)
- zeta = `I_B · µ / ds²`, depth→time = `1 / (2 · zeta)` ns/µm  (µ in µm³/(nA·µs),
  incl. pyMPSG's empirical factor-of-2)
- dwell steps per µm = `1 / (time_res · 2 · zeta)`; patterns are planed into layers
  of `layer_thickness`, each instruction writing `min(remaining, layer)` steps.

Reproduced pyMPSG quirks: strict inequalities in the depth mappers
(`r_i < r < r_o` — the exact center of circle/cone gets no depth), and duplicate
points are kept where pyMPSG keeps them. Where pyMPSG itself crashes (assertion for
`time_res` not a multiple of 100), FIB-o-matic instead writes the `,50ns` header
form and supports 25/50 ns directly.

## Tests

Reference regeneration (optional — needs a pyMPSG checkout; edit the path at the top
of `tests/gen_ref.py`; it stubs matplotlib/tabulate so no extra Python deps):

```sh
python3 tests/gen_ref.py && python3 tests/dump_instr.py
```

The four node test suites (no deps beyond Node ≥ 16):

```sh
node tests/test_core.mjs   # parse refs, compare generated instructions, check export
node tests/test_prod.mjs   # compare production export with Y-mirrored refs
node tests/test_stl.mjs    # STL parse/slice/depth, chamfer
node tests/test_ui.mjs     # headless DOM smoke test (image load, drop, generate)
```

## Browser support

Any browser from ~2020 or later (Chrome/Edge 80, Safari 13.1, Firefox 72 — the
app's JS won't even parse on older ones). For fully correct styling of the viewer
and sliders, ~2021+. Works offline and from `file://`.

## Notes

- Calibrate `translation_factor` for your microscope (write a known pattern at a
  known zoom and measure it) — pyMPSG ships 207200 and notes 127750 also seen.
- Depth resolution per dwell step is shown in the setup panel; if your layer/depths
  fall below one step, generation refuses with an explanatory hint.

## License

FIB-o-matic (this repository's code) is MIT-licensed — see `LICENSE`.
It is based on pyMPSG (© 2025 René Vollmer, Apache License 2.0 — full text in
`LICENSE-APACHE-2.0.txt`); no pyMPSG source code is included, but the
attribution/license notice travels in the header of `index.html`.

*Made by Steve Zeltmann — [sezeltmann.com](https://sezeltmann.com)*
