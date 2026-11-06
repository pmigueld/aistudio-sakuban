import { DocumentState, ProjectWorkspaceState, StorageAdapter } from '../types';
import { getSampleDocument } from './sampleDocument';
import { getSampleProjectWorkspace } from './projectWorkspace';
import { pickMarkdownFilesNatively, saveMarkdownFileNatively } from './nativeFilePicker';

const STORAGE_KEY = 'sakuban_document_v1';
const PROJECT_STORAGE_KEY = 'sakuban_project_workspace_v1';
const LEGACY_SAMPLE_TITLE = 'Sakuban Keikaku Specification';
const LIVING_SPEC_TITLE = 'Sakuban (策盤) Living Architecture Specification';

export class LocalStorageAdapter implements StorageAdapter {
  async loadDocument(): Promise<DocumentState | null> {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (!saved) {
        return getSampleDocument();
      }
      const parsed = JSON.parse(saved);
      if (parsed && parsed.cards && Object.keys(parsed.cards).length > 0) {
        // Automatically upgrade legacy or canonical living specification documents with latest /SPECIFICATION.md cards
        if (parsed.title === LEGACY_SAMPLE_TITLE) {
          const livingDoc = getSampleDocument();
          await this.saveDocument(livingDoc);
          return livingDoc;
        }
        if (parsed.title === LIVING_SPEC_TITLE) {
          const latestLivingSpec = getSampleDocument();
          const syncedDoc: DocumentState = {
            ...latestLivingSpec,
            ...parsed,
            cards: {
              ...(parsed.cards || {}),
              ...latestLivingSpec.cards,
            },
          };
          await this.saveDocument(syncedDoc);
          return syncedDoc;
        }
        return parsed as DocumentState;
      }
      return getSampleDocument();
    } catch (e) {
      console.warn('Failed to parse saved document from localStorage, falling back to sample:', e);
      return getSampleDocument();
    }
  }

  async saveDocument(doc: DocumentState): Promise<void> {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(doc));
    } catch (e) {
      console.error('Failed to save document to localStorage:', e);
    }
  }

  async loadProjectWorkspace(): Promise<ProjectWorkspaceState> {
    try {
      const saved = localStorage.getItem(PROJECT_STORAGE_KEY);
      if (!saved) {
        const sampleWorkspace = getSampleProjectWorkspace();
        await this.saveProjectWorkspace(sampleWorkspace);
        return sampleWorkspace;
      }
      const parsed = JSON.parse(saved) as ProjectWorkspaceState;
      if (parsed && parsed.nodes && Object.keys(parsed.nodes).length > 0) {
        // Always ensure the canonical SPECIFICATION.md node stays synchronized with /SPECIFICATION.md
        if (parsed.nodes['doc-living-spec']) {
          const latestLivingSpec = getSampleDocument();
          const currentLivingDoc = parsed.nodes['doc-living-spec'].document;
          parsed.nodes['doc-living-spec'] = {
            ...parsed.nodes['doc-living-spec'],
            document: {
              ...latestLivingSpec,
              ...(currentLivingDoc || {}),
              cards: {
                ...(currentLivingDoc?.cards || {}),
                ...latestLivingSpec.cards,
              },
            },
          };
        }
        return parsed;
      }
      return getSampleProjectWorkspace();
    } catch (e) {
      console.warn('Failed to parse project workspace from localStorage, falling back to sample:', e);
      return getSampleProjectWorkspace();
    }
  }

  async saveProjectWorkspace(workspace: ProjectWorkspaceState): Promise<void> {
    try {
      localStorage.setItem(PROJECT_STORAGE_KEY, JSON.stringify(workspace));
    } catch (e) {
      console.error('Failed to save project workspace to localStorage:', e);
    }
  }

  async exportMarkdown(filename: string, content: string): Promise<void> {
    await saveMarkdownFileNatively({ filename, content });
  }

  async importMarkdown(): Promise<string | null> {
    const picked = await pickMarkdownFilesNatively({ multiple: false });
    return picked[0]?.content ?? null;
  }
}

/**
 * Cross-platform Storage & File System Bridge (Browser, Tauri v2 Desktop, Capacitor / Mobile)
 */
export function createDefaultStorageAdapter(): StorageAdapter {
  return new LocalStorageAdapter();
}

