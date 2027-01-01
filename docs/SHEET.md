# Try LoomTrace with a spreadsheet

The **Try 8 wires** button in the offline viewer opens the same fictional data as [sheet-demo.csv](../examples/sheet-demo.csv). The example contains eight loose leads, eight accessible contacts, three passes and an independent fictional schedule. The demo can run entirely on the technician’s computer.

1. Select **B002**. The observations agree on **A007**. The schedule links B002 to **J9.02**. This is a candidate for independent checking.
2. Select **B004**. One pass has no reading. The proposed pair stays blank. **B003** has no response in any pass.
3. Select **Rechecks**. There are three items, including **A005**, which was never seen. The two contacts and one lead need investigation. This does not prove there are three faults or that A005 belongs to B003.
4. Detach the reference. The path at B002 is still observed, and the reference column is blank. Use **Try 8 wires** to restore the example.
5. To see a conflict, select **Attach check**, then **Fill sample check**. The fictional record says B002 should reach A008. Review the example, tick the confirmation and choose **Check pairs**. The readings already put A008 at B001, so both B001 and B002 are held. A conflicting check cannot establish which label is right.
6. Use **Save review** to keep a scan and its attached reference together. Open the resulting LT-REVIEW JSON with **Open scan**. Confirm the reference after checking that it still applies. The reader recomputes all decisions on load.

## Use a new sheet

Select **Import sheet**, choose a size, choose whether to include a reference and download the blank CSV. It starts with one contact per lead. For branches, change the contact inventory and add one row per extra contact in both sections. Replace all example IDs and fill in the metadata. Configure ID cells as text in your spreadsheet to preserve leading zeros. Preserve the tester's original raw files. The LT-SHEET table is a specific import format. Proprietary files need mapping first.

Keep the order of the sections. These examples use the fictional dataset.

| First cell | Other cells, in order |
| --- | --- |
| LT-SHEET | 1 |
| scan | demo, Training-8, BENCH-8, A, mating, clear |
| leads | All planned loose end IDs in one cell, separated by a vertical bar |
| contacts | All planned contact IDs in one cell, separated the same way |
| contact | pass1, pass2, pass3 |
| B001 and so on | One reading per pass for this contact |
| reference | Training-map, BENCH-8, A, mating, FICTIONAL-01, REVIEWER |
| terminals | All expected original terminal IDs separated by a vertical bar |
| contact | terminal |
| B001 and so on | One independently documented terminal ID for this contact |
| END | No further data |

- Scan metadata means source, specimen ID, design ID, revision, view and idle result. Use **demo** for fictional observations or **import** for real data. Choose **mating** or **wire** for the view of the common contact. Record **clear** or **fault** for a measured idle check. Never invent a check or duplicate one pass to make up a second.
- Supply 2–32 independent passes with consecutively numbered headings. Use a dash for a completed test with no response. Use a vertical bar between simultaneous hits such as `A002|A007`. Blank readings are errors.
- Reference metadata means distinct reference ID, design ID, revision, view, document ID and reviewer ID. If you lack a reviewed terminal schedule, omit the entire block from reference through the final terminal row. Keep END. You can still review paths and later attach a separately measured or documented reference in JSON.
- The current comparison requires equal numbers of leads and distinct reference terminals. Each contact must occur once in each section. Different row orders are fine. Physical label identity, orientation and compatibility must be verified independently.
- Use comma-separated UTF-8 files or paste a tab-separated spreadsheet selection, starting at the first cell. Empty right-hand padding is allowed. IDs are case sensitive. Use the ID syntax in [DATA.md](DATA.md). The worksheet limit is 4 MB, 512 leads and 1,024 contacts. A sheet represents one scope and does not include separate meter data or audits. Use LT3 JSON for those.
- The review and recheck CSV exports are reports. Keep the input sheet separately. For a measured sample keep the raw files, review records and full report together. Reports can contain private data. Review everything before sharing.

Rechecks are a starting list. A single issue can affect several rows, and the main reason shown for a group may mask additional issues. An idle fault rejects the entire capture. Even an empty list does not prove the labels are right. Review candidates independently. Do not use the results to repin or energise a vehicle.
