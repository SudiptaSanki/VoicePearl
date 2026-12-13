/**
 * In-browser OCR for scanned pages. The OCR engine itself is loaded from a
 * public CDN on first use (and cached by the browser); the image being
 * scanned is processed locally and never uploaded anywhere.
 */

const TESSERACT_CDN =
  'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.esm.min.js';

interface OcrWorker {
  recognize(image: Blob): Promise<{ data: { text: string } }>;
  terminate(): Promise<unknown>;
}

type CreateWorker = (
  lang: string,
  oem: unknown,
  options: { logger?: (message: { status: string; progress: number }) => void },
) => Promise<OcrWorker>;

interface OcrModule {
  createWorker?: CreateWorker;
  default?: { createWorker?: CreateWorker };
}

export async function recogniseImage(
  image: Blob,
  onProgress?: (percent: number) => void,
): Promise<string> {
  const mod = (await import(/* @vite-ignore */ TESSERACT_CDN)) as unknown as OcrModule;
  const createWorker = mod.createWorker ?? mod.default?.createWorker;
  if (!createWorker) throw new Error('OCR engine did not load.');
  const worker = await createWorker('eng', undefined, {
    logger: (message) => {
      if (message.status === 'recognising text' && typeof message.progress === 'number') {
        onProgress?.(Math.round(message.progress * 100));
      }
    },
  });
  try {
    const result = await worker.recognize(image);
    return result.data.text;
  } finally {
    await worker.terminate();
  }
}
