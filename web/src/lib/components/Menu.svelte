<script lang="ts" module>
  import type { IconName } from './icons';

  export interface MenuItem {
    icon: IconName;
    label: string;
    onclick: () => void;
    /** Why it can't be used now, if it can't. */
    blocked?: string | null;
    title?: string;
    /** What can't be taken back. */
    danger?: boolean;
  }
</script>

<script lang="ts">
  // A ⋯ button and its actions, in a native popover: it opens over everything
  // and closes on Esc or a click elsewhere.
  import Icon from './Icon.svelte';

  let { label, items, disabled = false }: {
    label: string;
    /** null draws a divider. */
    items: (MenuItem | null)[];
    disabled?: boolean;
  } = $props();

  const id = $props.id();
</script>

<button
  type="button"
  class="btn btn-circle btn-ghost"
  popovertarget={id}
  style:anchor-name={`--${id}`}
  aria-label={label}
  {disabled}
>
  <Icon name="more" size={18} />
</button>
<ul
  {id}
  popover
  class="dropdown dropdown-end menu w-64 gap-0.5 rounded-box border border-base-300 bg-base-100 p-2"
  style:position-anchor={`--${id}`}
  style:position-try-fallbacks="flip-block"
>
  {#each items as item, i (i)}
    {#if item}
      <li title={item.blocked ?? item.title}>
        <button
          type="button"
          class={item.danger && !item.blocked ? 'text-error' : ''}
          popovertarget={id}
          popovertargetaction="hide"
          disabled={!!item.blocked}
          onclick={item.onclick}
        >
          <Icon name={item.icon} size={17} />{item.label}
        </button>
      </li>
    {:else}
      <li></li>
    {/if}
  {/each}
</ul>
