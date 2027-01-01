<script lang="ts">
  // Renders nothing while error is null, so callers just pass their error state.
  import Alert from './Alert.svelte';
  import Icon from './Icon.svelte';

  let {
    error,
    size = 'sm',
    variant = 'line',
    className = '',
  }: {
    error: string | null;
    size?: 'sm' | 'xs';
    variant?: 'line' | 'alert';
    className?: string;
  } = $props();
</script>

{#if error && variant === 'alert'}
  <Alert tone="error" class={className}>{error}</Alert>
{:else if error}
  <p class={`${className} flex items-start gap-1.5 text-error ${size === 'xs' ? 'text-xs' : 'text-sm'}`}>
    <Icon name="alert" size={size === 'xs' ? 13 : 14} stroke={2} class="mt-0.5 shrink-0" />
    {error}
  </p>
{/if}
