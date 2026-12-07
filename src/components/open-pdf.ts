// Opens a PDF in the browser. Nothing is sent anywhere.
import type { PDFDocumentProxy } from "pdfjs-dist";
export const MAX_BYTES = 25 * 1024 * 1024;

export async function openPdf(bytes: Uint8Array): Promise<PDFDocumentProxy> {
  const pdfjs = (await import("pdfjs-dist/legacy/build/pdf.mjs")) as unknown as typeof import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdfjs/pdf.worker.min.mjs";
  try {
    return await pdfjs.getDocument({ data: bytes, standardFontDataUrl: "/pdfjs/standard_fonts/", cMapUrl: "/pdfjs/cmaps/", verbosity: 0 }).promise;
  } catch (e) {
    const name = (e as Error)?.name;
    throw new Error(name === "PasswordException" ? "That PDF has a password. Save a copy without one and try again." : "That PDF couldn't be opened. It may be damaged.");
  }
}

export async function bytesOf(file: File): Promise<Uint8Array> {
  if (file.size > MAX_BYTES) throw new Error("That file is over 25 MB. Accounts are usually under 2 MB.");
  const b = new Uint8Array(await file.arrayBuffer());
  if (!new TextDecoder("latin1").decode(b.subarray(0, 1024)).includes("%PDF-")) throw new Error("That isn't a PDF. In Word or Excel, use Save as PDF first.");
  return b;
}

export async function fingerprint(b: Uint8Array) {
  const h = new Uint8Array(await crypto.subtle.digest("SHA-256", b as BufferSource));
  return [...h].map((x) => x.toString(16).padStart(2, "0")).join("");
}
