import { createWorker } from "tesseract.js";
import * as pdfjsLib from "pdfjs-dist";
import pdfWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url";

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

async function fileToImage(file) {
  if (file.type.startsWith("image/")) return URL.createObjectURL(file);
  if (file.type !== "application/pdf") throw new Error("Please upload a PDF or image file.");
  const bytes = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: bytes }).promise;
  const page = await pdf.getPage(1);
  const viewport = page.getViewport({ scale: 2 });
  const canvas = document.createElement("canvas");
  canvas.width = viewport.width;
  canvas.height = viewport.height;
  await page.render({ canvasContext: canvas.getContext("2d"), viewport }).promise;
  return canvas.toDataURL("image/png");
}

export async function scanTicket(file, onProgress = () => {}) {
  const image = await fileToImage(file);
  const worker = await createWorker("eng", 1, {
    logger: message => {
      if (message.status === "recognizing text") onProgress(Math.round(message.progress * 100));
    }
  });
  try {
    const result = await worker.recognize(image);
    return result.data.text;
  } finally {
    await worker.terminate();
    if (image.startsWith("blob:")) URL.revokeObjectURL(image);
  }
}

function firstMatch(text, patterns) {
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match?.[1]) return match[1].trim().replace(/\s{2,}/g, " ");
  }
  return "";
}

export function extractTicketFields(raw) {
  const text = raw.replace(/\r/g, "\n");
  const passenger = firstMatch(text, [
    /(?:passenger(?:\s*name)?|name)\s*[:\-]\s*([A-Z][A-Z .'-]{2,})/i
  ]);
  const pnr = firstMatch(text, [/(?:PNR|booking\s*(?:id|reference)|ticket\s*(?:no|number))\s*[:#\-]?\s*([A-Z0-9]{5,})/i]);
  const destination = firstMatch(text, [
    /(?:to|destination|arrival(?:\s*station)?)\s*[:\-]\s*([A-Z][A-Z .,'()-]{2,})/im,
    /(?:DESTINATION)\s*\n\s*([A-Z][A-Z .,'()-]{2,})/i
  ]);
  const date = firstMatch(text, [
    /(?:journey\s*date|departure\s*date|date)\s*[:\-]?\s*(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4})/i,
    /\b(\d{1,2}\s+[A-Z]{3,9}\s+20\d{2})\b/i
  ]);
  const time = firstMatch(text, [
    /(?:departure\s*time|time)\s*[:\-]?\s*(\d{1,2}:\d{2}\s*(?:AM|PM)?)/i,
    /\b(\d{1,2}:\d{2}\s*(?:AM|PM))\b/i
  ]);
  return { passenger, pnr, destination, date, time };
}