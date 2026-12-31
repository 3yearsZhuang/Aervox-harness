import { computed } from 'vue';
import { useWorkbenchContext } from './workbench-context';

/** Keep the active session discoverable even when it predates the first loaded page. */
export function useWorkbenchSessions() {
  const { sessions, projects } = useWorkbenchContext();
  const rows = computed(() => {
    const current = sessions.activeSession?.value;
    const rows = sessions.sessions.value;
    const all = current && !rows.some(row => row.id === current.id) ? [current, ...rows] : rows;
    const projectId = projects?.selectedProjectId.value;
    return projectId ? all.filter(row => row.projectId === projectId) : all;
  });

  function filterProject(projectId: string | null) {
    projects?.selectProject(projectId);
    return sessions.fetchSessions({ projectId: projectId || undefined, preserveSelection: true, includeActive: true, pageSize: 100 });
  }
  return { rows, filterProject };
}
