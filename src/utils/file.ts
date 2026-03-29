export const getFilenameFromUrl = (url?: string | null): string | null => {
  if (!url) return null;
  try {
    const urlWithoutQuery = url.split('?')[0];
    const parts = urlWithoutQuery.split('/');
    const filename = parts[parts.length - 1];
    const nameWithoutExt = filename.replace(/\.[^.]+$/, '');
    return nameWithoutExt || null;
  } catch (e) {
    return null;
  }
};
