import { defaultFileBaseName, stripExtension, toFileName, type FileExtension } from './fileName.js';
import { canOverwriteFiles, downloadSink, overwriteSink, type FileSink } from './fileSave.js';
import { persisted } from './persist.svelte.js';

/**
 * The name shown in the File name field, without an extension, shared by MMD, SVG and PNG.
 * It is the name of the last file opened or saved, and empty until there is one.
 * Saving starts from it instead of a timestamp.
 */
export const lastFileBaseName = persisted<string>('lastFileBaseName', '');

/**
 * Whether saving again under the same name overwrites the file chosen earlier without
 * opening the "Save as" dialog. Only takes effect where the browser supports it
 * (see `canOverwriteFiles`).
 */
export const overwriteInPlace = persisted<boolean>('overwriteInPlace', false);

export interface PendingFileName {
  defaultBase: string;
  defaultName: string;
  extension: FileExtension;
  resolve: (fileName: string | null) => void;
}

/** The save-as prompt that `FileNameDialog` shows while a download waits for a name. */
export const fileNameDialog = $state<{ pending: PendingFileName | null }>({ pending: null });

/** Closes the prompt and resolves its request with `fileName`, or `null` when cancelled. */
export const resolveFileName = (fileName: string | null): void => {
  const pending = fileNameDialog.pending;
  fileNameDialog.pending = null;
  pending?.resolve(fileName);
};

/** Opens the prompt and resolves with the chosen file name, or `null` if the user cancels. */
export const askFileName = (
  extension: FileExtension,
  defaultBase: string
): Promise<string | null> =>
  new Promise((resolve) => {
    // Only one prompt is open at a time, so an earlier request is cancelled.
    resolveFileName(null);
    fileNameDialog.pending = {
      defaultBase,
      defaultName: toFileName('', extension, defaultBase),
      extension,
      resolve
    };
  });

/**
 * Saves a file, asking the user where to put it and what to call it.
 *
 * Browsers that can write files (Chromium based) open their own "Save as" dialog, filled
 * in with the name from the File name field. Others get a small prompt for the name and
 * the browser's normal download. `save` receives the final name and where to write it.
 * Returns false if the user cancelled.
 */
export const saveAs = async (
  extension: FileExtension,
  save: (fileName: string, sink: FileSink) => unknown
): Promise<boolean> => {
  const generated = defaultFileBaseName();
  const suggestion = toFileName(lastFileBaseName.value, extension, generated);

  const target = canOverwriteFiles()
    ? await overwriteSink(extension, suggestion, { reuse: overwriteInPlace.value })
    : undefined;
  if (target === null) return false;

  // Without a native dialog, fall back to a name prompt and a normal download.
  const fileName =
    target?.fileName ?? (await askFileName(extension, lastFileBaseName.value || generated));
  if (fileName === null) return false;
  const sink = target?.sink ?? downloadSink;

  // Keep a name the user chose. Accepting the generated timestamp is not choosing one.
  const chosen = stripExtension(fileName, extension);
  if (chosen !== generated) {
    lastFileBaseName.value = chosen;
  }
  await save(fileName, sink);
  return true;
};
