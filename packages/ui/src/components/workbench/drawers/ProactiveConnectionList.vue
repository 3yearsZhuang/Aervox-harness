<script setup lang="ts">
import { RefreshCw, Trash2 } from 'lucide-vue-next';
import type { ProactiveConnectionView } from '@aervox/contracts/proactive';
import { AervoxButton } from '../../../primitives';
import { useWorkbenchContext } from '../../../composables/workbench-context';

defineProps<{ connections: readonly ProactiveConnectionView[]; provider: string }>();
const { proactive } = useWorkbenchContext();
const { proactiveBusy, integrationTime, syncProactiveConnection, deleteProactiveConnection } = proactive;
</script>

<template>
  <ul v-if="connections.length" class="proactive-connection-list" :aria-label="provider">
    <li v-for="connection in connections" :key="connection.id">
      <div>
        <strong>{{ connection.displayName }}</strong>
        <small v-if="connection.endpoint">{{ connection.endpoint }}</small>
        <small>{{ connection.state === 'active' ? '已连接' : connection.state }} · {{ integrationTime(connection.lastSyncAt) }}</small>
      </div>
      <AervoxButton icon-only variant="ghost" :icon="RefreshCw" :aria-label="'同步 ' + connection.displayName"
        :disabled="proactiveBusy" @click="syncProactiveConnection(connection.provider, connection.id)" />
      <AervoxButton icon-only variant="ghost" :icon="Trash2" :aria-label="'撤销 ' + connection.displayName + ' 连接'"
        :disabled="proactiveBusy" @click="deleteProactiveConnection(connection.provider, connection.id, connection.displayName)" />
    </li>
  </ul>
</template>

<style scoped>
ul { margin: 0; padding: 0; list-style: none; }
li { display: grid; grid-template-columns: minmax(0, 1fr) auto auto; align-items: center; gap: 6px; padding-block: 8px; }
li > div { display: grid; gap: 4px; overflow-wrap: anywhere; }
li small { color: var(--text-muted); }
li .aervox-btn { inline-size: 44px; block-size: 44px; }
li .aervox-btn:last-child { color: var(--danger); }
</style>
