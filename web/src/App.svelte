<script lang="ts">
  import { router } from 'svelte-spa-router';
  import Login from './routes/Login.svelte';
  import Shell from './routes/Shell.svelte';
</script>

<!-- Login goes without the shell, whose event stream would 401 here. -->
{#if router.location === '/login'}<Login />{:else}<Shell />{/if}
