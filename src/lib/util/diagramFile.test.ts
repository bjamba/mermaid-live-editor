import { describe, expect, it } from 'vitest';
import { loadDiagramFile } from './diagramFile';
import { lastFileBaseName } from './fileNameDialog.svelte';
import { inputState, updateCodeStore } from './state.svelte';

const diagramFile = (code: string, name = 'diagram.mmd') =>
  new File([code], name, { type: 'text/plain' });

describe('loadDiagramFile', () => {
  it('replaces the diagram code with the file contents', async () => {
    await loadDiagramFile(diagramFile('graph LR\n  Loaded --> FromFile'));

    expect(inputState.code).toBe('graph LR\n  Loaded --> FromFile');
  });

  it('resets pan and zoom like loading a sample does', async () => {
    updateCodeStore({ pan: { x: 12, y: 34 }, zoom: 2 });

    await loadDiagramFile(diagramFile('graph LR\n  A --> B'));

    expect(inputState.pan).toBeUndefined();
    expect(inputState.zoom).toBeUndefined();
  });

  it('fills the File name field with the name of the opened file', async () => {
    await loadDiagramFile(diagramFile('graph LR\n  A --> B', 'api-v2.mmd'));

    expect(lastFileBaseName.value).toBe('api-v2');
  });
});
