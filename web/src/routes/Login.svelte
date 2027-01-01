<script lang="ts">
  import { push } from 'svelte-spa-router';
  import ErrorLine from '../lib/components/ErrorLine.svelte';
  import Icon from '../lib/components/Icon.svelte';
  import { login } from '../lib/api/session';
  import { errMsg } from '../lib/api/client';

  let token = $state('');
  let busy = $state(false);
  let error = $state<string | null>(null);

  async function submit(event: Event) {
    event.preventDefault();
    const value = token.trim();
    if (!value || busy) return;
    busy = true;
    error = null;
    try {
      await login(value);
      push('/');
    } catch (err) {
      error = errMsg(err, 'sign_in_failed');
    } finally {
      busy = false;
    }
  }
</script>

<main class="flex min-h-dvh items-center justify-center px-6">
  <form class="flex w-full max-w-xs flex-col" onsubmit={submit}>
    <Icon name="restore" size={40} class="text-primary" />
    <h1 class="mt-6 text-4xl font-semibold tracking-tight">AirVault</h1>
    <p class="mt-2 text-base-content/60">Sign in with your Web UI token</p>

    <input
      type="password"
      class="input mt-8 w-full input-lg"
      placeholder="Web UI token"
      autocomplete="current-password"
      aria-label="Web UI token"
      bind:value={token}
      disabled={busy}
      {@attach (node) => node.focus()}
    />
    <button type="submit" class="btn mt-3 btn-lg btn-primary" disabled={busy || !token.trim()}>
      {#if busy}<span class="loading loading-spinner loading-sm"></span>{/if}
      Sign in
    </button>
    <!-- Its line is always there, so a refusal moves nothing. -->
    <div class="mt-3 min-h-6"><ErrorLine {error} /></div>
  </form>
</main>
