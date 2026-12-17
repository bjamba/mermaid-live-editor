<script lang="ts">
  import { Button } from '#lib/components/ui/button/index.js';
  import * as Dialog from '#lib/components/ui/dialog/index.js';
  import { Input } from '#lib/components/ui/input/index.js';
  import { toFileName } from '#lib/util/fileName.js';
  import { fileNameDialog, resolveFileName } from '#lib/util/fileNameDialog.svelte.js';

  const pending = $derived(fileNameDialog.pending);

  let value = $state('');
  let input = $state<HTMLInputElement | null>(null);

  // Pre-fill the name each time a new download asks for one, and select it so typing replaces it.
  $effect(() => {
    if (pending) {
      value = pending.defaultName;
      input?.focus();
      input?.select();
    }
  });

  const onSubmit = (event: SubmitEvent) => {
    event.preventDefault();
    if (!pending) return;
    resolveFileName(toFileName(value, pending.extension, pending.defaultBase));
  };
</script>

<Dialog.Root
  open={pending !== null}
  onOpenChange={(open) => {
    if (!open) resolveFileName(null);
  }}>
  <Dialog.Content class="sm:max-w-md">
    <Dialog.Header>
      <Dialog.Title>Save .{pending?.extension} file</Dialog.Title>
      <Dialog.Description>
        Name the file before it downloads. The .{pending?.extension} extension is added if you leave it
        out.
      </Dialog.Description>
    </Dialog.Header>
    <form class="flex flex-col gap-4" onsubmit={onSubmit}>
      <div class="flex flex-col gap-2">
        <label for="file-name-input" class="text-sm font-medium">File name</label>
        <Input
          id="file-name-input"
          bind:ref={input}
          bind:value
          autocomplete="off"
          spellcheck="false"
          data-testid="file-name-input" />
      </div>
      <Dialog.Footer>
        <Button type="button" variant="outline" onclick={() => resolveFileName(null)}>
          Cancel
        </Button>
        <Button type="submit" data-testid="file-name-save">Save</Button>
      </Dialog.Footer>
    </form>
  </Dialog.Content>
</Dialog.Root>
