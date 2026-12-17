import { TID } from '#lib/constants.ts';
import { expect, test, type FilePickerProbe } from './test';

// The Actions panel (with its File name row) is tall; leave the editor room to type in.
test.use({ viewport: { width: 1280, height: 900 } });

test.describe('Check actions', () => {
  test.beforeEach(async ({ editPage }) => {
    await editPage.toggleActions();
  });

  test('should update markdown code', async ({ editPage }) => {
    const oldText = await editPage.markdownInput.inputValue();
    await editPage.typeInEditor('C --> HistoryTest', { bottom: true, newline: true });
    await expect(editPage.markdownInput).not.toHaveValue(oldText);
  });

  test.skip('should load gists from URL', async ({ page }) => {
    await page
      .locator('#gist')
      .fill('https://gist.github.com/sidharthv96/6268a23e673a533dcb198f241fd7012a');
    await page.getByText('Load Gist').click();
    await expect(page.getByText('Go shopping!!')).toBeVisible();
  });

  test('should download the diagram code as an mmd file', async ({ editPage }) => {
    const { content, name } = await editPage.downloadMMD();
    expect(name).toMatch(/^mermaid-diagram-.*\.mmd$/);
    expect(content).toContain('flowchart TD');
    expect(content).toContain('A[Christmas] -->|Get money| B(Go shopping)');
  });

  test('should let the user rename the mmd file before download', async ({ editPage }) => {
    const { name } = await editPage.downloadMMD('api-v2-design.mmd');
    expect(name).toBe('api-v2-design.mmd');
  });

  test('should offer the name you chose for later downloads', async ({ editPage, page }) => {
    await editPage.downloadMMD('api-v2');

    await page.getByTestId(TID.downloadMMD).click();
    await expect(page.getByTestId('file-name-input')).toHaveValue('api-v2.mmd');
    await page.getByRole('button', { name: 'Cancel' }).click();

    // The name carries over to the other formats too.
    await page.getByTestId(TID.downloadSVG).click();
    await expect(page.getByTestId('file-name-input')).toHaveValue('api-v2.svg');
    await page.getByRole('button', { name: 'Cancel' }).click();

    const { name } = await editPage.downloadMMD();
    expect(name).toBe('api-v2.mmd');
  });

  test('should cancel the download when the file name prompt is dismissed', async ({ page }) => {
    await page.getByTestId(TID.downloadMMD).click();
    const dialog = page.getByRole('dialog', { name: /^Save \.mmd file$/ });
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toBeHidden();
  });

  test('should open a local mmd file into the editor', async ({ editPage, page }) => {
    await editPage.openFile(
      page.getByTestId(TID.openFileButton),
      'opened.mmd',
      'graph LR\n  Opened --> FromFile'
    );
    await editPage.checkInEditor('FromFile');
    await editPage.checkTextInView('FromFile');
  });

  test('should download png and svg', async ({ editPage }) => {
    const firstPngSize = await editPage.checkAndDownloadPNG(20_000);
    const flowchart = await editPage.downloadSVG();
    expect(flowchart).toContain('Christmas');
    expect(flowchart).not.toContain('fa:fa-car');

    // Verify downloaded file is different for different diagrams
    await editPage.toggleSampleDiagrams();
    await editPage.loadSampleDiagram('Entity Relationship');

    const secondPngSize = await editPage.checkAndDownloadPNG(20_000);
    const erDiagram = await editPage.downloadSVG();
    expect(erDiagram).toContain('CUSTOMER');

    // Verify files are actually different
    expect(firstPngSize).not.toBe(secondPngSize);
    expect(erDiagram).not.toContain('Christmas');
  });

  test('should show the opened file name before saving and start the prompt from it', async ({
    editPage,
    page
  }) => {
    await editPage.openFile(
      page.getByTestId(TID.openFileButton),
      'my-design.mmd',
      'graph LR\n  Opened --> File'
    );
    await expect(page.getByTestId('file-name-field')).toHaveValue('my-design');

    await page.getByTestId(TID.downloadMMD).click();
    await expect(page.getByTestId('file-name-input')).toHaveValue('my-design.mmd');
  });

  test('should save under the name typed in the File name field', async ({ editPage, page }) => {
    await page.getByTestId('file-name-field').fill('typed-first');
    const { name } = await editPage.downloadMMD();
    expect(name).toBe('typed-first.mmd');
  });
});

test.describe('Native save dialog', () => {
  test.use({ fakeFilePicker: true });

  const probe = (page: import('@playwright/test').Page) =>
    page.evaluate(() => {
      const { picked, writes } = window as unknown as FilePickerProbe;
      return { picked, writes };
    });

  test.beforeEach(async ({ editPage }) => {
    await editPage.toggleActions();
  });

  test('should open the native dialog with the File name field instead of the prompt', async ({
    page
  }) => {
    let downloads = 0;
    page.on('download', () => downloads++);
    await page.getByTestId('file-name-field').fill('api-v2');
    await page.getByTestId(TID.downloadMMD).click();

    await expect(page.getByText('Saved api-v2.mmd')).toBeVisible();
    await expect(page.getByTestId('file-name-input')).toBeHidden();
    const { picked, writes } = await probe(page);
    expect(picked).toEqual(['api-v2.mmd']);
    expect(writes[0]).toContain('A[Christmas] -->|Get money| B(Go shopping)');
    expect(downloads).toBe(0);
  });

  test('should open the dialog every time unless overwrite is on', async ({ page }) => {
    await page.getByTestId('file-name-field').fill('again');
    await page.getByTestId(TID.downloadMMD).click();
    await expect(page.getByText('Saved again.mmd')).toBeVisible();
    await page.getByTestId(TID.downloadMMD).click();
    await expect.poll(async () => (await probe(page)).writes.length).toBe(2);
    expect((await probe(page)).picked).toEqual(['again.mmd', 'again.mmd']);
  });

  test('should save over the same file without the dialog when overwrite is on', async ({
    page
  }) => {
    await page.getByTestId('file-name-field').fill('api-v2');
    await page.getByTestId('overwrite-switch').click();
    await page.getByTestId(TID.downloadMMD).click();
    await expect(page.getByText('Saved api-v2.mmd')).toBeVisible();
    await page.getByTestId(TID.downloadMMD).click();
    await expect.poll(async () => (await probe(page)).writes.length).toBe(2);

    const { picked, writes } = await probe(page);
    expect(picked).toEqual(['api-v2.mmd']);
    expect(writes[1]).toBe(writes[0]);
  });
});
