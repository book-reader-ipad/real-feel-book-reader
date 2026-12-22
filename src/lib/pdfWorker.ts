import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';

let configured = false;
let workerPreloaded = false;

export function ensurePdfWorker(): typeof pdfjsLib {
  if (!configured) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;
    configured = true;
  }
  return pdfjsLib;
}

/**
 * Ensures PDF.js can fall back to its same-thread WorkerMessageHandler if an older
 * iPadOS Safari build, Private Browsing mode, or Content Blocker blocks module Workers.
 * Reuses the already-emitted workerUrl asset so zero extra bytes are bundled.
 */
async function ensureFakeWorkerFallback(): Promise<void> {
  if (workerPreloaded) return;
  const g = globalThis as { pdfjsWorker?: { WorkerMessageHandler?: unknown } };
  if (g.pdfjsWorker?.WorkerMessageHandler) {
    workerPreloaded = true;
    return;
  }
  try {
    const absUrl = new URL(workerUrl, window.location.href).href;
    const mod = (await import(/* @vite-ignore */ absUrl)) as { WorkerMessageHandler?: unknown };
    if (mod?.WorkerMessageHandler) {
      g.pdfjsWorker = mod;
      workerPreloaded = true;
    }
  } catch {
    // leave default workerSrc path
  }
}

export function isPasswordPdfError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { name?: string; message?: string };
  return e.name === 'PasswordException' || /password|encrypted/i.test(e.message ?? '');
}

export function isAbortPdfError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { name?: string; message?: string };
  return (
    e.name === 'AbortException' ||
    e.name === 'RenderingCancelledException' ||
    /Worker was destroyed|transport destroyed/i.test(e.message ?? '')
  );
}

/**
 * Opens a PDF from an ArrayBuffer copy with Safari-safe options:
 * - Legacy PDF.js build includes core-js polyfills for iPadOS 15–18 Safari
 * - useSystemFonts: true renders standard PDF fonts offline cleanly
 * - Automatic retry using same-thread worker if Web Worker initialization fails
 */
export async function openPdfLoadingTask(buffer: ArrayBuffer) {
  const pdfjs = ensurePdfWorker();
  const createTask = (bytes: Uint8Array) =>
    pdfjs.getDocument({
      data: bytes,
      useSystemFonts: true,
      stopAtErrors: false,
    });

  const task = createTask(new Uint8Array(buffer.slice(0)));
  try {
    const doc = await task.promise;
    return { task, doc };
  } catch (err) {
    if (isPasswordPdfError(err) || isAbortPdfError(err)) throw err;
    const msg = err instanceof Error ? err.message : String(err);
    const looksLikeWorkerIssue = /worker|import|mime|script|module|load|failed/i.test(msg);
    if (!looksLikeWorkerIssue) throw err;

    await task.destroy().catch(() => {});
    await ensureFakeWorkerFallback();
    const retryTask = createTask(new Uint8Array(buffer.slice(0)));
    const doc = await retryTask.promise;
    return { task: retryTask, doc };
  }
}
