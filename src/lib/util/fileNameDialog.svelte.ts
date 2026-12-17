import { defaultFileBaseName, toFileName, type FileExtension } from './fileName.js';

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

/** Asks the user to name a download, then passes the name to `save`. Returns false if cancelled. */
export const saveAs = async (
  extension: FileExtension,
  save: (fileName: string) => unknown
): Promise<boolean> => {
  const fileName = await askFileName(extension, defaultFileBaseName());
  if (fileName === null) return false;
  await save(fileName);
  return true;
};
