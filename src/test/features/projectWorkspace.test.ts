import { describe, it, expect } from 'vitest';
import {
  computeProjectNodeMetrics,
  createProjectDocument,
  createProjectFolder,
  deleteProjectNode,
  duplicateProjectDocument,
  getProjectChildren,
  getProjectNodeLineage,
  getProjectNodePathString,
  getSampleProjectWorkspace,
  importPickedFilesIntoWorkspace,
  moveProjectNode,
  renameProjectNode,
  reorderProjectNode,
  syncOpenDocumentIntoWorkspace,
} from '../../lib/projectWorkspace';
import { detectFileSystemPlatform } from '../../lib/nativeFilePicker';
import { PROJECT_ROOT_ID } from '../../types';

describe('Miller-Column Project & File Organization + Native Picker Bridge', () => {
  it('initializes a multi-folder, multi-document specification workspace with SPECIFICATION.md', () => {
    const ws = getSampleProjectWorkspace();
    expect(ws.activeView).toBe('project');
    expect(ws.nodes['doc-living-spec']).toBeDefined();
    expect(ws.nodes['doc-living-spec'].name).toBe('SPECIFICATION.md');
    expect(ws.nodes['folder-core']).toBeDefined();
    expect(ws.nodes['folder-statecharts']).toBeDefined();

    const metrics = computeProjectNodeMetrics(PROJECT_ROOT_ID, ws.nodes);
    expect(metrics.folderCount).toBeGreaterThanOrEqual(5);
    expect(metrics.documentCount).toBeGreaterThanOrEqual(7);
    expect(metrics.cardCount).toBeGreaterThan(25);
  });

  it('computes Miller-column folder lineage and slash-separated paths for nested documents', () => {
    const ws = getSampleProjectWorkspace();
    const lineage = getProjectNodeLineage('doc-workspace-machine', ws.nodes);
    expect(lineage).toEqual([
      'folder-core',
      'folder-statecharts',
      'doc-workspace-machine',
    ]);

    const pathStr = getProjectNodePathString('doc-workspace-machine', ws.nodes);
    expect(pathStr).toBe('01-core-architecture/statecharts/workspace-machine-spec.md');
  });

  it('creates folders and specification documents inside target Miller columns', () => {
    let ws = getSampleProjectWorkspace();
    ws = createProjectFolder(ws, 'folder-core', 'canvas-physics', 'Pan and zoom specs');
    const createdFolderId = ws.activeNodeId;
    expect(ws.nodes[createdFolderId].type).toBe('folder');
    expect(ws.nodes[createdFolderId].parentId).toBe('folder-core');

    ws = createProjectDocument(
      ws,
      createdFolderId,
      'bezier-curves',
      'Cubic Bezier Spline Spec',
      'agentic'
    );
    const createdDocId = ws.activeNodeId;
    expect(ws.nodes[createdDocId].type).toBe('document');
    expect(ws.nodes[createdDocId].name).toBe('bezier-curves.md');
    expect(ws.nodes[createdDocId].parentId).toBe(createdFolderId);
    expect(ws.nodes[createdDocId].document?.title).toBe('Cubic Bezier Spline Spec');
    expect(ws.nodes[createdDocId].document?.mode).toBe('agentic');
  });

  it('supports renaming, reordering, moving (with cycle prevention), duplicating, and cascading delete', () => {
    let ws = getSampleProjectWorkspace();

    // Rename
    ws = renameProjectNode(ws, 'folder-context', '02-compiler-pipeline', 'Updated description');
    expect(ws.nodes['folder-context'].name).toBe('02-compiler-pipeline');

    // Prevent moving a parent folder into its own child subfolder
    const beforeCycleMove = ws;
    ws = moveProjectNode(ws, 'folder-core', 'folder-statecharts');
    expect(ws.nodes['folder-core'].parentId).toBeNull();
    expect(ws).toBe(beforeCycleMove);

    // Move document into another folder
    ws = moveProjectNode(ws, 'doc-miller-layout', 'folder-context');
    expect(ws.nodes['doc-miller-layout'].parentId).toBe('folder-context');

    // Reorder root items
    const initialRoots = getProjectChildren(null, ws.nodes);
    const firstId = initialRoots[0].id;
    const secondId = initialRoots[1].id;
    ws = reorderProjectNode(ws, firstId, 'down');
    const reorderedRoots = getProjectChildren(null, ws.nodes);
    expect(reorderedRoots[0].id).toBe(secondId);
    expect(reorderedRoots[1].id).toBe(firstId);

    // Duplicate document
    ws = duplicateProjectDocument(ws, 'doc-context-slicer');
    const dupNode = ws.nodes[ws.activeNodeId];
    expect(dupNode.name).toBe('deterministic-slicer-rfc-copy.md');
    expect(dupNode.document?.title).toContain('(Copy)');

    // Cascading delete of folder-core also deletes folder-statecharts and doc-workspace-machine
    ws = deleteProjectNode(ws, 'folder-core');
    expect(ws.nodes['folder-core']).toBeUndefined();
    expect(ws.nodes['folder-statecharts']).toBeUndefined();
    expect(ws.nodes['doc-workspace-machine']).toBeUndefined();
  });

  it('synchronizes edits from the active DocumentState back into the open ProjectFileNode', () => {
    let ws = getSampleProjectWorkspace();
    const openDoc = ws.nodes[ws.openDocumentNodeId].document!;
    const modifiedDoc = {
      ...openDoc,
      title: 'Updated Living Architecture Spec',
    };

    ws = syncOpenDocumentIntoWorkspace(ws, modifiedDoc);
    expect(ws.nodes[ws.openDocumentNodeId].document?.title).toBe(
      'Updated Living Architecture Spec'
    );
  });

  it('imports nested directory files from native file/directory pickers into Miller columns', () => {
    let ws = getSampleProjectWorkspace();
    ws = importPickedFilesIntoWorkspace(ws, null, [
      {
        name: 'mobile-sync.md',
        relativePath: '05-mobile-suite/offline/mobile-sync.md',
        content: `---\ntitle: "Mobile Offline Sync Spec"\nmode: "agentic"\n---\n\n# 1. SQLite Sync <!-- card:id="sqlite-sync" status="ready" role="spec" -->\nOffline CRDT queue.`,
      },
    ]);

    const importedDocNode = ws.nodes[ws.openDocumentNodeId];
    expect(importedDocNode.name).toBe('mobile-sync.md');
    expect(importedDocNode.document?.title).toBe('Mobile Offline Sync Spec');
    expect(
      getProjectNodePathString(importedDocNode.id, ws.nodes)
    ).toBe('05-mobile-suite/offline/mobile-sync.md');
  });

  it('detects Desktop (Tauri v2, FSA) and Mobile (Capacitor, iOS, Android) native file picker platforms', () => {
    const tauriMock = { __TAURI_INTERNALS__: {} } as unknown as Window;
    expect(detectFileSystemPlatform(tauriMock).platform).toBe('tauri-desktop');

    const capacitorMock = {
      Capacitor: { isNativePlatform: () => true, getPlatform: () => 'ios' },
    } as unknown as Window;
    expect(detectFileSystemPlatform(capacitorMock).platform).toBe('capacitor-mobile');

    const iosWebkitMock = {
      webkit: { messageHandlers: { sakubanFilePicker: { postMessage: () => {} } } },
    } as unknown as Window;
    expect(detectFileSystemPlatform(iosWebkitMock).platform).toBe('ios-webkit');

    const androidSafMock = {
      AndroidFilePicker: { openMarkdownFiles: () => '[]' },
    } as unknown as Window;
    expect(detectFileSystemPlatform(androidSafMock).platform).toBe('android-saf');
  });
});
