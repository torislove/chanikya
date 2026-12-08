/**
 * Off-thread client-side image compression using imageCompressWorker.
 * Resizes images to max 1200px width and WebP <= 500 KB before upload.
 */
export async function compressImageForUpload(file: File): Promise<File> {
  if (typeof Worker === "undefined" || !file.type.startsWith("image/") || file.type === "image/gif") {
    return file;
  }
  return new Promise<File>((resolve) => {
    try {
      const worker = new Worker(new URL("../workers/imageCompressWorker.ts", import.meta.url), {
        type: "module",
      });
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const timer = window.setTimeout(() => {
        worker.terminate();
        resolve(file);
      }, 6000);

      worker.onmessage = (e: MessageEvent<{ id: string; ok: boolean; blob?: Blob }>) => {
        if (e.data?.id !== id) return;
        window.clearTimeout(timer);
        worker.terminate();
        if (e.data.ok && e.data.blob && e.data.blob.size > 0 && e.data.blob.size < file.size) {
          const cleanName = file.name.replace(/\.[^.]+$/, "") + ".webp";
          resolve(new File([e.data.blob], cleanName, { type: "image/webp" }));
        } else {
          resolve(file);
        }
      };
      worker.onerror = () => {
        window.clearTimeout(timer);
        worker.terminate();
        resolve(file);
      };
      worker.postMessage({ id, file });
    } catch {
      resolve(file);
    }
  });
}
