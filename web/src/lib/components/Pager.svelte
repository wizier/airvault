<script lang="ts">
  import Icon from './Icon.svelte';

  let { page = $bindable(), size, total, label }: {
    /** Counted from 1. */
    page: number;
    size: number;
    total: number;
    label: string;
  } = $props();

  const count = $derived(Math.max(1, Math.ceil(total / size)));
  const start = $derived((page - 1) * size);

  // A deletion can shrink the list under the open page; follow it down so a
  // later backup doesn't jump the view back.
  $effect(() => {
    if (page > count) page = count;
  });
</script>

{#snippet step(icon: 'chevronLeft' | 'chevronRight', name: string, to: number)}
  <button type="button" class="btn btn-square btn-ghost btn-sm" disabled={to < 1 || to > count} onclick={() => (page = to)} aria-label={name}>
    <Icon name={icon} size={16} />
  </button>
{/snippet}

{#if count > 1}
  <nav class="flex items-center justify-end gap-1 py-2 pr-2 text-sm text-base-content/60" aria-label={label}>
    <span class="mr-2 tabular-nums">{start + 1}–{Math.min(start + size, total)} of {total}</span>
    {@render step('chevronLeft', 'Previous page', page - 1)}
    {@render step('chevronRight', 'Next page', page + 1)}
  </nav>
{/if}
