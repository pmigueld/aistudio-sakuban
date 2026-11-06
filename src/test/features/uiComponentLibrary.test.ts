import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  Button,
  buttonVariants,
  Badge,
  badgeVariants,
  getStatusBadgeVariant,
  getRoleBadgeVariant,
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
  Input,
  Textarea,
  Switch,
  Kbd,
  Separator,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '../../components/ui';
import {
  SAKUBAN_STORIES,
  runAllStorybookChecks,
} from '../../components/ui/ui.stories';
import { cn } from '../../lib/utils';

describe('ShadCN UI Component Library & Storybook Consistency Suite', () => {
  it('merges Tailwind classes deterministically via cn()', () => {
    expect(cn('px-2 py-1', 'px-4', false && 'hidden')).toBe('py-1 px-4');
  });

  it('generates consistent CVA classes and tactile variants for Button', () => {
    const primary = buttonVariants({ variant: 'default', size: 'default' });
    expect(primary).toContain('skeuo-btn-primary');
    expect(primary).toContain('h-8');

    const agentic = buttonVariants({ variant: 'agentic', size: 'sm' });
    expect(agentic).toContain('skeuo-btn-agentic');
    expect(agentic).toContain('h-7');

    const secondary = buttonVariants({ variant: 'secondary', size: 'xs' });
    expect(secondary).toContain('skeuo-btn');
    expect(secondary).toContain('h-6');

    const html = renderToStaticMarkup(
      React.createElement(Button, { variant: 'emerald', size: 'sm' }, 'Merge Worktree')
    );
    expect(html).toContain('data-slot="button"');
    expect(html).toContain('data-variant="emerald"');
    expect(html).toContain('Merge Worktree');
  });

  it('maps all Sakuban CardStatus and CardRole values to CVA Badge variants', () => {
    expect(getStatusBadgeVariant('draft')).toBe('status-draft');
    expect(getStatusBadgeVariant('ready')).toBe('status-ready');
    expect(getStatusBadgeVariant('in-progress')).toBe('status-in-progress');
    expect(getStatusBadgeVariant('done')).toBe('status-done');
    expect(getStatusBadgeVariant('blocked')).toBe('status-blocked');

    expect(getRoleBadgeVariant('spec')).toBe('role-spec');
    expect(getRoleBadgeVariant('task')).toBe('role-task');
    expect(getRoleBadgeVariant('constraint')).toBe('role-constraint');
    expect(getRoleBadgeVariant('context')).toBe('role-context');

    const badgeHtml = renderToStaticMarkup(
      React.createElement(Badge, { variant: getStatusBadgeVariant('done') }, 'done')
    );
    expect(badgeHtml).toContain('data-slot="badge"');
    expect(badgeHtml).toContain('data-variant="status-done"');
    expect(badgeHtml).toContain('emerald');
  });

  it('renders Card compound slots with surface variants', () => {
    const html = renderToStaticMarkup(
      React.createElement(
        Card,
        { variant: 'skeuo' },
        React.createElement(
          CardHeader,
          null,
          React.createElement(CardTitle, null, '2.1 Context Slicer'),
          React.createElement(CardDescription, null, 'Deterministic XML compiler')
        ),
        React.createElement(CardContent, null, 'Body content'),
        React.createElement(CardFooter, null, 'Footer')
      )
    );
    expect(html).toContain('data-slot="card"');
    expect(html).toContain('skeuo-card');
    expect(html).toContain('data-slot="card-header"');
    expect(html).toContain('data-slot="card-title"');
    expect(html).toContain('data-slot="card-description"');
    expect(html).toContain('data-slot="card-content"');
    expect(html).toContain('data-slot="card-footer"');
  });

  it('renders Input, Textarea, Switch, Kbd, and Separator with accessible ARIA attributes', () => {
    const switchHtml = renderToStaticMarkup(
      React.createElement(Switch, { checked: true, variant: 'agentic', 'aria-label': 'Agent mode' })
    );
    expect(switchHtml).toContain('role="switch"');
    expect(switchHtml).toContain('aria-checked="true"');
    expect(switchHtml).toContain('data-state="checked"');

    const inputHtml = renderToStaticMarkup(
      React.createElement(Input, { variant: 'recessed', placeholder: 'Search...' })
    );
    expect(inputHtml).toContain('data-slot="input"');
    expect(inputHtml).toContain('skeuo-recessed');

    const textareaHtml = renderToStaticMarkup(
      React.createElement(Textarea, { variant: 'code', defaultValue: '# Root' })
    );
    expect(textareaHtml).toContain('data-slot="textarea"');
    expect(textareaHtml).toContain('font-mono');

    const kbdHtml = renderToStaticMarkup(React.createElement(Kbd, null, '⌘K'));
    expect(kbdHtml).toContain('data-slot="kbd"');
    expect(kbdHtml).toContain('skeuo-kbd');

    const sepHtml = renderToStaticMarkup(
      React.createElement(Separator, { orientation: 'vertical', decorative: false })
    );
    expect(sepHtml).toContain('role="separator"');
    expect(sepHtml).toContain('aria-orientation="vertical"');
  });

  it('renders Tabs, Dialog, and Sheet with proper ARIA roles and compound slots', () => {
    const tabsHtml = renderToStaticMarkup(
      React.createElement(
        Tabs,
        { defaultValue: 'agent', variant: 'underline' },
        React.createElement(
          TabsList,
          null,
          React.createElement(TabsTrigger, { value: 'agent' }, 'Agent'),
          React.createElement(TabsTrigger, { value: 'diffs' }, 'Diffs')
        ),
        React.createElement(TabsContent, { value: 'agent' }, 'Agent Thread Content'),
        React.createElement(TabsContent, { value: 'diffs' }, 'Hidden Diffs Content')
      )
    );
    expect(tabsHtml).toContain('role="tablist"');
    expect(tabsHtml).toContain('role="tab"');
    expect(tabsHtml).toContain('role="tabpanel"');
    expect(tabsHtml).toContain('Agent Thread Content');
    expect(tabsHtml).not.toContain('Hidden Diffs Content');

    const dialogHtml = renderToStaticMarkup(
      React.createElement(
        Dialog,
        { open: true },
        React.createElement(
          DialogContent,
          null,
          React.createElement(
            DialogHeader,
            null,
            React.createElement(DialogTitle, null, 'Settings'),
            React.createElement(DialogDescription, null, 'Configure options')
          ),
          React.createElement(DialogFooter, null, 'Done')
        )
      )
    );
    expect(dialogHtml).toContain('role="dialog"');
    expect(dialogHtml).toContain('aria-modal="true"');
    expect(dialogHtml).toContain('data-slot="dialog-title"');

    const sheetHtml = renderToStaticMarkup(
      React.createElement(
        Sheet,
        { open: true },
        React.createElement(
          SheetContent,
          { side: 'right' },
          React.createElement(
            SheetHeader,
            null,
            React.createElement(SheetTitle, null, 'Context Slice Studio')
          )
        )
      )
    );
    expect(sheetHtml).toContain('data-slot="sheet-content"');
    expect(sheetHtml).toContain('data-side="right"');
  });

  it('executes all CSF3 Storybook consistency checks and renders every story without errors', () => {
    expect(SAKUBAN_STORIES.length).toBeGreaterThanOrEqual(5);

    const checkResults = runAllStorybookChecks();
    expect(checkResults.length).toBeGreaterThan(0);
    for (const check of checkResults) {
      expect(check.passed).toBe(true);
    }

    // Render every CSF3 story with its default control args to verify zero runtime/SSR errors
    for (const story of SAKUBAN_STORIES) {
      const defaultArgs: Record<string, string | boolean> = {};
      for (const ctrl of story.controls) {
        defaultArgs[ctrl.name] = ctrl.defaultValue;
      }
      const renderedMarkup = renderToStaticMarkup(
        React.createElement(React.Fragment, null, story.render(defaultArgs))
      );
      expect(renderedMarkup.length).toBeGreaterThan(20);
      expect(story.codeSnippet(defaultArgs).length).toBeGreaterThan(10);
    }
  });
});
