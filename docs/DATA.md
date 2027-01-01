# Measurement and reference contract

## Name the physical positions first

Freeze a plan before measuring. Label every exposed loose end and contact. For B contacts include connector, bank, position and orientation, e.g. `BANK1.J04.03`. Use a labelled photo with the latch indicated and specify **mating** or **wire** view. Keep a second record made without looking at the first. A connector family or copied pin count cannot prove compatibility.

Each ID uses 1–40 ASCII letters, digits, dots, hyphens, underscores or colons and starts with a letter or digit. Case matters. IDs are unique within each side. Use an explicit prefix to preserve leading zeros. Keep separate specimen IDs for sample and reference. Give both the same spec, revision and view only after independently checking them. In the normalised format the view always describes the common B side.

## CSV from an existing tester

A technician can export a connector-to-lead table from suitable equipment and reshape it to this exact schema. No proprietary instrument driver is supplied. The importer accepts one observation per planned contact and pass. A dash means a completed test with no response. A pipe joins multiple leads. Blank or missing observations are errors. Preserve the original raw data.

```csv
pass,contact,hits
1,B001,A006
1,B002,A001|A004
1,B003,-
```

This excerpt is intentionally incomplete. See the complete examples. The importer expects a plan JSON with the same fields as `examples/example-plan.json`. For live use replace every example ID with the real, reviewed inventory. State the actual idle result. Do not mark an unperformed check clear. Supply 2–32 separate passes. Never duplicate a scan to satisfy the requirement. The CSV importer supports up to 256 leads and 1,024 contacts. The JS review engine supports up to 512 leads and 1,024 contacts. The interactive file size limit is 4 MB.

```sh
python3 software/convert.py examples/example-plan.json examples/example.csv new-example.json --passes 3 --idle clear --meters examples/meter.csv --demo
python3 software/convert.py examples/donor-plan.json examples/donor.csv new-donor.json --passes 3 --idle clear --demo
node software/cli.cjs report new-example.json new-donor.json > example-review.csv
```

Keep --demo for synthetic files. Omit it only for real measurements. The source field is declared provenance, not authentication. The reference must be independently measured or transcribed. Submitting the same physical data under two names will yield meaningless comparisons.

## LT3 JSON

| Field | Meaning |
| --- | --- |
| format, source | LT3 and demo, bench or import |
| id, spec, revision, view | Unique specimen, common design, verified revision and B-side view |
| contacts, leads | Ordered inventories. Customer-specific names are allowed within the ID syntax. |
| idleClear | Boolean. A false value holds every row. Missing data is rejected. |
| runs | Array of passes. Each pass is ordered by the contacts array. Each contact holds a list of observed lead IDs, or [] for no path. |
| boards, fixtureChecked | Required by bench source. Ordered hardware IDs, 16 channels per board, and true after fixture challenge |
| ohms | Optional array of separate meter readings |
| audit | Optional independent record and expected contact/lead pairs |

Comparisons use contact names, not row numbers. The reader looks for changes across passes and constructs connected groups across all observations. A stable passive network should give the same set of responding leads at every contact in one group. An inconsistent or changing path holds the entire observed group. Multiple loose ends on a group remain ambiguous, even when repeated. A single lead reaching several contacts needs a matching reference group. A branch with a lost contact holds both the missing path and the changed group.

The reference must contain the same scoped contact set, same number of leads, same spec, revision and view. A measured reference with a missing, inconsistent or ambiguous group or unseen lead is rejected. Mixed simulated and non-simulated sources are rejected. A reference cannot restore a held assignment. A scan with extra or omitted contacts needs a new independently justified plan. Do not silently trim a file to force a match.

## An independent check

Open a scan and click **Attach check**. Use a file with the same id, spec, revision and view as the scan. See `examples/check-demo.json`. Set format to LT-AUDIT. The source is demo for examples or independent for a real check. Name the independent record and list one or more [contact, lead] pairs. Confirm its origin. A conflict can hold extra assignments. **Save scan** downloads a copy with the check embedded. It leaves the original file alone. To try a different check, reopen the original. Re-attach any reference when loading a scan.

You can also add the following audit field to a **copy** of a capture. Preserve the untouched raw capture and the underlying signed or dated witness record.

```json
"audit": {"record":"Blind-check-07","pairs":[["B001","A008"],["B003","A006"]]}
```

Each contact appears at most once. The software will hold both the observed group and any group using the expected lead if the observation conflicts. Existing holds remain. Checking one pair cannot clear a whole assembly. An audit based on the same mistaken labels can also fail.

## Documented mapping

See `examples/document-demo.json`. LT-MAP is a reference only. The terminals array lists one terminal for each B contact in order. Repeated terminal names represent a branch. Every terminal in leads must appear. A document with multiple indistinguishable terminals on the same net is outside this model. Leave it unresolved. Keep document and checkedBy identifiers tied to the original reviewed document. Set source to document for genuine reference data or demo for examples. No software check verifies the reviewer, document, wiring revision or physical orientation.

## Resistance data

Optional CSV header, in ohms, exactly as in `examples/meter.csv`:

```csv
contact,lead,value,u,max,method,instrument,rule
```

Use one result per pair and at most one per contact. Supply a positive uncertainty half-width u and an approved upper limit max with a traceable rule ID. The rule must come from an applicable specification. No default vehicle thresholds exist. Method is 2W or 4W. The Pico does not measure resistance. Use an appropriate external meter on a separate fixture with the Pico removed. Four-wire sensing can exclude lead drops outside the sense points. A two-wire measurement includes those drops unless the measurement process accounts for them.

If value − u exceeds max, the result is over limit. If value + u exceeds max but the lower bound does not, hold as borderline. Otherwise the interval is within this supplied upper limit. A mismatched meter pair holds the affected group and any group using the lead named on the meter record. A missing meter entry means unmeasured. Never treat a candidate as a resistance pass.

## Fault-distance estimate

```sh
python3 software/distance.py 10 1 0.60 0.70
```

This fictional example assumes a known reflection 10 ± 1 ns round trip beyond a calibrated reference plane, with velocity factor between 0.60 and 0.70. The estimated electrical path is 0.809–1.154 m. Distance equals propagation speed times the round trip divided by two. Unidentified reflections, branches, connectors and launch error can invalidate the estimate. No TDR is integrated. A delay cannot assign a missing terminal.

## Legacy v0.2

For two or more complete, independently recorded LT13.1 captures with identical physical labels, run:

```sh
node software/cli.cjs legacy Sample02 FixtureA Rev1 mating pass1.json pass2.json > old-converted.json
```

The old decoder first checks each pulse pattern and each separate sweep. Any unresolved legacy row blocks conversion. Original pass files remain the evidence. Converted rows are marked demo or import. Do not mix the old eight-input arrangement with the new 16-input board protocol.

## Version 0.5 donor checks

A second measured scan can also be loaded as a scan-only LT-SHEET in **Load reference**. A sheet with its own reference is not accepted there. Each donor lead must have a separately recorded, known terminal identity. A fixture label such as A007 only identifies a channel until that relationship is established. A measurement cannot invent an original plug position.

When a structurally valid reference is incompatible, the dialog groups missing and extra contact IDs, plan mismatches, unstable paths, no responses and unseen reference leads. Export **Reference issues** for follow-up. The current review is unchanged on failure. An idle fault takes precedence over unreliable individual readings. Malformed files receive a format error first. No subset of a failed reference is silently accepted. Correct the source through independent checks or repeat the acquisition.
