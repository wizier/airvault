<script lang="ts">
  // The body of an automatic task's window: its switch, and its settings while on.
  import type { Snippet } from 'svelte';

  let {
    title,
    hint,
    on = $bindable(),
    disabled,
    children,
  }: {
    title: string;
    hint: string;
    on: boolean;
    disabled: boolean;
    /** Rows of a list. */
    children: Snippet;
  } = $props();
</script>

<label class="flex min-h-14 cursor-pointer items-center justify-between gap-4 rounded-box bg-base-200 px-4 py-2">
  <span class="font-medium">{title}</span>
  <input type="checkbox" role="switch" class="toggle" bind:checked={on} {disabled} />
</label>
<p class="mt-2 px-4 text-sm text-pretty text-base-content/60">{hint}</p>
{#if on}
  <div class="mt-5 divide-y divide-base-300/60 rounded-box bg-base-200">{@render children()}</div>
{/if}
