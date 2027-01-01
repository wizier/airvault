<script lang="ts">
  import type { Snippet } from 'svelte';
  import Icon from './Icon.svelte';
  import type { IconName } from './icons';

  let { icon = 'info', title, message = '', tone = 'muted', children }: {
    icon?: IconName;
    title: string;
    message?: string;
    tone?: 'muted' | 'danger';
    children?: Snippet;
  } = $props();
</script>

<div class="m-auto flex max-w-md flex-col items-center py-16 text-center">
  <Icon name={icon} size={40} stroke={1.5} class={tone === 'danger' ? 'text-error' : 'text-primary'} />
  <h1 class="mt-6 text-3xl font-semibold tracking-tight text-balance">{title}</h1>
  <p class="mt-3 text-base-content/60">{message}</p>
  {#if children}<div class="mt-8">{@render children()}</div>{/if}
</div>
