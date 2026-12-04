import "server-only";
import path from "node:path";

export type SourceFile = { data: Buffer; mimeType: string };

export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"] as const;
const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

/** Text from Word, Excel and plain-text files. Returns null for PDFs and images. */
export async function officeText(file: SourceFile): Promise<string | null> {
  const { data, mimeType } = file;
  if (mimeType === "application/pdf" || (IMAGE_TYPES as readonly string[]).includes(mimeType)) return null;
  if (mimeType === DOCX) {
    const mammoth = await import("mammoth");
    return (await mammoth.extractRawText({ buffer: data })).value;
  }
  if (mimeType === XLSX) {
    const ExcelJS = (await import("exceljs")).default;
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(data as unknown as ArrayBuffer);
    return wb.worksheets
      .map((ws) => {
        const rows: string[] = [];
        // Cells joined with double spaces so each row reads like a printed report line.
        ws.eachRow((row) => rows.push((row.values as unknown[]).slice(1).map((v) => String(v ?? "")).join("  ")));
        return rows.join("\n");
      })
      .join("\n\n");
  }
  // CSV: commas/semicolons/tabs become spacing so rows parse like report lines.
  const text = data.toString("utf8");
  return mimeType === "text/csv" ? text.replace(/[,;\t]/g, "  ") : text;
}

// ---- Local OCR (free, runs on this machine) ----

async function ocrImages(images: Buffer[]): Promise<string[]> {
  const { createWorker } = await import("tesseract.js");
  // English language data ships with the app (@tesseract.js-data/eng), so no download is needed.
  const langPath = path.join(process.cwd(), "node_modules", "@tesseract.js-data", "eng", "4.0.0_best_int");
  const worker = await createWorker("eng", 1, { langPath, gzip: true, cachePath: path.join(process.cwd(), ".ocr-cache") });
  try {
    // Keep runs of spaces so table columns stay separated.
    await worker.setParameters({ preserve_interword_spaces: "1" });
    const out: string[] = [];
    for (const img of images) out.push((await worker.recognize(img)).data.text);
    return out;
  } finally {
    await worker.terminate();
  }
}

/** Page texts of a PDF: uses its text layer, and OCRs pages that have none (scans). */
async function pdfPages(data: Buffer): Promise<string[]> {
  const { getDocumentProxy, renderPageAsImage } = await import("unpdf");
  const pdf = await getDocumentProxy(new Uint8Array(data));
  const pages: string[] = [];
  const needOcr: number[] = [];
  for (let n = 1; n <= pdf.numPages; n++) {
    const page = await pdf.getPage(n);
    const content = await page.getTextContent();
    // Rebuild lines from text positions so table rows stay on one line.
    const rows = new Map<number, { x: number; s: string }[]>();
    for (const item of content.items as { str: string; transform: number[] }[]) {
      if (!item.str?.trim()) continue;
      const y = Math.round(item.transform[5] / 3) * 3;
      rows.set(y, [...(rows.get(y) ?? []), { x: item.transform[4], s: item.str }]);
    }
    const text = [...rows.entries()]
      .sort((a, b) => b[0] - a[0])
      .map(([, items]) => items.sort((a, b) => a.x - b.x).map((i) => i.s.trim()).join("  "))
      .join("\n");
    pages.push(text);
    if (text.replace(/\s/g, "").length < 40) needOcr.push(n);
  }
  if (needOcr.length) {
    const images = await Promise.all(
      needOcr.map(async (n) =>
        Buffer.from(await renderPageAsImage(pdf, n, { canvasImport: () => import("@napi-rs/canvas"), scale: 2.5 })),
      ),
    );
    const texts = await ocrImages(images);
    needOcr.forEach((n, i) => (pages[n - 1] = texts[i]));
  }
  return pages;
}

/** Text of each page of any supported file, read entirely on this machine. */
export async function localPages(file: SourceFile): Promise<string[]> {
  const office = await officeText(file);
  if (office != null) return [office];
  if (file.mimeType === "application/pdf") return pdfPages(file.data);
  return ocrImages([file.data]);
}
