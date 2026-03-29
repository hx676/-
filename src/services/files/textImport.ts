import { GlobalWorkerOptions, getDocument } from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

const TEXT_EXTENSIONS = new Set([
  'txt',
  'md',
  'markdown',
  'json',
  'csv',
  'tsv',
  'yaml',
  'yml',
  'xml',
  'html',
  'htm',
  'js',
  'ts',
  'jsx',
  'tsx',
  'py',
  'java',
  'c',
  'cpp',
  'cs',
  'go',
  'rs',
  'php',
  'sql',
]);

const normalizeWhitespace = (text: string) =>
  text
    .replace(/\r\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

const getFileExtension = (fileName: string) => {
  const normalized = fileName.trim().toLowerCase();
  const lastDot = normalized.lastIndexOf('.');
  return lastDot >= 0 ? normalized.slice(lastDot + 1) : '';
};

const readPdfText = async (file: File) => {
  const data = await file.arrayBuffer();
  const pdf = await getDocument({ data }).promise;
  const pages: string[] = [];

  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
    const page = await pdf.getPage(pageNumber);
    const content = await page.getTextContent();
    const text = content.items
      .map((item: any) => ('str' in item ? item.str : ''))
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (text) {
      pages.push(`第 ${pageNumber} 页\n${text}`);
    }
  }

  return normalizeWhitespace(pages.join('\n\n'));
};

export const importTextFromFile = async (file: File) => {
  const extension = getFileExtension(file.name);

  if (extension === 'pdf') {
    const text = await readPdfText(file);
    if (!text) {
      throw new Error('PDF 里没有提取到可用文本');
    }
    return text;
  }

  if (TEXT_EXTENSIONS.has(extension) || file.type.startsWith('text/')) {
    const text = await file.text();
    if (!text.trim()) {
      throw new Error('文件内容为空');
    }
    return normalizeWhitespace(text);
  }

  throw new Error('暂时只支持 txt、md、json、csv、pdf 等文本文件');
};
