// Round 3, from the 19 December freelancer session: clients send briefs as PDFs, and she was not
// going to retype one. The file is read here in the browser. Nothing is uploaded and nothing is kept.

export const FILE_ACCEPT = ".pdf,.txt,.md,text/plain,application/pdf";
export const MAX_FILE_BYTES = 10 * 1024 * 1024;

export const SCANNED = "There is no text inside this PDF, so it is most likely a scan or a photo. Open it and copy the words in.";
export const TOO_BIG = "That file is over 10 MB. Save a smaller one, or copy the words in.";
export const WRONG_KIND = "BriefReady reads PDF and plain text files. For anything else, copy the words in.";
export const UNREADABLE = "That file could not be read. Open it and copy the words in.";

/** The spacing a PDF gives back is not the spacing a person wrote. */
export const tidy = (text: string) =>
  text.replace(/\r/g, "").replace(/[ \t\u00a0]+/g, " ").replace(/ ?\n ?/g, "\n").replace(/\n{3,}/g, "\n\n").trim();

/** A page of pictures gives back punctuation and nothing else. */
export const hasWords = (text: string) => /[\p{L}\p{N}]/u.test(text);

export const isPdf = (name: string, type: string) => name.toLowerCase().endsWith(".pdf") || type === "application/pdf";
export const isPlainText = (name: string, type: string) => /\.(txt|md)$/i.test(name) || type.startsWith("text/");

async function textOfPdf(data: ArrayBuffer): Promise<string> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
  // Only the words are wanted, so no fonts are loaded and nothing is drawn.
  const task = pdfjs.getDocument({ data, disableFontFace: true, useSystemFonts: false });
  try {
    const doc = await task.promise;
    let out = "";
    for (let page = 1; page <= doc.numPages; page++) {
      const content = await (await doc.getPage(page)).getTextContent();
      out += content.items.map((item) => ("str" in item ? item.str + (item.hasEOL ? "\n" : "") : "")).join("") + "\n\n";
    }
    return out;
  } finally {
    await task.destroy();
  }
}

export type Read = { text: string } | { error: string };

/** Reads a brief the client sent as a file. The file never leaves the browser. */
export async function readBrief(file: File): Promise<Read> {
  if (file.size > MAX_FILE_BYTES) return { error: TOO_BIG };
  const { name, type } = file;
  if (isPlainText(name, type)) {
    const text = tidy(await file.text());
    return hasWords(text) ? { text } : { error: UNREADABLE };
  }
  if (!isPdf(name, type)) return { error: WRONG_KIND };
  try {
    const text = tidy(await textOfPdf(await file.arrayBuffer()));
    return hasWords(text) ? { text } : { error: SCANNED };
  } catch {
    return { error: UNREADABLE };
  }
}
