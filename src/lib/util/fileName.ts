import dayjs from 'dayjs';

export type FileExtension = 'mmd' | 'svg' | 'png';

// Characters that are not allowed in file names on Windows, macOS, or Linux.
const INVALID_FILE_NAME_CHARS = /[\\/:*?"<>|]/g;

/** The name a download starts with before the user renames it, without an extension. */
export const defaultFileBaseName = (): string =>
  `mermaid-diagram-${dayjs().format('YYYY-MM-DD-HHmmss')}`;

/**
 * Turns the name a user typed into a safe file name that ends in `.${extension}`.
 * A blank name falls back to `defaultBase`, and the extension is only added once.
 */
export const toFileName = (
  input: string,
  extension: FileExtension,
  defaultBase: string
): string => {
  const cleaned = input.trim().replaceAll(INVALID_FILE_NAME_CHARS, '-').replace(/^\.+/, '').trim();
  const base = cleaned || defaultBase;
  const suffix = `.${extension}`;
  const stem = base.toLowerCase().endsWith(suffix) ? base.slice(0, -suffix.length) : base;
  return `${stem}${suffix}`;
};
