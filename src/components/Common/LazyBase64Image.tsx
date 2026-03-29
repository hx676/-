import type { ImgHTMLAttributes } from 'react';
import { useEffect, useRef, useState } from 'react';

type LazyBase64ImageProps = ImgHTMLAttributes<HTMLImageElement> & {
  src?: string;
};

export const LazyBase64Image = ({
  src,
  className,
  alt,
  onError,
  onLoad,
  ...props
}: LazyBase64ImageProps) => {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const blobUrlRef = useRef<string | null>(null);

  useEffect(() => {
    if (
      !src ||
      src.startsWith('blob:') ||
      src.startsWith('http://') ||
      src.startsWith('https://')
    ) {
      setBlobUrl(src);
      return;
    }

    if (src.startsWith('data:')) {
      const convertToBlobUrl = async () => {
        try {
          const res = await fetch(src);
          const blob = await res.blob();
          const url = URL.createObjectURL(blob);
          blobUrlRef.current = url;
          setBlobUrl(url);
        } catch (err) {
          console.error('Base64转Blob失败', err);
          setError(true);
          setBlobUrl(src);
        }
      };
      convertToBlobUrl();
    } else {
      setBlobUrl(src);
    }

    return () => {
      if (blobUrlRef.current && blobUrlRef.current.startsWith('blob:')) {
        URL.revokeObjectURL(blobUrlRef.current);
        blobUrlRef.current = null;
      }
    };
  }, [src]);

  if (error && !blobUrl) {
    return null;
  }

  return (
    <img
      src={blobUrl || src}
      className={className}
      alt={alt}
      onError={onError}
      onLoad={onLoad}
      {...props}
    />
  );
};
