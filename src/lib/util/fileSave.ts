import { downloadBlob } from '#lib/util/browserFile.js';
import type { FileExtension } from '#lib/util/fileName.js';
import { notify } from '#lib/util/notify.js';

/** Receives a finished file. Exporters call it once the content is ready. */
export type FileSink = (fileName: string, blob: Blob) => void | Promise<void>;

/** The default sink: a normal browser download, which never overwrites. */
export const downloadSink: FileSink = (fileName, blob) => downloadBlob(fileName, blob);

// The File System Access API is not in TypeScript's DOM lib for every target, so type the parts used.
interface WritableLike {
  write: (data: Blob) => Promise<void>;
  close: () => Promise<void>;
}
export interface FileHandleLike {
  name: string;
  createWritable: () => Promise<WritableLike>;
  queryPermission?: (descriptor: { mode: 'readwrite' }) => Promise<PermissionState>;
  requestPermission?: (descriptor: { mode: 'readwrite' }) => Promise<PermissionState>;
}
type SaveFilePicker = (options: {
  suggestedName: string;
  startIn?: FileHandleLike;
  types: { description: string; accept: Record<string, string[]> }[];
}) => Promise<FileHandleLike>;

const getPicker = (): SaveFilePicker | undefined =>
  typeof window === 'undefined'
    ? undefined
    : (window as unknown as { showSaveFilePicker?: SaveFilePicker }).showSaveFilePicker;

/** True in browsers that can write back to a chosen file (Chromium based). */
export const canOverwriteFiles = (): boolean => getPicker() !== undefined;

const fileTypes: Record<FileExtension, { description: string; mime: string }> = {
  mmd: { description: 'Mermaid diagram', mime: 'text/plain' },
  svg: { description: 'SVG image', mime: 'image/svg+xml' },
  png: { description: 'PNG image', mime: 'image/png' }
};

// One file per format, kept for this page session. Browsers do not let a page
// re-find a file by name, so after a reload the picker opens once more.
const handles: Partial<Record<FileExtension, FileHandleLike | undefined>> = {};

const hasWritePermission = async (handle: FileHandleLike): Promise<boolean> => {
  const mode = { mode: 'readwrite' } as const;
  if (!handle.queryPermission || (await handle.queryPermission(mode)) === 'granted') return true;
  return (await handle.requestPermission?.(mode)) === 'granted';
};

const writeSink =
  (extension: FileExtension, handle: FileHandleLike): FileSink =>
  async (_fileName, blob) => {
    try {
      const writable = await handle.createWritable();
      await writable.write(blob);
      await writable.close();
      notify(`Saved ${handle.name}`);
    } catch (error) {
      // The file may have been moved or deleted. Ask for a new one next time.
      handles[extension] = undefined;
      console.error(error);
      notify(`Could not save ${handle.name}. You will be asked to choose the file again.`);
    }
  };

export interface OverwriteTarget {
  sink: FileSink;
  /** The name of the file being written, which can differ from the one asked for. */
  fileName: string;
}

/**
 * A sink that overwrites a file on disk instead of downloading a copy.
 *
 * The browser's save picker opens for the first save of a format and whenever the name
 * changes, starting in the folder of the last file saved. With `reuse`, saving again under
 * the same name writes to that file directly instead of opening the picker.
 * Returns `null` when the user closes the picker, and `undefined` when overwriting
 * is not available, so callers can fall back to downloading.
 */
export const overwriteSink = async (
  extension: FileExtension,
  fileName: string,
  { reuse }: { reuse: boolean }
): Promise<OverwriteTarget | null | undefined> => {
  const picker = getPicker();
  if (!picker) return undefined;

  const known = handles[extension];
  if (reuse && known?.name === fileName && (await hasWritePermission(known))) {
    return { sink: writeSink(extension, known), fileName: known.name };
  }

  const { description, mime } = fileTypes[extension];
  try {
    const handle = await picker({
      suggestedName: fileName,
      ...(known && { startIn: known }),
      types: [{ description, accept: { [mime]: [`.${extension}`] } }]
    });
    handles[extension] = handle;
    // The user may rename the file in the picker, so report the name they ended up with.
    return { sink: writeSink(extension, handle), fileName: handle.name };
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') return null;
    throw error;
  }
};
