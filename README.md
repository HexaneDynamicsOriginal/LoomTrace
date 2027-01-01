# LoomTrace Workshop 0.5

An offline comparison tool and proposed passive probe for the Chiron white-wire problem. The kit contains **no Bugatti pin assignments, physical test results, calibration or authority to repair or energise a vehicle**. All examples are fictitious. Only use the Pico experiment with short, loose, unpowered scrap jumpers.

## Start here

[Download the project](https://github.com/HexaneDynamicsOriginal/LoomTrace/archive/refs/heads/main.zip), extract it and open **LoomTrace-Guided.html** in a browser. The six-step walkthrough uses eight fictional wires and needs no hardware. Select **Open workshop** to explore the readings.

- [Watch the 54-second example](LoomTrace-Demo.mp4) recorded with 0.4.
- [Read the illustrated LT16 build guide](LoomTrace-LT16-Guide.pdf) for the unbuilt scrap-wire prototype.

## Try the reader without owning a Pico

Run `python3 practice.py --out trial.csv` with Python 3.10+ in this folder. This runs the same firmware logic against virtual GPIO and labels the results as simulated. Select **Import sheet** in LoomTrace-Workshop.html, choose trial.csv and then **Review sheet**. Load examples/reader-reference-demo.json as the fictional reference. See [LT16 setup and commands](docs/LT16.md) for the build, the interactive rehearsal and the hands-on trial. To check the default simulation from the terminal, run `node software/score.cjs trial.csv examples/reader-key-demo.json` with Node 18+. Expect six correct observations and two deliberate holds.

On one Pico H, the new console mode can guide a complete 8- or 16-wire test and export CSV without the Python host. Type HELP to start. The separate multi-board logger retains the LT3 protocol. **Load reference** now accepts a donor measurement sheet and offers a diagnostic CSV for incompatible records. No automotive testing has been performed.

## Try the eight-wire example

Download **[LoomTrace-Workshop.html](LoomTrace-Workshop.html)** and open it locally. Click **Try 8 wires**, then **B002**. Three passes show A007. A separately documented fictional reference points to J9.02. Now click **B004** to see why a changed reading blocks a match. **Rechecks** lists two contacts and one unseen lead for follow-up.

The viewer accepts a [worksheet](docs/SHEET.md) by CSV or pasted spreadsheet cells, without Python or custom hardware. Start with **Import sheet**. **Save review** preserves the scan and reference together. Open that file with **Open scan**. The [0.3 engineering brief](LoomTrace-Engineering.pdf) still describes the unchanged experimental reader and core comparison method.

## Explore the 86-lead demo

Open **LoomTrace-Workshop.html** in a modern browser. No server, login or installation is needed for the demo. If a preview disables scripts, download and open the file locally. The program makes no network requests and does not retain captures after closing unless you download them.

1. In **Mixed faults**, use **Held only**. Inspect B001, B004 and B006 for a shared path, changed observation and borderline external meter reading. Blank assignments are deliberate.
2. Click the seventh bar, B007. The two contacts B007 and B087 share a lead in this fictional sample. A reference with an identical group lets both rows point to the same terminal. There are 86 leads and 87 contacts in this example.
3. Select **Wrong labels**, then **Swap + audit**. Two consistent wrong labels fool every repeat. A single conflicting independent observation now holds both implicated leads. The audit cannot catch unrelated errors it never checked.
4. Select **Open scan** and choose `examples/tester-demo.json`. Click **Load reference**, then choose `examples/document-demo.json`. Review the two fictional files first and confirm their matching contact labels and view. B001 stays held because its resistance interval crosses the example limit. B002 links A007 to J9.02. Detach the document and compare to `examples/donor-demo.json` to use a measured-style fictional reference instead.
5. With the tester demo and reference still open, select **Attach check** and use `examples/check-demo.json`. The fictional check says B002 should reach A005, which the scanner saw at B003. Both are now held for inspection. Save scan keeps the check in the downloaded JSON. The reference remains a separate file.
6. Export CSV for full evidence, SVG for the connection drawing or Print report for the whole inventory. Filters only affect the view. A held row has no assignment. The observations and raw files must stay with the report.

The default 86 leads come from Mat’s hypothetical example. Neither that count nor the donor compatibility has been established for his vehicle. The new instrument monitors all attached leads while an operator touches labelled contacts one at a time. The former 13-round pulse method is preserved as a legacy reader. The new design trades simultaneous stimulation for simpler fixtures and manual contact visits. It cannot reach an inaccessible connector.

## Where to go next

| File | Purpose |
| --- | --- |
| LoomTrace-Engineering.pdf | Design review, realistic workflow and limits |
| docs/BENCH.md | Pico assembly, bring-up and blind trials |
| docs/Bench-cards.pdf | Printable lead flags, detachable answer key and timing record |
| docs/DATA.md | Contact plan, tester CSV, JSON, reference and independent audit |
| hardware/LT16.kicad_pro | KiCad 10 project, schematic and routed board |
| hardware/LT16-schematic.pdf | Circuit print |
| hardware/review/ | Gerber and Excellon files for independent review before ordering |
| hardware/bom.csv | Parts and INR planning allowances |
| firmware/main.py | MicroPython reader, input-only GPIO, single Pico |
| software/probe.py | Multi-board host, qualification, capture and rehearsal |
| software/convert.py | Import an explicit, normalised tester export |
| software/distance.py | Bound an already measured, isolated reflection |
| software/cli.cjs | Headless CSV report and v0.2 conversion |
| software/score.cjs | Score readings against an independent blind key |
| software/trials.cjs | Randomized blind study with a private key and raw-pass scoring |
| tests/RESULTS.txt | Reproducible test output and negative control |

## Run without hardware

Use Python 3.10+ and Node 18+ from the unpacked project folder. Commands below create new files. The capture tools refuse to overwrite. Shell output redirection will replace a file of the same name, so use a fresh name.

```sh
python3 software/probe.py rehearse examples/plan-8.json trial.json
node software/score.cjs trial.json examples/blind-key-demo.json
node software/cli.cjs report examples/mixed-86.json examples/reference-86.json > review.csv
```

Exit 1 from the review command above is expected. It means the report contains holds, unseen leads or lacks a reference. Exit 0 means that those three flags were absent. Exit 2 indicates invalid input. No exit code certifies a repair.

## Developer checks

```sh
python3 build.py
python3 build_tour.py
node tests/tour.cjs
node tests/logic.cjs
node tests/desk.cjs
node tests/sheet.cjs
node tests/reference.cjs
node tests/console.cjs
python3 tests/reader.py
node tests/trials.cjs
python3 tests/bench.py
python3 tests/electrical.py
```

No third-party dependencies for these checks. The desktop checks use a minimal DOM substitute. Browser layout, printing, firmware on silicon, actual USB timing, electrical tolerance and any automotive application remain unverified. The Pico code needs MicroPython and only the multi-board host requires pySerial.

To check the editable hardware with KiCad 10 and its standard footprints installed, run these commands from the hardware directory. The supplied project uses the KiCad 10 footprint variable. The XML test checks the saved netlist. Re-export it after schematic changes.

```sh
kicad-cli sch erc --exit-code-violations -o check-erc.txt LT16.kicad_sch
kicad-cli pcb drc --schematic-parity --exit-code-violations -o check-drc.txt LT16.kicad_pcb
kicad-cli sch export netlist --format kicadxml -o LT16.xml LT16.kicad_sch
```

The live design files, firmware and software are the editable sources. Generated layout art is a KiCad view of the unpopulated board. No CAD manufacturing or hardware performance guarantee is implied.
