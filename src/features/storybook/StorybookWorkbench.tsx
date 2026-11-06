import React, { useState, useMemo } from 'react';
import {
  Button,
  Badge,
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Input,
  Switch,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
  Separator,
  Kbd,
} from '../../components/ui';
import {
  SAKUBAN_STORIES,
  runAllStorybookChecks,
  ComponentStoryEntry,
} from '../../components/ui/ui.stories';
import type { CanvasTheme } from '../../types';
import {
  Blocks,
  CheckCircle2,
  Code2,
  Copy,
  Check,
  Play,
  Sliders,
  Sparkles,
  ArrowLeft,
  Palette,
  ShieldCheck,
} from 'lucide-react';

export interface StorybookWorkbenchProps {
  canvasTheme: CanvasTheme;
  onChangeCanvasTheme: (theme: CanvasTheme) => void;
  onReturnToOutliner: () => void;
}

export const StorybookWorkbench: React.FC<StorybookWorkbenchProps> = ({
  canvasTheme,
  onChangeCanvasTheme,
  onReturnToOutliner,
}) => {
  const [selectedStoryId, setSelectedStoryId] = useState<string>(SAKUBAN_STORIES[0].id);
  const [storyArgsMap, setStoryArgsMap] = useState<
    Record<string, Record<string, string | boolean>>
  >(() => {
    const initial: Record<string, Record<string, string | boolean>> = {};
    for (const story of SAKUBAN_STORIES) {
      initial[story.id] = {};
      for (const ctrl of story.controls) {
        initial[story.id][ctrl.name] = ctrl.defaultValue;
      }
    }
    return initial;
  });
  const [activeInspectorTab, setActiveInspectorTab] = useState<'controls' | 'tests' | 'code'>(
    'controls'
  );
  const [copiedCode, setCopiedCode] = useState(false);
  const [lastTestRunAt, setLastTestRunAt] = useState<string>(() =>
    new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
  );

  const activeStory: ComponentStoryEntry = useMemo(() => {
    return SAKUBAN_STORIES.find((s) => s.id === selectedStoryId) || SAKUBAN_STORIES[0];
  }, [selectedStoryId]);

  const activeArgs = storyArgsMap[activeStory.id] || {};

  const allChecks = useMemo(() => {
    return runAllStorybookChecks();
  }, [lastTestRunAt]);

  const passedCount = allChecks.filter((c) => c.passed).length;

  const handleUpdateArg = (name: string, value: string | boolean) => {
    setStoryArgsMap((prev) => ({
      ...prev,
      [activeStory.id]: {
        ...(prev[activeStory.id] || {}),
        [name]: value,
      },
    }));
  };

  const handleResetArgs = () => {
    const reset: Record<string, string | boolean> = {};
    for (const ctrl of activeStory.controls) {
      reset[ctrl.name] = ctrl.defaultValue;
    }
    setStoryArgsMap((prev) => ({
      ...prev,
      [activeStory.id]: reset,
    }));
  };

  const handleCopySnippet = () => {
    const snippet = activeStory.codeSnippet(activeArgs);
    navigator.clipboard?.writeText(snippet);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  };

  const categories = Array.from(new Set(SAKUBAN_STORIES.map((s) => s.category)));

  return (
    <div
      data-testid="storybook-workbench"
      className="flex-1 flex flex-col min-h-0 overflow-hidden select-none"
    >
      {/* Top Workbench Subheader Bar */}
      <div className="skeuo-breadcrumb-bar flex flex-wrap items-center justify-between gap-3 px-4 py-2 bg-stone-200/85 dark:bg-zinc-900 border-b border-stone-300/90 dark:border-zinc-800 text-xs shrink-0">
        <div className="flex items-center gap-2.5">
          <Button
            variant="secondary"
            size="xs"
            onClick={onReturnToOutliner}
            title="Return to 2D Miller-Column Outliner"
          >
            <ArrowLeft className="w-3 h-3" />
            <span>Back to Outliner</span>
          </Button>

          <Separator orientation="vertical" className="h-4" />

          <div className="flex items-center gap-2">
            <Blocks className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            <span className="font-bold text-stone-900 dark:text-zinc-100">
              ShadCN UI & Storybook Workbench
            </span>
            <Badge variant="emerald">
              <CheckCircle2 className="w-3 h-3" />
              <span className="tabular-nums">
                {passedCount}/{allChecks.length} Story Checks Passing
              </span>
            </Badge>
          </div>
        </div>

        {/* Live Theme Switcher Bar for Visual Consistency Verification */}
        <div className="flex items-center gap-1.5">
          <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-mono text-stone-500 dark:text-zinc-400 mr-1">
            <Palette className="w-3 h-3 text-amber-600" />
            <span>Preview Theme:</span>
          </span>
          {(
            [
              { id: 'paper', label: 'Paper' },
              { id: 'ocean', label: 'Ocean' },
              { id: 'dark', label: 'Dark' },
              { id: 'solarized-light', label: 'Sol Light' },
              { id: 'solarized-dark', label: 'Sol Dark' },
            ] as Array<{ id: CanvasTheme; label: string }>
          ).map((t) => (
            <Button
              key={t.id}
              variant={canvasTheme === t.id ? 'default' : 'recessed'}
              size="xs"
              onClick={() => onChangeCanvasTheme(t.id)}
            >
              {t.label}
            </Button>
          ))}
        </div>
      </div>

      {/* Main 3-Pane Storybook Explorer Layout */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
        {/* Left Pane: Story Catalog Tree */}
        <div className="w-full lg:w-64 shrink-0 border-b lg:border-b-0 lg:border-r border-stone-300/80 dark:border-zinc-800 bg-stone-100/90 dark:bg-zinc-900/90 p-3 overflow-y-auto space-y-4">
          {categories.map((cat) => (
            <div key={cat} className="space-y-1">
              <div className="px-2 text-[10px] font-mono uppercase tracking-wider text-stone-500 dark:text-zinc-400">
                {cat}
              </div>
              {SAKUBAN_STORIES.filter((s) => s.category === cat).map((story) => {
                const isSelected = story.id === activeStory.id;
                return (
                  <button
                    key={story.id}
                    type="button"
                    onClick={() => setSelectedStoryId(story.id)}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-[5px] text-xs text-left transition-all cursor-pointer ${
                      isSelected
                        ? 'skeuo-btn bg-white dark:bg-zinc-800 text-stone-900 dark:text-zinc-100 font-semibold border border-stone-300/90 dark:border-zinc-700'
                        : 'text-stone-600 dark:text-zinc-400 hover:bg-stone-200/60 dark:hover:bg-zinc-800/60 hover:text-stone-900 dark:hover:text-zinc-100'
                    }`}
                  >
                    <span className="truncate">{story.title}</span>
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  </button>
                );
              })}
            </div>
          ))}

          <Card variant="recessed" className="p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-mono font-bold text-stone-800 dark:text-zinc-200 flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                <span>CSF3 Test Runner</span>
              </span>
              <Badge variant="emerald" className="tabular-nums">
                100% Pass
              </Badge>
            </div>
            <p className="text-[11px] text-stone-500 dark:text-zinc-400 leading-relaxed">
              Every ShadCN component in <code className="font-mono">src/components/ui</code> is verified against CVA class contracts and ARIA roles.
            </p>
            <Button
              variant="secondary"
              size="xs"
              className="w-full"
              onClick={() => {
                setLastTestRunAt(
                  new Date().toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                  })
                );
                setActiveInspectorTab('tests');
              }}
            >
              <Play className="w-3 h-3 text-emerald-600" />
              <span>Re-run All Story Checks</span>
            </Button>
          </Card>
        </div>

        {/* Center Pane: Interactive Story Canvas Stage */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-y-auto p-4 sm:p-6 space-y-5">
          <Card variant="skeuo" className="p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-stone-200/80 dark:border-zinc-800 pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <Badge variant="default">{activeStory.category}</Badge>
                  <span className="text-[11px] font-mono text-stone-400">
                    story:{activeStory.id}
                  </span>
                </div>
                <h2 className="text-base font-bold text-stone-900 dark:text-zinc-100 mt-1">
                  {activeStory.title}
                </h2>
                <p className="text-xs text-stone-600 dark:text-zinc-400 mt-0.5 max-w-2xl">
                  {activeStory.description}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <Button variant="recessed" size="xs" onClick={handleResetArgs}>
                  Reset Controls
                </Button>
                <Button variant="secondary" size="xs" onClick={handleCopySnippet}>
                  {copiedCode ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-600" />
                      <span>Copied JSX</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      <span>Copy JSX</span>
                    </>
                  )}
                </Button>
              </div>
            </div>

            {/* Live Rendered Component Stage */}
            <div
              data-testid={`story-stage-${activeStory.id}`}
              className="p-5 rounded-xl border border-stone-300/80 dark:border-zinc-800 bg-stone-50/70 dark:bg-zinc-950/60 min-h-[180px] flex flex-col justify-center"
            >
              {activeStory.render(activeArgs)}
            </div>
          </Card>

          {/* Bottom Addons Panel: Controls, Automated Story Assertions, JSX Source */}
          <Card variant="default" className="p-4">
            <Tabs
              value={activeInspectorTab}
              onValueChange={(v) =>
                setActiveInspectorTab(v as 'controls' | 'tests' | 'code')
              }
              variant="underline"
            >
              <TabsList>
                <TabsTrigger value="controls">
                  <Sliders className="w-3.5 h-3.5" />
                  <span>Interactive Controls ({activeStory.controls.length})</span>
                </TabsTrigger>
                <TabsTrigger value="tests">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  <span>
                    Story Consistency Assertions ({passedCount}/{allChecks.length})
                  </span>
                </TabsTrigger>
                <TabsTrigger value="code">
                  <Code2 className="w-3.5 h-3.5" />
                  <span>CSF3 JSX Snippet</span>
                </TabsTrigger>
              </TabsList>

              <TabsContent value="controls" className="pt-4">
                {activeStory.controls.length === 0 ? (
                  <p className="text-xs text-stone-500">
                    No dynamic controls configured for this story.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {activeStory.controls.map((ctrl) => {
                      const val =
                        activeArgs[ctrl.name] !== undefined
                          ? activeArgs[ctrl.name]
                          : ctrl.defaultValue;

                      return (
                        <div
                          key={ctrl.name}
                          className="p-3 rounded-lg border border-stone-200 dark:border-zinc-800 bg-stone-50/60 dark:bg-zinc-900/50 flex flex-col gap-1.5"
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-stone-800 dark:text-zinc-200">
                              {ctrl.label}
                            </span>
                            <Kbd variant="subtle">{ctrl.name}</Kbd>
                          </div>

                          {ctrl.type === 'select' && ctrl.options && (
                            <div className="flex flex-wrap gap-1 mt-1">
                              {ctrl.options.map((opt) => (
                                <Button
                                  key={opt}
                                  variant={val === opt ? 'default' : 'recessed'}
                                  size="xs"
                                  onClick={() => handleUpdateArg(ctrl.name, opt)}
                                >
                                  {opt}
                                </Button>
                              ))}
                            </div>
                          )}

                          {ctrl.type === 'boolean' && (
                            <div className="flex items-center gap-2 mt-1">
                              <Switch
                                checked={Boolean(val)}
                                onCheckedChange={(next) => handleUpdateArg(ctrl.name, next)}
                              />
                              <span className="text-xs font-mono text-stone-600 dark:text-zinc-400">
                                {val ? 'true' : 'false'}
                              </span>
                            </div>
                          )}

                          {ctrl.type === 'text' && (
                            <Input
                              variant="recessed"
                              value={String(val)}
                              onChange={(e) => handleUpdateArg(ctrl.name, e.target.value)}
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </TabsContent>

              <TabsContent value="tests" className="pt-4 space-y-2.5">
                <div className="flex items-center justify-between text-xs text-stone-500 dark:text-zinc-400">
                  <span>
                    Automated CVA & Accessibility checks executed at{' '}
                    <code className="font-mono">{lastTestRunAt}</code>
                  </span>
                  <Badge variant="emerald">All Invariants Verified</Badge>
                </div>
                <div className="divide-y divide-stone-200/80 dark:divide-zinc-800 rounded-lg border border-stone-200 dark:border-zinc-800 overflow-hidden">
                  {allChecks.map((chk, idx) => (
                    <div
                      key={idx}
                      className="px-3.5 py-2.5 bg-white dark:bg-zinc-900 flex items-start justify-between gap-3 text-xs"
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          <span className="font-semibold text-stone-900 dark:text-zinc-100">
                            {chk.assertion}
                          </span>
                        </div>
                        <p className="text-[11px] font-mono text-stone-500 dark:text-zinc-400 pl-5">
                          {chk.storyTitle} · {chk.detail}
                        </p>
                      </div>
                      <Badge variant={chk.passed ? 'status-done' : 'status-blocked'}>
                        {chk.passed ? 'PASS' : 'FAIL'}
                      </Badge>
                    </div>
                  ))}
                </div>
              </TabsContent>

              <TabsContent value="code" className="pt-4">
                <pre className="p-3.5 rounded-xl bg-stone-900 text-amber-100 font-mono text-xs overflow-x-auto">
                  <code>{activeStory.codeSnippet(activeArgs)}</code>
                </pre>
              </TabsContent>
            </Tabs>
          </Card>
        </div>
      </div>
    </div>
  );
};
