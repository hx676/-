import { getImageDimensions } from '../../utils/media';

export const getBlobFromUrl = async (url: string): Promise<Blob> => {
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.blob();
  } catch (err) {
    if (url.startsWith('http://') || url.startsWith('https://')) {
      const originalMessage =
        err instanceof Error ? err.message : typeof err === 'string' ? err : 'unknown error';
      throw new Error(
        `读取参考图失败（可能是跨域/CORS 或资源不可访问）：${url}\n` +
          `建议：请先将参考图上传到系统资源接口，或使用当前可访问的图片链接。\n` +
          `原始错误：${originalMessage}`,
      );
    }
    throw err;
  }
};

export const getBase64FromUrl = async (url: string): Promise<string> => {
  if (url.startsWith('data:')) {
    return url.split(',')[1] || '';
  }
  const blob = await getBlobFromUrl(url);
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const res = reader.result;
      resolve((res as string).split(',')[1] || '');
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
};

export const blobToDataURL = (blob: Blob): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
};

export const base64ToBlobUrl = async (base64Data: unknown): Promise<unknown> => {
  try {
    if (!base64Data || typeof base64Data !== 'string') {
      return base64Data;
    }
    if (
      base64Data.startsWith('blob:') ||
      base64Data.startsWith('http://') ||
      base64Data.startsWith('https://')
    ) {
      return base64Data;
    }
    if (base64Data.startsWith('data:')) {
      const res = await fetch(base64Data);
      const blob = await res.blob();
      return URL.createObjectURL(blob);
    }
    return base64Data;
  } catch (e) {
    console.error('Base64转Blob失败', e);
    return base64Data;
  }
};

export const prepareImageForMidjourneyUpload = async (
  imageUrl: string,
  maxSize = 2048,
  maxFileSizeMB = 8,
): Promise<string> => {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';

    img.onload = () => {
      const originalWidth = img.width;
      const originalHeight = img.height;

      let newWidth = originalWidth;
      let newHeight = originalHeight;

      if (originalWidth > maxSize || originalHeight > maxSize) {
        const scale = maxSize / Math.max(originalWidth, originalHeight);
        newWidth = Math.floor(originalWidth * scale);
        newHeight = Math.floor(originalHeight * scale);
        console.log(
          `Midjourney: 缩放图片 ${originalWidth}x${originalHeight} -> ${newWidth}x${newHeight}`,
        );
      }

      const canvas = document.createElement('canvas');
      canvas.width = newWidth;
      canvas.height = newHeight;
      const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, newWidth, newHeight);

      let quality = 0.92;
      let dataUrl = canvas.toDataURL('image/jpeg', quality);

      const base64Length = dataUrl.split(',')[1]?.length || 0;
      const fileSizeMB = (base64Length * 3) / 4 / (1024 * 1024);

      if (fileSizeMB > maxFileSizeMB) {
        console.log(`Midjourney: 图片文件大小 ${fileSizeMB.toFixed(2)}MB 超过限制，降低质量...`);
        quality = 0.75;
        dataUrl = canvas.toDataURL('image/jpeg', quality);
        const newBase64Length = dataUrl.split(',')[1]?.length || 0;
        const newFileSizeMB = (newBase64Length * 3) / 4 / (1024 * 1024);
        console.log(`Midjourney: 降低质量后文件大小 ${newFileSizeMB.toFixed(2)}MB`);
      }

      resolve(dataUrl);
    };

    img.onerror = (error) => {
      console.error('Midjourney: 图片加载失败', error);
      resolve(imageUrl);
    };

    img.src = imageUrl;
  });
};

export const resizeImageForVeo = async (
  imageUrl: string,
  maxWidth = 1920,
  maxHeight = 1920,
): Promise<string> => {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';

    img.onload = () => {
      const originalWidth = img.width;
      const originalHeight = img.height;

      if (originalWidth <= maxWidth && originalHeight <= maxHeight) {
        console.log(`Veo: 图片尺寸 ${originalWidth}x${originalHeight} 无需缩放`);
        if (imageUrl.startsWith('data:')) {
          resolve(imageUrl);
        } else {
          getBase64FromUrl(imageUrl)
            .then((base64) => {
              resolve(`data:image/png;base64,${base64}`);
            })
            .catch(reject);
        }
        return;
      }

      let newWidth = originalWidth;
      let newHeight = originalHeight;

      if (originalWidth > maxWidth || originalHeight > maxHeight) {
        const scale = Math.min(maxWidth / originalWidth, maxHeight / originalHeight);
        newWidth = Math.round(originalWidth * scale);
        newHeight = Math.round(originalHeight * scale);

        newWidth = newWidth % 2 === 0 ? newWidth : newWidth - 1;
        newHeight = newHeight % 2 === 0 ? newHeight : newHeight - 1;
      }

      console.log(`Veo: 缩放图片 ${originalWidth}x${originalHeight} -> ${newWidth}x${newHeight}`);

      const canvas = document.createElement('canvas');
      canvas.width = newWidth;
      canvas.height = newHeight;
      const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, newWidth, newHeight);

      const dataUrl = canvas.toDataURL('image/png', 0.95);
      resolve(dataUrl);
    };

    img.onerror = (e) => {
      console.error('Veo: 图片加载失败', e);
      reject(new Error('图片加载失败'));
    };

    if (imageUrl.startsWith('data:')) {
      img.src = imageUrl;
    } else if (imageUrl.startsWith('blob:')) {
      img.src = imageUrl;
    } else {
      getBlobFromUrl(imageUrl)
        .then((blob) => {
          const blobUrl = URL.createObjectURL(blob);
          img.src = blobUrl;
        })
        .catch(reject);
    }
  });
};

export const normalizeImageBlobToSize = async (
  blob: Blob,
  targetW: number,
  targetH: number,
  mime = 'image/png',
): Promise<Blob> => {
  if (!(blob instanceof Blob) || !targetW || !targetH) return blob;
  return new Promise((resolve) => {
    const img = new Image();
    const objUrl = URL.createObjectURL(blob);
    img.onload = () => {
      try {
        const srcW = img.naturalWidth || img.width || 1;
        const srcH = img.naturalHeight || img.height || 1;

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(objUrl);
          resolve(blob);
          return;
        }
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';

        const scale = Math.max(targetW / srcW, targetH / srcH);
        const drawW = srcW * scale;
        const drawH = srcH * scale;
        const dx = (targetW - drawW) / 2;
        const dy = (targetH - drawH) / 2;
        ctx.clearRect(0, 0, targetW, targetH);
        ctx.drawImage(img, dx, dy, drawW, drawH);

        canvas.toBlob(
          (out) => {
            URL.revokeObjectURL(objUrl);
            resolve(out || blob);
          },
          mime,
          0.92,
        );
      } catch (e) {
        URL.revokeObjectURL(objUrl);
        resolve(blob);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objUrl);
      resolve(blob);
    };
    img.src = objUrl;
  });
};

export const combineImageBlobsToCollage = async (
  blobs: Blob[],
  options: { maxSide?: number; background?: string; mime?: string } = {},
): Promise<Blob> => {
  const list = (Array.isArray(blobs) ? blobs : []).filter((b) => b instanceof Blob);
  if (list.length <= 1) return list[0] || new Blob();

  const maxSide = Math.max(512, Math.min(4096, Number(options.maxSide || 2048)));
  const background = options.background || '#000000';
  const mime = options.mime || 'image/png';

  const n = list.length;
  const cols = n === 2 ? 2 : n <= 4 ? 2 : Math.ceil(Math.sqrt(n));
  const rows = n === 2 ? 1 : Math.ceil(n / cols);
  const cell = Math.max(64, Math.floor(maxSide / Math.max(cols, rows)));
  const width = cell * cols;
  const height = cell * rows;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return list[0];

  ctx.fillStyle = background;
  ctx.fillRect(0, 0, width, height);

  const bitmaps = await Promise.all(
    list.map(async (b) => {
      try {
        // createImageBitmap is faster and avoids crossOrigin issues (we already have blobs).
        return await createImageBitmap(b);
      } catch {
        return null;
      }
    }),
  );

  const loadViaImg = async (blob: Blob): Promise<HTMLImageElement> => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    try {
      img.src = url;
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('image load failed'));
      });
      if (typeof (img as any).decode === 'function') {
        try {
          await (img as any).decode();
        } catch {
          // ignore decode errors; onload already fired
        }
      }
      return img;
    } finally {
      // revoke after decode; safe because we draw immediately after.
      setTimeout(() => URL.revokeObjectURL(url), 0);
    }
  };

  for (let i = 0; i < n; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = col * cell;
    const y = row * cell;

    const bmp = bitmaps[i];
    let srcW = 0;
    let srcH = 0;
    if (bmp) {
      srcW = bmp.width;
      srcH = bmp.height;
    } else {
      try {
        const img = await loadViaImg(list[i]);
        srcW = img.naturalWidth || (img as any).width || 1;
        srcH = img.naturalHeight || (img as any).height || 1;
        const scale = Math.min(cell / srcW, cell / srcH);
        const drawW = Math.max(1, Math.round(srcW * scale));
        const drawH = Math.max(1, Math.round(srcH * scale));
        const dx = x + Math.round((cell - drawW) / 2);
        const dy = y + Math.round((cell - drawH) / 2);
        ctx.drawImage(img, dx, dy, drawW, drawH);
        continue;
      } catch {
        continue;
      }
    }

    const scale = Math.min(cell / srcW, cell / srcH);
    const drawW = Math.max(1, Math.round(srcW * scale));
    const drawH = Math.max(1, Math.round(srcH * scale));
    const dx = x + Math.round((cell - drawW) / 2);
    const dy = y + Math.round((cell - drawH) / 2);
    ctx.drawImage(bmp as ImageBitmap, dx, dy, drawW, drawH);
  }

  const outBlob: Blob = await new Promise((resolve) => {
    canvas.toBlob((b) => resolve(b || list[0]), mime);
  });
  return outBlob;
};

export const processMaskForInpainting = async (
  maskContent: string | null | undefined,
): Promise<Blob | null> => {
  if (!maskContent) return null;

  try {
    const maskImg = new Image();
    maskImg.crossOrigin = 'anonymous';
    await new Promise((resolve, reject) => {
      maskImg.onload = resolve;
      maskImg.onerror = reject;
      maskImg.src = maskContent;
    });

    const canvas = document.createElement('canvas');
    canvas.width = maskImg.width;
    canvas.height = maskImg.height;
    const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;

    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.globalCompositeOperation = 'destination-out';
    ctx.drawImage(maskImg, 0, 0);

    return new Promise((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error('蒙版转换失败'));
        }
      }, 'image/png');
    });
  } catch (error) {
    console.error('[Inpainting] 蒙版处理失败:', error);
    return null;
  }
};

export const getImageDimensionsFromUrl = (src: string) => getImageDimensions(src);
