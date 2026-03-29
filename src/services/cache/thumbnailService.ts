export type ThumbnailQuality = 'normal' | 'ultra';

export const generateThumbnail = async (
  imageUrl: string,
  quality: ThumbnailQuality = 'normal',
): Promise<string | null> => {
  const config =
    quality === 'ultra' ? { maxSize: 80, jpegQuality: 0.3 } : { maxSize: 150, jpegQuality: 0.6 };

  return new Promise((resolve) => {
    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let w = img.naturalWidth;
        let h = img.naturalHeight;
        if (w > h) {
          if (w > config.maxSize) {
            h = (h * config.maxSize) / w;
            w = config.maxSize;
          }
        } else if (h > config.maxSize) {
          w = (w * config.maxSize) / h;
          h = config.maxSize;
        }
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', config.jpegQuality));
      };
      img.onerror = () => resolve(null);
      img.src = imageUrl;
    } catch {
      resolve(null);
    }
  });
};
