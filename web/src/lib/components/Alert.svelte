<script lang="ts">
  // With a title the content is its dimmed detail line; without one, the
  // content is the message itself. Only the icon takes the tone's color.
  import type { Snippet } from 'svelte';
  import Icon from './Icon.svelte';
  import type { IconName } from './icons';

  type AlertTone = 'info' | 'success' | 'warning' | 'error';

  let {
    tone,
    icon = 'alert',
    title,
    class: cls = '',
    children,
    actions,
  }: {
    tone: AlertTone;
    icon?: IconName;
    title?: string;
    class?: string;
    children?: Snippet;
    actions?: Snippet;
  } = $props();

  const toneClass: Record<AlertTone, string> = {
    info: 'text-info',
    success: 'text-success',
    warning: 'text-warning',
    error: 'text-error',
  };
</script>

<div role={tone === 'success' ? 'status' : 'alert'} class={`alert border-transparent bg-base-200 ${cls}`}>
  <Icon name={icon} size={18} class={toneClass[tone]} />
  <div>
    {#if title}
      <p class="font-medium">{title}</p>
      {#if children}<div class="mt-1 text-sm opacity-80">{@render children()}</div>{/if}
    {:else}
      {@render children?.()}
    {/if}
  </div>
  {@render actions?.()}
</div>
