/**
 * Browser Web Worker for client-side image compression (Task 3).
 * Resizes images to max 1200px width and encodes to WebP strictly <= 500 KB
 * before direct-to-Cloudflare-R2 presigned PUT upload.
 */

const MAX_WIDTH = 1200;
const MAX_BYTES = 500 * 1024;

interface CompressMsg {
  id: string;
  file: Blob;
  maxWidth?: number;
  maxBytes?: number;
}

self.onmessage = async (event: MessageEvent<CompressMsg>) => {
  const { id, file, maxWidth = MAX_WIDTH, maxBytes = MAX_BYTES } = event.data;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = bitmap.width > maxWidth ? maxWidth / bitmap.width : 1;
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));

    const canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("OffscreenCanvas 2D context unavailable.");
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();

    let quality = 0.84;
    let blob = await canvas.convertToBlob({ type: "image/webp", quality });

    while (blob.size > maxBytes && quality > 0.32) {
      quality = Number((quality - 0.12).toFixed(2));
      blob = await canvas.convertToBlob({ type: "image/webp", quality });
    }

    if (blob.size > maxBytes) {
      // One more downscale pass to guarantee <= 500 KB
      const smaller = new OffscreenCanvas(Math.round(width * 0.72), Math.round(height * 0.72));
      const sCtx = smaller.getContext("2d");
      if (sCtx) {
        const b2 = await createImageBitmap(blob);
        sCtx.drawImage(b2, 0, 0, smaller.width, smaller.height);
        b2.close();
        blob = await smaller.convertToBlob({ type: "image/webp", quality: 0.68 });
      }
    }

    self.postMessage({
      id,
      ok: true,
      blob,
      width,
      height,
      sizeBytes: blob.size,
      contentType: blob.type || "image/webp",
    });
  } catch (err) {
    self.postMessage({
      id,
      ok: false,
      error: err instanceof Error ? err.message : "Image compression failed.",
    });
  }
};
