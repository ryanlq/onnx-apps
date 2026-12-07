/**
 * 按最长边限制图片尺寸，避免移动端 canvas / ONNX 张量占用过高导致页面被系统回收。
 * 仅由移动端（窄屏）调用，桌面端保留原图分辨率；由调用方判断设备宽度。
 * MI-GAN 在浏览器里会同时持有：两张 canvas、RGBA ImageData、NCHW 张量和结果 DataURL；
 * 1200 万像素的照片很容易突破 iOS Safari 的单页内存上限。
 */
export interface DownscaledFile {
  file: File;
  resized: boolean;
}

export async function downscaleImageFile(
  file: File,
  maxSide = 1600,
): Promise<DownscaledFile> {
  const objectUrl = URL.createObjectURL(file);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("无法读取图片"));
      image.src = objectUrl;
    });

    const longest = Math.max(img.naturalWidth, img.naturalHeight);
    if (!longest || longest <= maxSide) {
      return { file, resized: false };
    }

    const scale = maxSide / longest;
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return { file, resized: false };
    ctx.drawImage(img, 0, 0, width, height);

    // PNG 保留透明通道；照片统一转 JPEG，内存占用更小
    const usePng = file.type === "image/png";
    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(
        resolve,
        usePng ? "image/png" : "image/jpeg",
        usePng ? undefined : 0.92,
      );
    });
    if (!blob) return { file, resized: false };

    const name = file.name.replace(/\.[^.]+$/, "") + (usePng ? ".png" : ".jpg");
    return {
      file: new File([blob], name, {
        type: usePng ? "image/png" : "image/jpeg",
      }),
      resized: true,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
