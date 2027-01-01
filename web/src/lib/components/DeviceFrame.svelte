<script lang="ts">
  import { wallpaperUrl, type Connection } from '../api/devices';
  import { deviceScreen } from '../device-ui';
  import Icon from './Icon.svelte';

  let {
    udid,
    productType,
    connection,
    lockScreen = false,
    height,
  }: {
    udid: string;
    productType?: string;
    connection: Connection;
    lockScreen?: boolean;
    /** As a CSS length; the model gives the width. */
    height: string;
  } = $props();

  const screen = $derived(deviceScreen(productType));
  const wallpaper = $derived(lockScreen ? 'lock' : 'home');
</script>

<div class="device-frame" data-form={screen.form} style:--frame-ratio={screen.ratio} style:--frame-height={height} aria-hidden="true">
  {#if screen.form === 'phone'}
    <div class="device-frame-island"></div>
  {/if}
  <div class="device-frame-screen grid place-items-center bg-black text-white/50">
    {#if connection === 'offline'}
      <Icon name="offline" stroke={1.5} class="size-1/3" />
    {:else}
      <!-- Keyed on the wallpaper-URL inputs so a failed load (onerror hides
           the img) resets when the device or screen changes. -->
      {#key `${udid}:${wallpaper}`}
        <img
          src={wallpaperUrl(udid, wallpaper)}
          alt=""
          onerror={(event) => ((event.currentTarget as HTMLImageElement).hidden = true)}
        />
      {/key}
    {/if}
  </div>
</div>

<style>
  /* The model's aspect gives the width, and everything else is a fraction of it. Phone proportions follow
     daisyUI's mockup-phone. The aspect is the screen's: the edge around it is as wide on every side, so the
     body is a little wider than the aspect alone would make it, and the wallpaper fits uncropped. */
  .device-frame {
    --frame-ratio: 0.472; /* portrait screen aspect; every model overrides it */
    --frame-edge: 0.024; /* rim and bezel, as a part of the width */
    --frame-width: calc(var(--frame-height) * var(--frame-ratio) / (1 - 2 * var(--frame-edge) * (1 - var(--frame-ratio))));
    --frame-rim: calc(var(--frame-width) * 0.011);
    --frame-bezel: calc(var(--frame-width) * var(--frame-edge) - var(--frame-rim));
    --frame-radius: calc(var(--frame-width) * 0.141);
    --frame-screen-radius: calc(var(--frame-width) * 0.117);

    display: grid;
    justify-items: center;
    width: var(--frame-width);
    height: var(--frame-height);
    flex: none;
    padding: var(--frame-bezel);
    border: var(--frame-rim) solid #6b6b6b;
    border-radius: var(--frame-radius);
    background-color: #000;
    overflow: hidden;
  }

  /* Uniform bezel (the iPad Air/Pro 5.8% of body width) and near-square corners. */
  .device-frame[data-form='tablet'] {
    --frame-edge: 0.058;
    --frame-radius: calc(var(--frame-width) * 0.053);
    --frame-screen-radius: calc(var(--frame-width) * 0.02);
  }

  .device-frame-screen {
    grid-area: 1 / 1;
    width: 100%;
    height: 100%;
    border-radius: var(--frame-screen-radius);
    overflow: hidden;
  }

  .device-frame-screen > img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  /* Sits on the screen, so phones only: a tablet's pinhole is in the bezel. */
  .device-frame-island {
    grid-area: 1 / 1;
    z-index: 1;
    width: calc(var(--frame-width) * 0.28);
    height: calc(var(--frame-width) * 0.078);
    margin-top: calc(var(--frame-width) * 0.03);
    border-radius: calc(var(--frame-width) * 0.037);
    background-color: #000;
  }

  /* Squircles where the browser draws them; radii grow because a superellipse
     corner reads smaller at an equal radius (daisyUI's ratio). */
  @supports (corner-shape: superellipse(1.45)) {
    .device-frame {
      corner-shape: superellipse(1.45);
      --frame-radius: calc(var(--frame-width) * 0.195);
      --frame-screen-radius: calc(var(--frame-width) * 0.219);
    }

    .device-frame[data-form='tablet'] {
      --frame-radius: calc(var(--frame-width) * 0.073);
      --frame-screen-radius: calc(var(--frame-width) * 0.037);
    }

    .device-frame-screen {
      corner-shape: superellipse(1.87);
    }
  }
</style>
