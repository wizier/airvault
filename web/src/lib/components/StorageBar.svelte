<script lang="ts" module>
  export interface StorageSegment {
    key: string;
    label: string;
    bytes: number;
    /** Its color, which the legend repeats. */
    cls: string;
  }
</script>

<script lang="ts">
  // A disk by what fills it; the rest of the bar is free.
  let { segments, total, class: cls = 'h-3' }: { segments: StorageSegment[]; total: number; class?: string } = $props();
</script>

<div class={`flex gap-0.5 overflow-hidden rounded-full bg-base-content/8 ${cls}`} aria-hidden="true">
  {#each segments as segment (segment.key)}
    <div class={`min-w-0.5 ${segment.cls}`} style:width={`${(segment.bytes / total) * 100}%`}></div>
  {/each}
</div>
