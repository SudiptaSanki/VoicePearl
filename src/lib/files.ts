const TEXT_EXTENSIONS = ['.txt', '.md'];

export const acceptedFileTypes = [
  ...TEXT_EXTENSIONS,
  'text/plain',
  'text/markdown',
].join(',');

function extensionOf(name: string): string {
  const dot = name.lastIndexOf('.');
  return dot >= 0 ? name.slice(dot).toLowerCase() : '';
}

export function isAcceptedFile(file: File): boolean {
  return TEXT_EXTENSIONS.includes(extensionOf(file.name));
}

export function fileTitle(file: File): string {
  return file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim() || 'Untitled';
}

/**
 * Read a local .txt or .md file. The browser reads the bytes; nothing is
 * uploaded. PDFs, images, and every other format are rejected by design.
 */
export async function readDocumentFile(file: File): Promise<string> {
  if (!isAcceptedFile(file)) {
    throw new Error('Voice Pearl reads .txt and .md files. Convert PDFs or other documents to plain text first.');
  }

  if (file.size > 4 * 1024 * 1024) {
    throw new Error('That text file is over 4 MB. Try a smaller file or paste the text.');
  }

  const text = await file.text();
  if (!text.trim()) throw new Error('That file is empty.');
  if (text.includes('\u0000')) {
    throw new Error('That file looks like a binary file, not plain text.');
  }

  return text;
}
