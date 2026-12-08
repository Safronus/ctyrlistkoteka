import { describe, expect, it } from "vitest";
import { Cell, Workbook, Worksheet } from "documonster/excel";
import {
  DROP_SHEET_NAME,
  buildDropXlsx,
  parseDropXlsx,
  type DropXlsxRow,
} from "./dropXlsx";

/** What the callers hand to parseDropXlsx: an exact ArrayBuffer, not a
 *  Buffer's shared pool (a pooled slab carries foreign bytes around the
 *  zip and the reader rightly refuses it). */
function exact(buf: Buffer): ArrayBuffer {
  return buf.buffer.slice(
    buf.byteOffset,
    buf.byteOffset + buf.byteLength,
  ) as ArrayBuffer;
}

function row(i: number, over: Partial<DropXlsxRow> = {}): DropXlsxRow {
  return {
    ordinal: i,
    findId: 30000 + i,
    area: "Zlín",
    status: "PREPARED",
    placedBy: "Míša",
    lat: 49.2245,
    lng: 17.6712,
    headingCs: `Nadpis ${i} – čtyřlístek`,
    headingEn: `Heading ${i}`,
    bodyCs: "Text\nna dva řádky",
    bodyEn: "",
    bonusCs: "",
    bonusEn: "",
    qrTitle: "Najdi mě",
    qrCaption: "",
    sizeCm: "",
    hintCs: "U lavičky",
    hintEn: "",
    hintPublished: true,
    landingUrl: `https://example.test/d/${i}`,
    note: "poznámka týmu",
    ...over,
  };
}

describe("buildDropXlsx → parseDropXlsx round trip", () => {
  it("reads back exactly what it wrote, and stops at the legend", async () => {
    const rows = [
      row(1, { sizeCm: "4,5" }),
      row(2, { status: "HIDDEN", hintPublished: false, area: "Otrokovice" }),
      row(3, { lat: null, lng: null }),
    ];
    const buf = await buildDropXlsx("Sada", ["Zlín", "Otrokovice"], ["Míša"], rows);
    const parsed = await parseDropXlsx(exact(buf));

    expect(parsed.errors).toEqual([]);
    expect(parsed.rows.map((r) => r.findId)).toEqual([30001, 30002, 30003]);

    const [a, b, c] = parsed.rows;
    expect(a!.values).toMatchObject({
      headingCs: "Nadpis 1 – čtyřlístek",
      bodyCs: "Text\nna dva řádky",
      status: "PREPARED",
      sizeCm: 4.5,
      hintPublished: true,
      note: "poznámka týmu",
      lat: 49.2245,
      lng: 17.6712,
    });
    expect(b!.values).toMatchObject({
      status: "HIDDEN",
      hintPublished: false,
      area: "Otrokovice",
    });
    expect(c!.values).toMatchObject({ lat: null, lng: null });
    // Read-only columns never come back.
    expect(a!.values).not.toHaveProperty("landingUrl");
    expect(a!.values).not.toHaveProperty("ordinal");
  });

  it("keeps the sheet structure the crew relies on", async () => {
    const buf = await buildDropXlsx("Sada", ["Zlín"], ["Míša"], [row(1)]);
    const wb = await Workbook.read(exact(buf));
    const ws = Workbook.getWorksheet(wb, DROP_SHEET_NAME);
    expect(ws).toBeDefined();

    // Group band on row 1, field names on row 2, data from row 3.
    expect(Cell.getValue(ws!, 1, 1)).toBe("Kus");
    expect(Cell.getValue(ws!, 2, 2)).toBe("Číslo čtyřlístku");
    expect(Cell.getValue(ws!, 3, 2)).toBe(30001);

    // Protected, with the editable cells unlocked and the find number
    // column still editable (only the ref columns are locked).
    expect(ws!.sheetProtection?.sheet).toBe(true);
    expect(Cell.getProtection(ws!, 3, 2)?.locked).toBe(false);

    // The status dropdown survives the write.
    expect(Cell.getValidation(ws!, 3, 4)).toMatchObject({ type: "list" });

    expect(Workbook.listWorksheets(wb).map((s) => Worksheet.getName(s))).toEqual([
      DROP_SHEET_NAME,
      "Návod",
    ]);
  });
});

describe("parseDropXlsx", () => {
  it("refuses a sheet without the find-number column", async () => {
    const wb = Workbook.create();
    const ws = Workbook.addWorksheet(wb, DROP_SHEET_NAME);
    Cell.setValue(ws, 1, 1, "Něco jiného");
    const bytes = await Workbook.toBuffer(wb);
    const parsed = await parseDropXlsx(exact(Buffer.from(bytes)));
    expect(parsed.rows).toEqual([]);
    expect(parsed.errors[0]).toMatch(/Číslo čtyřlístku/);
  });

  it("reads rich text, formula results and duplicates like a Google export", async () => {
    const wb = Workbook.create();
    const ws = Workbook.addWorksheet(wb, DROP_SHEET_NAME);
    // Old export: headers on row 1.
    ["Číslo čtyřlístku", "Nadpis CZ", "Poznámka týmu"].forEach((h, i) =>
      Cell.setValue(ws, 1, i + 1, h),
    );
    Cell.setValue(ws, 2, 1, { formula: "30000+11", result: 30011 });
    Cell.setValue(ws, 2, 2, {
      richText: [{ text: "Tučný ", font: { bold: true } }, { text: "nadpis" }],
    });
    Cell.setValue(ws, 2, 3, { formula: 'CONCAT("a","b")', result: "ab" });
    Cell.setValue(ws, 3, 1, "30011");
    const bytes = await Workbook.toBuffer(wb);

    const parsed = await parseDropXlsx(exact(Buffer.from(bytes)));
    expect(parsed.rows).toEqual([
      { findId: 30011, values: { headingCs: "Tučný nadpis", note: "ab" } },
    ]);
    expect(parsed.errors).toEqual(["Řádek 3: číslo 30011 je v souboru dvakrát."]);
  });
});
