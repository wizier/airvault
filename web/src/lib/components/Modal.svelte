<script lang="ts">
  // Open while mounted: any way of closing it calls onclose, and the host
  // unmounts it, so per-open state resets by remount. `locked` holds it open
  // while a request that must not be abandoned runs.
  import type { Snippet } from 'svelte';
  import Icon from './Icon.svelte';

  // Without a size it asks a question, and medium grows with a form, both in the
  // middle. What is for looking through is a panel on the side, as high as the
  // page whatever it has loaded: tall for a list, wide for a chat, photos or a
  // log; one opened from another covers it.
  const SHEET =
    'flex h-dvh w-full flex-col max-sm:rounded-none sm:my-3 sm:mr-1 sm:h-[calc(100dvh-1.5rem)] sm:rounded-[2rem] sm:p-8';
  const SIZES = {
    medium: 'flex max-h-[88dvh] max-w-2xl flex-col',
    tall: `${SHEET} max-w-xl`,
    wide: `${SHEET} max-w-5xl`,
  };

  let {
    title,
    heading,
    leading,
    subtitle,
    closable = false,
    locked = false,
    size,
    class: cls = '',
    onclose,
    onback,
    headerActions,
    children,
    actions,
  }: {
    title?: string;
    /** Replaces the plain title text. */
    heading?: Snippet;
    /** Before the title and the subtitle, such as a picture. */
    leading?: Snippet;
    subtitle?: string;
    /** A ✕ in the header, for windows without a Cancel button. */
    closable?: boolean;
    locked?: boolean;
    /** Set while a view is open inside the window: Esc leaves it, not the window. */
    onback?: () => void;
    size?: keyof typeof SIZES;
    /** The layout of the box. */
    class?: string;
    onclose: () => void;
    headerActions?: Snippet;
    children: Snippet;
    /** The footer buttons. */
    actions?: Snippet;
  } = $props();

  let dialog: HTMLDialogElement;

  export function close(): void {
    dialog.close();
  }

  function cancel(event: Event): void {
    if (!locked && !onback) return;
    event.preventDefault();
    if (!locked) onback?.();
  }
</script>

<dialog
  class={`modal ${size === 'tall' || size === 'wide' ? 'modal-end' : 'max-sm:modal-bottom'}`}
  bind:this={dialog}
  {@attach (d) => d.showModal()}
  oncancel={cancel}
  {onclose}
>
  <div class={`modal-box ${size ? SIZES[size] : ''} ${cls}`}>
    {#if title || heading}
      <div class="flex shrink-0 items-start justify-between gap-3">
        <div class="flex min-w-0 items-center gap-3">
          {@render leading?.()}
          <div class="min-w-0">
            <h3 class="flex items-center gap-2 text-xl font-semibold tracking-tight">
              {#if heading}{@render heading()}{:else}{title}{/if}
            </h3>
            {#if subtitle}
              <p class="mt-0.5 text-sm text-base-content/60">{subtitle}</p>
            {/if}
          </div>
        </div>
        {#if closable || headerActions}
          <div class="flex shrink-0 items-center gap-1">
            {@render headerActions?.()}
            {#if closable}
              <button type="button" class="btn btn-square btn-ghost btn-sm" aria-label="Close" disabled={locked} onclick={close}>
                <Icon name="x" size={16} />
              </button>
            {/if}
          </div>
        {/if}
      </div>
    {/if}
    {@render children()}
    {#if actions}
      <div class="modal-action shrink-0">{@render actions()}</div>
    {/if}
  </div>
  <form method="dialog" class="modal-backdrop">
    <button aria-label="Close" disabled={locked}>close</button>
  </form>
</dialog>
