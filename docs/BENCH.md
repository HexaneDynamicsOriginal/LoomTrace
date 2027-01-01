# LT16 rev A • Bench experiment

**Scope limited to short, loose, passive scrap jumpers on an isolated work surface.** Keep the reader off all automotive wiring, even a removed vehicle loom. No ECU, sensors, battery, external supply, active components, pyrotechnic circuits or other instruments. USB powers the Pico. There is no galvanic isolation, overvoltage protection, insulation test or calibrated resistance channel. Unplug all USB cables before changing wiring. Normal use of the loose passive test tip on the labelled scrap contacts is the only powered contact change.

For the easiest one-board trial, follow [the console guide](LT16.md). The host workflow below is an alternative for one or several boards. It uses its own qualification record.

## First build without ordering a board

Use an original Raspberry Pi Pico H (RP2040) with headers, a breadboard, a USB data cable, 17 separate 1 kΩ resistors, jumpers and labels. Verify pin numbers against the [Pico pinout](https://datasheets.raspberrypi.com/pico/Pico-R3-A4-Pinout.pdf). USB faces up, components facing you. Physical header pin 1 is top left.

1. Put a resistor between each GPIO GP0–GP15 and a separate isolated breadboard row. Label the free rows CH01–CH16. Numbering is one-based on J3. Use `hardware/channels.csv` for the actual pin positions. Physical pins 3, 8, 13 and 18 are grounds, so never count straight through them.
2. Connect the seventeenth resistor between Pico GND and one insulated probe wire with a small exposed tip. That is J4. Never use a positive power pin. J5 is a fixture ground link for future multi-board testing and is unused in the first build.
3. Use only the first eight labelled rows at first. Leave the other input rows open. Confirm the layout with power disconnected. Check for adjacent shorts and the correct resistor paths with the Pico removed. Remove any meter before inserting and powering the Pico.
4. On a dedicated board, follow [Raspberry Pi’s MicroPython instructions](https://www.raspberrypi.com/documentation/microcontrollers/micropython.html). Back up any existing board files before changing firmware. Save firmware/main.py on the Pico as main.py. Reset it and close Thonny or any other serial console. Only the capture process should own the port.

## Host setup and dry run

On Zorin or similar Linux systems, run in the unpacked project folder. The dry run needs only Python 3.10+. The two final lines require Node 18+ and use fictional data.

```sh
python3 software/probe.py rehearse examples/plan-8.json rehearsal-local.json
node software/score.cjs rehearsal-local.json examples/blind-key-demo.json
node tests/logic.cjs
```

The physical logger needs pySerial. Use a dedicated Python environment. Confirm which port belongs to this Pico. Never point the program at unrelated serial devices.

```sh
python3 -m venv .venv
.venv/bin/python -m pip install pyserial==3.5
.venv/bin/python -m serial.tools.list_ports -v
```

## Qualification and first capture

The example below assumes the Pico is on /dev/ttyACM0. Substitute its actual port. Use fresh output filenames. Start with no test sample attached. Attach the same individually labelled, otherwise floating fixture leads you will use later.

```sh
.venv/bin/python software/probe.py qualify examples/plan-8.json fixture-01.json --ports /dev/ttyACM0
```

The reader will call out lead IDs in a shuffled order. Put the passive J4 tip against the indicated fixture lead, press Enter and keep the probe in place while both readings complete. Lift when prompted, then press Enter again. It must see only the expected channel and must return to idle. Check every actual label against an independently recorded physical map. Do not move the channel labels between qualification and acquisition.

Unplug USB. Have a second person connect each loose lead to a labelled B contact using a hidden one-to-one permutation of eight short scrap jumpers. They should write down the wiring before revealing anything. Reconnect the same Pico and re-check the selected port. A qualification file is a record of a past check, not proof that the fixture has remained unchanged. Repeat qualification if anything moved.

```sh
.venv/bin/python software/probe.py capture examples/plan-8.json scan-01.json --qualification fixture-01.json --ports /dev/ttyACM0
```

Now touch the named B contacts, one at a time. The host checks idle, records the observation, checks release, and repeats in different orders. The default is three passes. A stable empty response is recorded as no path. Unstable data inside a visit, a bad serial frame or a non-idle fixture stops the run. Keep partial .events logs for diagnosis. A partial log is never eligible as a scan. Use a fresh output name after an abort.

Open the completed LT3 file in the viewer. Without a reference, a unique stable path can only be listed as observed. Score against your separately recorded key after saving the capture. Copy the format of `examples/blind-key-demo.json` using the real plan ID and actual contacts. Use null for an expected hold. Keep all measurements, mismatches and aborted runs. Never generate the answer key from the measurement itself.

```sh
node software/score.cjs scan-01.json independent-key.json
```

The scorer grades current-side observations before reference comparison. Coverage is the fraction of contacts assigned. Precision is the number of correct observed assignments divided by the number assigned, or null if none were assigned. Errors list contact, expectation and observation. A perfect score against a bad key is still a bad measurement.

## Suggested blind trial

| Collection | Trials | Expected outcome |
| --- | ---: | --- |
| New random eight-lead permutations | 10 | Eight correct assignments per trial |
| Remove each of the eight links individually | 8 | One hold each, remaining seven correct |
| Link every unordered pair of B rows, one pair at a time | 28 | Both contacts held, remaining six correct |
| Two intentionally wrong paper labels | 1 | Expose the error with an independent check. Never treat this as a clean run. |
| Recheck the empty fixture | 1 | Every input released at rest |

Disconnect USB before each layout change. Count aborts, wrong assignments, unexpected holds and technician time. Investigate any failure before scaling. Use the same physical ground truth to time a manual baseline, including setup and independent checking. Do not claim a speed improvement or general reliability from these small trials.

## Scaling and limits

After a single module is proven, the host can address up to 16 explicit USB ports, one module per 16 monitored ends. Use the same host and a suitable powered USB hub. With all USB cables out, link J5 common grounds within this single fixture only. Do not link positive rails. Use one J4 probe across the fixture. Check grounds and cable strain relief before power. Requalify using the same board order and update the lead plan. A separate, qualified check of grounding and USB power is needed before a multi-module trial. Board order maps consecutive blocks of 16 lead IDs to GP0–GP15. Leave unused channels open. Six modules give 96 positions for the 86-lead illustration. No multi-board assembly has been built.

The script addresses each board in sequence, then in reverse order. Each reply reports the intersection and union of eight samples spaced by 3 ms sleeps. These are not simultaneous readings. Each visit includes three such double sweeps (idle, contact, release). For six boards and 86 contacts at three passes, the programmed sleeps alone total about 223 seconds. USB overhead and human handling add time. This is an estimate from the code, not measured performance.

The reader assumes a few responders at most. Limit experiments to known groups of four or fewer. More than four detected hits stops the run, but a large hidden group can fail to pull any input low. Never rely on this as a protective interlock. The RP2040 datasheet gives 50–80 kΩ pull-ups and a 0.8 V low-input maximum at 3.3 V. With N equal branches the ideal pin voltage is 3.3 × (Rseries + N × Rtip) / (Rpull + Rseries + N × Rtip). At 50 kΩ and both 1 kΩ resistors at +1%, four responders give about 0.303 V and sixteen give 0.844 V. Leakage, contact impedance, cable capacitance, ground offset and noise are excluded. Verify with real measurements before drawing conclusions.

## KiCad review gate

LT16 uses two vertical 1×20 sockets spaced 17.78 mm apart. Orient the Pico USB socket toward the printed USB mark. J1 pad 1 takes Pico physical pin 1. J2 pad 1 accepts Pico physical pin 40. J2 provides mechanical support and no routed signals. The PCB uses compact DIN0204 resistors, 7.62 mm pitch, 0.70 mm drill. Check actual lead diameter, body size, socket height and USB clearance before ordering. Verify 1:1 paper scale and inspect both copper layers in a separate Gerber viewer. The proposed 56 × 66 mm board has no mounting holes, enclosure or external strain relief. The generated files are for review. No production release has been qualified.

## Optional randomized 46-trial study

Start with the single eight-jumper trial above. The two pages in `Bench-cards.pdf` provide paper flags for the A leads and B contacts plus a detachable answer key and timing card. The builder and operator should be different people. Use the physical layout as the source of truth. The generated wiring plan can be wrong if the builder makes a mistake.

For the full experiment, the builder runs the following from the project directory. Use a fresh directory name. The command will refuse to replace an existing study.

```sh
node software/trials.cjs make study-01
```

- The builder keeps `private.json` and `builder.csv` private. Give only `operator.csv` to the operator. It contains 46 randomized trial IDs and timing columns. It does not reveal the layouts.
- For each row, disconnect USB and restore the eight separate paths listed under B001 through B008. Each cell names the A lead that should reach that B contact. Then apply only the stated change. For an open, disconnect the indicated B path and leave the ends separate. For a link, join the two stated B contacts while preserving both paths. Remove any previous link first. Use only the isolated jumper fixture.
- Check the actual physical arrangement against the row and initial the builder column. Keep the layout hidden from the operator. After reconnecting USB, confirm the port and that the qualified fixture labels are unchanged. Requalify the unloaded fixture if its configuration changed.
- Use a fresh operator folder. Set TRIAL to the exact ID in the operator sheet for each run. LT123456-01 below is a placeholder. The optional --id names the trial without changing the qualified fixture plan.

```sh
mkdir scans-01
TRIAL=LT123456-01
.venv/bin/python software/probe.py capture examples/plan-8.json "scans-01/$TRIAL.json" --id "$TRIAL" --qualification fixture-01.json --ports /dev/ttyACM0
```

Run mkdir just once. Keep all aborted attempts and record them in the sheet. Use a separate fresh folder for any retry, retain the original logs and place only the selected raw result into the study folder under its exact trial ID. Record which attempt you used. Keep the same Pico for the whole series. Time the manual baseline independently. Do not show earlier measurements to the person doing the manual test.

After the last run the builder can score the saved raw captures. The command prints JSON and returns 1 when any trial is missing, invalid or inconsistent. Exit 2 indicates a study or command error. Output redirection replaces any file of the same name.

```sh
node software/trials.cjs score study-01 scans-01 > scores-01.json
```

The series covers 10 distinct clean permutations, 8 individual opens and all 28 unordered bridges in shuffled order. The 36 fault cases share one baseline wiring pattern. Perfect agreement in this specific experiment would mean 304 assigned contacts and 64 deliberate holds across 368 rows. This is a target for a controlled study. It gives no accuracy estimate for a vehicle. The scorer checks each raw pass too. Two missing hits cannot substitute for a shared pair. Missing or invalid captures are excluded from precision and coverage, so always inspect scored, matched and discrepancies alongside those ratios. Keep the swapped-label and empty-fixture challenges separate. The program cannot verify that the study was actually blind or that the physical setup followed the plan.
