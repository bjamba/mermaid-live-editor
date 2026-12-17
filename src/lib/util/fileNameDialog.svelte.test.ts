import { beforeEach, describe, expect, it, vi } from 'vitest';
import { downloadSink, type FileHandleLike } from './fileSave';
import {
  askFileName,
  fileNameDialog,
  lastFileBaseName,
  overwriteInPlace,
  resolveFileName,
  saveAs
} from './fileNameDialog.svelte';

vi.mock('#lib/util/notify.js', () => ({ notify: vi.fn() }));

beforeEach(() => {
  lastFileBaseName.value = '';
  overwriteInPlace.value = false;
  resolveFileName(null);
  Reflect.deleteProperty(window, 'showSaveFilePicker');
});

describe('askFileName', () => {
  it('opens the prompt with the default name and resolves with the answer', async () => {
    const answer = askFileName('mmd', 'my-diagram');
    expect(fileNameDialog.pending?.defaultName).toBe('my-diagram.mmd');
    resolveFileName('renamed.mmd');
    await expect(answer).resolves.toBe('renamed.mmd');
    expect(fileNameDialog.pending).toBeNull();
  });

  it('resolves null when cancelled', async () => {
    const answer = askFileName('svg', 'my-diagram');
    resolveFileName(null);
    await expect(answer).resolves.toBeNull();
  });

  it('cancels an earlier prompt when a new one opens', async () => {
    const first = askFileName('mmd', 'a');
    void askFileName('png', 'b');
    await expect(first).resolves.toBeNull();
    expect(fileNameDialog.pending?.extension).toBe('png');
  });
});

describe('saveAs', () => {
  it('remembers a name the user chose and offers it next time', async () => {
    const save = vi.fn();
    const first = saveAs('mmd', save);
    resolveFileName('api-v2.mmd');
    await expect(first).resolves.toBe(true);
    expect(save).toHaveBeenCalledWith('api-v2.mmd', downloadSink);
    expect(lastFileBaseName.value).toBe('api-v2');

    void saveAs('svg', save);
    expect(fileNameDialog.pending?.defaultName).toBe('api-v2.svg');
  });

  it('does not remember the generated timestamp name', async () => {
    const first = saveAs('mmd', vi.fn());
    const generated = fileNameDialog.pending?.defaultName ?? '';
    resolveFileName(generated);
    await first;
    expect(lastFileBaseName.value).toBe('');
  });

  it('keeps the remembered name when the user cancels', async () => {
    lastFileBaseName.value = 'api-v2';
    const save = vi.fn();
    const result = saveAs('mmd', save);
    resolveFileName(null);
    await expect(result).resolves.toBe(false);
    expect(save).not.toHaveBeenCalled();
    expect(lastFileBaseName.value).toBe('api-v2');
  });
});

describe('saveAs with a native file picker', () => {
  const fakeFile = (name: string) => {
    const write = vi.fn();
    const handle: FileHandleLike = {
      name,
      createWritable: () => Promise.resolve({ write, close: vi.fn() })
    };
    return { handle, write };
  };
  const stubPicker = (picker: ReturnType<typeof vi.fn>) => {
    Object.defineProperty(window, 'showSaveFilePicker', { configurable: true, value: picker });
  };
  /** Saves with the picker available; the content is written through the sink given to `save`. */
  const save = (extension: 'mmd' | 'svg' | 'png') =>
    saveAs(extension, (fileName, sink) => sink(fileName, new Blob(['x'])));

  it('opens the native dialog filled in from the File name field, not the name prompt', async () => {
    lastFileBaseName.value = 'from-field';
    const { handle, write } = fakeFile('from-field.mmd');
    const picker = vi.fn().mockResolvedValue(handle);
    stubPicker(picker);

    await expect(save('mmd')).resolves.toBe(true);
    expect(picker.mock.calls[0][0].suggestedName).toBe('from-field.mmd');
    expect(fileNameDialog.pending).toBeNull();
    expect(write).toHaveBeenCalledTimes(1);
  });

  it('opens the native dialog on every save while overwrite is off', async () => {
    lastFileBaseName.value = 'always-asks';
    const { handle } = fakeFile('always-asks.mmd');
    const picker = vi.fn().mockResolvedValue(handle);
    stubPicker(picker);

    await save('mmd');
    await save('mmd');
    expect(picker).toHaveBeenCalledTimes(2);
    expect(picker.mock.calls[1][0].startIn).toBe(handle);
  });

  it('skips the dialog for a repeat save under the same name when overwrite is on', async () => {
    overwriteInPlace.value = true;
    lastFileBaseName.value = 'design';
    const { handle, write } = fakeFile('design.mmd');
    const picker = vi.fn().mockResolvedValue(handle);
    stubPicker(picker);

    await save('mmd');
    await save('mmd');
    expect(picker).toHaveBeenCalledTimes(1);
    expect(write).toHaveBeenCalledTimes(2);
  });

  it('asks again when the name changes, even with overwrite on', async () => {
    overwriteInPlace.value = true;
    const first = fakeFile('one.svg');
    const second = fakeFile('two.svg');
    const picker = vi.fn().mockResolvedValueOnce(first.handle).mockResolvedValueOnce(second.handle);
    stubPicker(picker);

    lastFileBaseName.value = 'one';
    await save('svg');
    lastFileBaseName.value = 'two';
    await save('svg');
    expect(picker).toHaveBeenCalledTimes(2);
    expect(second.write).toHaveBeenCalledTimes(1);
  });

  it('does not save or forget the name when the dialog is closed', async () => {
    lastFileBaseName.value = 'keep-me';
    stubPicker(vi.fn().mockRejectedValue(new DOMException('closed', 'AbortError')));
    const onSave = vi.fn();
    await expect(saveAs('png', onSave)).resolves.toBe(false);
    expect(onSave).not.toHaveBeenCalled();
    expect(lastFileBaseName.value).toBe('keep-me');
  });

  it('updates the field to the name picked in the native dialog', async () => {
    const { handle } = fakeFile('renamed-in-picker.png');
    stubPicker(vi.fn().mockResolvedValue(handle));
    await save('png');
    expect(lastFileBaseName.value).toBe('renamed-in-picker');
  });
});

describe('saveAs without a native file picker', () => {
  it('prompts for a name, starting from the File name field, then downloads', async () => {
    lastFileBaseName.value = 'from-field';
    let used: unknown;
    const result = saveAs('mmd', (_name, sink) => (used = sink));
    expect(fileNameDialog.pending?.defaultName).toBe('from-field.mmd');
    resolveFileName('prompted.mmd');
    await result;
    expect(used).toBe(downloadSink);
    expect(lastFileBaseName.value).toBe('prompted');
  });
});
