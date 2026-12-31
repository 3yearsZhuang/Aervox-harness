import { reactive } from 'vue';
import type { StoryLine } from './useWorkbenchConversation';

type Scene = 'home' | 'chat' | 'thread' | 'recall' | 'desk' | 'writing' | 'focus';
export interface WindowDraft {
  title: string;
  body: string;
  selection?: [number, number];
  undo?: { before: string; after: string; source: string | number; text: string };
}

export function canUseText(line?: StoryLine): line is StoryLine {
  return Boolean(line && !line.withheld && line.speaker !== 'system' && line.text.trim()
    && (line.readOnly ? line.savedComplete : line.state === 'complete'));
}

/** Explicitly insert at a selection or append. Never undo over a later user edit. */
export function insertSuggestion(draft: WindowDraft, line: Pick<StoryLine, 'id' | 'turnId' | 'text'>, range?: [number, number]) {
  const { text } = line;
  const before = draft.body;
  const after = range
    ? before.slice(0, range[0]) + text + before.slice(range[1])
    : [before.trimEnd(), text].filter(Boolean).join('\n\n');
  if (before === after) return;
  draft.body = after;
  draft.undo = { before, after, source: line.turnId ?? line.id, text };
}

export function undoSuggestion(draft: WindowDraft) {
  if (draft.undo?.after === draft.body) draft.body = draft.undo.before;
  draft.undo = undefined;
}

export function useWindowStudio() {
  // This map belongs to one workbench lifetime. No saved transcript or writing
  // text is put in local storage, and switching views never submits a draft.
  const drafts = reactive(new Map<string, WindowDraft>());
  function draftFor(sessionId: string) {
    let draft = drafts.get(sessionId);
    if (!draft) {
      draft = reactive<WindowDraft>({ title: '', body: '' });
      drafts.set(sessionId, draft);
    }
    return draft;
  }

  const state = reactive({
    scene: 'home' as Scene,
    dimmed: false,
    guideOpen: false,
    returnFromRecall: 'home' as Scene,
    returnFromFocus: 'home' as Scene,
    draftFor,
    get hasDrafts() {
      return [...drafts.values()].some(draft => draft.title.trim() || draft.body.trim());
    },
    home() {
      state.guideOpen = false;
      state.scene = 'home';
      state.returnFromRecall = 'home';
      state.returnFromFocus = 'home';
    },
    open(scene: Scene) {
      if (state.scene === scene) return;
      if (scene === 'recall') state.returnFromRecall = state.scene;
      if (scene === 'focus') state.returnFromFocus = state.scene;
      state.guideOpen = false;
      state.scene = scene;
    },
    back() {
      if (state.scene === 'recall') state.scene = state.returnFromRecall;
      else if (state.scene === 'focus') state.scene = state.returnFromFocus;
      else if (state.scene === 'writing') state.open('desk');
      else state.home();
    },
  });
  return state;
}
