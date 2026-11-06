import {
  NativeFilePickerCapabilities,
  NativePickedFile,
  NativePlatformKind,
} from '../types';

/**
 * Extended Window declarations for Desktop (Tauri v2, Chromium File System Access API)
 * and Mobile (Capacitor, iOS WKWebView UIDocumentPicker, Android SAF) bridges.
 */
interface ExtendedWindow extends Window {
  __TAURI_INTERNALS__?: Record<string, unknown>;
  __TAURI__?: {
    dialog?: {
      open?: (options?: Record<string, unknown>) => Promise<string | string[] | null>;
      save?: (options?: Record<string, unknown>) => Promise<string | null>;
    };
    fs?: {
      readTextFile?: (path: string) => Promise<string>;
      writeTextFile?: (path: string, contents: string) => Promise<void>;
    };
  };
  Capacitor?: {
    isNativePlatform?: () => boolean;
    getPlatform?: () => string;
    Plugins?: {
      FilePicker?: {
        pickFiles?: (options?: Record<string, unknown>) => Promise<{
          files: Array<{ name: string; path?: string; data?: string }>;
        }>;
      };
      Filesystem?: {
        writeFile?: (options: Record<string, unknown>) => Promise<void>;
      };
    };
  };
  webkit?: {
    messageHandlers?: {
      sakubanFilePicker?: {
        postMessage: (msg: Record<string, unknown>) => void;
      };
    };
  };
  AndroidFilePicker?: {
    openMarkdownFiles?: () => string;
    saveMarkdownFile?: (filename: string, content: string) => boolean;
  };
  showOpenFilePicker?: (options?: {
    multiple?: boolean;
    excludeAcceptAllOption?: boolean;
    types?: Array<{
      description: string;
      accept: Record<string, string[]>;
    }>;
  }) => Promise<FileSystemFileHandle[]>;
  showSaveFilePicker?: (options?: {
    suggestedName?: string;
    types?: Array<{
      description: string;
      accept: Record<string, string[]>;
    }>;
  }) => Promise<FileSystemFileHandle>;
  showDirectoryPicker?: (options?: {
    mode?: 'read' | 'readwrite';
  }) => Promise<FileSystemDirectoryHandle>;
}

interface FileSystemHandle {
  kind: 'file' | 'directory';
  name: string;
}

interface FileSystemFileHandle extends FileSystemHandle {
  kind: 'file';
  getFile: () => Promise<File>;
  createWritable: () => Promise<{
    write: (data: string | Blob) => Promise<void>;
    close: () => Promise<void>;
  }>;
}

interface FileSystemDirectoryHandle extends FileSystemHandle {
  kind: 'directory';
  values: () => AsyncIterableIterator<FileSystemFileHandle | FileSystemDirectoryHandle>;
}

/**
 * Detects the current host runtime and returns native file picker capabilities
 * for Desktop (Tauri v2, File System Access API) and Mobile (Capacitor, iOS, Android).
 */
export function detectFileSystemPlatform(win?: Window): NativeFilePickerCapabilities {
  const w = (win ?? (typeof window !== 'undefined' ? window : undefined)) as
    | ExtendedWindow
    | undefined;

  if (!w) {
    return {
      platform: 'web-fallback',
      label: 'Headless / Server Runtime',
      supportsDirectoryPicker: false,
      supportsNativeSaveInPlace: false,
      supportsMobileShareSheet: false,
    };
  }

  // 1. Tauri v2 Native Desktop Shell (macOS, Windows, Linux)
  if ('__TAURI_INTERNALS__' in w || '__TAURI__' in w) {
    return {
      platform: 'tauri-desktop',
      label: 'Tauri v2 Native Desktop FS',
      supportsDirectoryPicker: true,
      supportsNativeSaveInPlace: true,
      supportsMobileShareSheet: false,
    };
  }

  // 2. Capacitor Native Mobile Shell (iOS & Android)
  if (w.Capacitor?.isNativePlatform?.()) {
    const mobileOs = w.Capacitor.getPlatform?.() || 'mobile';
    return {
      platform: 'capacitor-mobile',
      label: `Capacitor Native (${mobileOs})`,
      supportsDirectoryPicker: false,
      supportsNativeSaveInPlace: true,
      supportsMobileShareSheet: true,
    };
  }

  // 3. iOS WKWebView Native UIDocumentPicker Bridge
  if (w.webkit?.messageHandlers?.sakubanFilePicker) {
    return {
      platform: 'ios-webkit',
      label: 'iOS UIDocumentPicker Bridge',
      supportsDirectoryPicker: true,
      supportsNativeSaveInPlace: true,
      supportsMobileShareSheet: true,
    };
  }

  // 4. Android Storage Access Framework (SAF) WebView Bridge
  if (w.AndroidFilePicker) {
    return {
      platform: 'android-saf',
      label: 'Android Storage Access Framework',
      supportsDirectoryPicker: true,
      supportsNativeSaveInPlace: true,
      supportsMobileShareSheet: true,
    };
  }

  const supportsShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  // 5. Modern Desktop Browser File System Access API (when not blocked by cross-origin iframe)
  const isTopFrame = (() => {
    try {
      return w.self === w.top;
    } catch {
      return false;
    }
  })();

  if (isTopFrame && typeof w.showOpenFilePicker === 'function') {
    return {
      platform: 'web-fsa',
      label: 'Native File System Access API',
      supportsDirectoryPicker: typeof w.showDirectoryPicker === 'function',
      supportsNativeSaveInPlace: typeof w.showSaveFilePicker === 'function',
      supportsMobileShareSheet: supportsShare,
    };
  }

  // 6. Universal Web / Mobile Browser Fallback (<input type="file"> + Web Share / Blob Download)
  return {
    platform: 'web-fallback',
    label: supportsShare ? 'Mobile / Web File Picker + Share Sheet' : 'Standard Web File Picker',
    supportsDirectoryPicker: true,
    supportsNativeSaveInPlace: false,
    supportsMobileShareSheet: supportsShare,
  };
}

/**
 * Retains optional in-memory FileSystemFileHandle references keyed by node ID
 * so desktop browsers / Tauri can save back to the exact file on disk without re-prompting.
 */
const activeFileHandles = new Map<string, FileSystemFileHandle>();
const activeTauriPaths = new Map<string, string>();

export function hasBoundNativeFileHandle(nodeId: string): boolean {
  return activeFileHandles.has(nodeId) || activeTauriPaths.has(nodeId);
}

/**
 * Opens the native file picker across Desktop (Tauri / FSA), Mobile (Capacitor / iOS / Android),
 * or Web Fallback, returning one or more Markdown specification files.
 */
export async function pickMarkdownFilesNatively(options?: {
  multiple?: boolean;
}): Promise<NativePickedFile[]> {
  const multiple = options?.multiple ?? true;
  const caps = detectFileSystemPlatform();
  const w = (typeof window !== 'undefined' ? window : undefined) as ExtendedWindow | undefined;
  if (!w) return [];

  // 1. Tauri v2 Native Dialog
  if (caps.platform === 'tauri-desktop' && w.__TAURI__?.dialog?.open && w.__TAURI__?.fs?.readTextFile) {
    try {
      const selected = await w.__TAURI__.dialog.open({
        multiple,
        filters: [{ name: 'Markdown Specifications', extensions: ['md', 'markdown', 'txt'] }],
      });
      if (!selected) return [];
      const paths = Array.isArray(selected) ? selected : [selected];
      const results: NativePickedFile[] = [];
      for (const filePath of paths) {
        const content = await w.__TAURI__.fs.readTextFile(filePath);
        const parts = filePath.split(/[/\\]/);
        const name = parts[parts.length - 1] || 'spec.md';
        results.push({ name, relativePath: filePath, content });
      }
      return results;
    } catch (err) {
      console.warn('Tauri file dialog cancelled or unavailable, falling back:', err);
    }
  }

  // 2. Capacitor Mobile FilePicker Plugin
  if (caps.platform === 'capacitor-mobile' && w.Capacitor?.Plugins?.FilePicker?.pickFiles) {
    try {
      const res = await w.Capacitor.Plugins.FilePicker.pickFiles({
        types: ['text/markdown', 'text/plain'],
        multiple,
        readData: true,
      });
      return (res.files || []).map((f) => ({
        name: f.name,
        relativePath: f.path || f.name,
        content: f.data ? atob(f.data) : '',
      }));
    } catch (err) {
      console.warn('Capacitor file picker cancelled or failed:', err);
      return [];
    }
  }

  // 3. Android SAF Native Bridge
  if (caps.platform === 'android-saf' && w.AndroidFilePicker?.openMarkdownFiles) {
    try {
      const rawJson = w.AndroidFilePicker.openMarkdownFiles();
      const parsed = JSON.parse(rawJson);
      if (Array.isArray(parsed)) {
        return parsed as NativePickedFile[];
      }
    } catch (err) {
      console.warn('Android SAF picker error:', err);
    }
  }

  // 4. Desktop Browser File System Access API
  if (caps.platform === 'web-fsa' && typeof w.showOpenFilePicker === 'function') {
    try {
      const handles = await w.showOpenFilePicker({
        multiple,
        types: [
          {
            description: 'Markdown Specifications (.md)',
            accept: {
              'text/markdown': ['.md', '.markdown'],
              'text/plain': ['.txt'],
            },
          },
        ],
      });
      const files: NativePickedFile[] = [];
      for (const handle of handles) {
        const file = await handle.getFile();
        const content = await file.text();
        files.push({
          name: file.name,
          relativePath: file.name,
          content,
          lastModified: file.lastModified,
        });
      }
      return files;
    } catch (err) {
      // If user aborted native picker, return empty; if SecurityError (e.g. iframe), fall through
      if ((err as Error)?.name === 'AbortError') {
        return [];
      }
    }
  }

  // 5. Universal HTML5 <input type="file"> Fallback (works on Desktop, iOS Safari, Android Chrome, and Sandboxed Iframes)
  return pickFilesViaHtmlInput({ multiple, directory: false });
}

/**
 * Opens a native directory picker to mount/import an entire folder tree of `.md` specifications.
 */
export async function pickMarkdownDirectoryNatively(): Promise<NativePickedFile[]> {
  const caps = detectFileSystemPlatform();
  const w = (typeof window !== 'undefined' ? window : undefined) as ExtendedWindow | undefined;
  if (!w) return [];

  // 1. Desktop Browser File System Access API (showDirectoryPicker)
  if (caps.platform === 'web-fsa' && typeof w.showDirectoryPicker === 'function') {
    try {
      const dirHandle = await w.showDirectoryPicker({ mode: 'read' });
      const results: NativePickedFile[] = [];

      async function walkDirectory(handle: FileSystemDirectoryHandle, prefix: string) {
        for await (const entry of handle.values()) {
          const entryPath = prefix ? `${prefix}/${entry.name}` : entry.name;
          if (entry.kind === 'directory') {
            if (!entry.name.startsWith('.') && entry.name !== 'node_modules' && entry.name !== 'dist') {
              await walkDirectory(entry, entryPath);
            }
          } else if (
            entry.kind === 'file' &&
            /\.(md|markdown|txt)$/i.test(entry.name)
          ) {
            const file = await entry.getFile();
            const content = await file.text();
            results.push({
              name: file.name,
              relativePath: `${dirHandle.name}/${entryPath}`,
              content,
              lastModified: file.lastModified,
            });
          }
        }
      }

      await walkDirectory(dirHandle, '');
      return results;
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') {
        return [];
      }
    }
  }

  // 2. HTML5 webkitdirectory fallback
  return pickFilesViaHtmlInput({ multiple: true, directory: true });
}

/**
 * Saves or exports a Markdown file using the best available native mechanism:
 * - In-place FileSystemFileHandle write (if bound)
 * - Native Save As dialog (`showSaveFilePicker` or Tauri `dialog.save`)
 * - Mobile Native Share Sheet (`navigator.share` with File) when requested on mobile
 * - Standard browser Blob download fallback
 */
export async function saveMarkdownFileNatively(params: {
  nodeId?: string;
  filename: string;
  content: string;
  preferMobileShare?: boolean;
}): Promise<{ saved: boolean; method: NativePlatformKind }> {
  const { nodeId, filename, content, preferMobileShare = false } = params;
  const cleanFilename = filename.endsWith('.md') ? filename : `${filename}.md`;
  const caps = detectFileSystemPlatform();
  const w = (typeof window !== 'undefined' ? window : undefined) as ExtendedWindow | undefined;

  if (!w) {
    return { saved: false, method: 'web-fallback' };
  }

  // 1. Tauri v2 Native Save
  if (caps.platform === 'tauri-desktop' && w.__TAURI__?.fs?.writeTextFile) {
    try {
      let targetPath = nodeId ? activeTauriPaths.get(nodeId) : undefined;
      if (!targetPath && w.__TAURI__?.dialog?.save) {
        targetPath =
          (await w.__TAURI__.dialog.save({
            defaultPath: cleanFilename,
            filters: [{ name: 'Markdown Specification', extensions: ['md'] }],
          })) ?? undefined;
      }
      if (targetPath) {
        await w.__TAURI__.fs.writeTextFile(targetPath, content);
        if (nodeId) activeTauriPaths.set(nodeId, targetPath);
        return { saved: true, method: 'tauri-desktop' };
      }
    } catch (err) {
      console.warn('Tauri native save error:', err);
    }
  }

  // 2. Mobile Native Share Sheet (iOS / Android) when requested
  if (preferMobileShare && typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      const file = new File([content], cleanFilename, { type: 'text/markdown' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: cleanFilename,
          text: `Sakuban Specification: ${cleanFilename}`,
          files: [file],
        });
        return { saved: true, method: 'capacitor-mobile' };
      }
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') {
        return { saved: false, method: 'capacitor-mobile' };
      }
    }
  }

  // 3. Desktop Browser File System Access API (existing handle or showSaveFilePicker)
  if (caps.platform === 'web-fsa') {
    try {
      let handle = nodeId ? activeFileHandles.get(nodeId) : undefined;
      if (!handle && typeof w.showSaveFilePicker === 'function') {
        handle = await w.showSaveFilePicker({
          suggestedName: cleanFilename,
          types: [
            {
              description: 'Markdown Specification (.md)',
              accept: { 'text/markdown': ['.md'] },
            },
          ],
        });
        if (nodeId && handle) {
          activeFileHandles.set(nodeId, handle);
        }
      }
      if (handle) {
        const writable = await handle.createWritable();
        await writable.write(content);
        await writable.close();
        return { saved: true, method: 'web-fsa' };
      }
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') {
        return { saved: false, method: 'web-fsa' };
      }
    }
  }

  // 4. Universal Browser Blob Download
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = cleanFilename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);

  return { saved: true, method: 'web-fallback' };
}

function pickFilesViaHtmlInput(options: {
  multiple: boolean;
  directory: boolean;
}): Promise<NativePickedFile[]> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.multiple = options.multiple;
    if (options.directory) {
      input.setAttribute('webkitdirectory', '');
      input.setAttribute('directory', '');
    } else {
      input.accept = '.md,.markdown,.txt,text/markdown,text/plain';
    }

    input.onchange = async (e) => {
      const fileList = (e.target as HTMLInputElement).files;
      if (!fileList || fileList.length === 0) {
        resolve([]);
        return;
      }

      const picked: NativePickedFile[] = [];
      const filesArray = Array.from(fileList).filter((f) =>
        options.directory ? /\.(md|markdown|txt)$/i.test(f.name) : true
      );

      for (const file of filesArray) {
        try {
          const text = await readFileAsText(file);
          const relPath =
            (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name;
          picked.push({
            name: file.name,
            relativePath: relPath,
            content: text,
            lastModified: file.lastModified,
          });
        } catch (err) {
          console.warn(`Failed reading file ${file.name}:`, err);
        }
      }

      resolve(picked);
    };

    input.oncancel = () => resolve([]);
    input.click();
  });
}

function readFileAsText(file: File): Promise<string> {
  if (typeof file.text === 'function') {
    return file.text();
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      const result = event.target?.result;
      resolve(typeof result === 'string' ? result : '');
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsText(file);
  });
}
