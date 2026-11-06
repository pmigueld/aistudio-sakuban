import * as React from 'react';
import { cn } from '../../lib/utils';

interface TabsContextValue {
  value: string;
  onValueChange: (value: string) => void;
  variant: 'default' | 'underline';
}

const TabsContext = React.createContext<TabsContextValue | null>(null);

function useTabsContext() {
  const ctx = React.useContext(TabsContext);
  if (!ctx) {
    throw new Error('Tabs compound components must be used within <Tabs>');
  }
  return ctx;
}

export interface TabsProps extends React.HTMLAttributes<HTMLDivElement> {
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  variant?: 'default' | 'underline';
}

const Tabs = React.forwardRef<HTMLDivElement, TabsProps>(
  (
    {
      className,
      value: controlledValue,
      defaultValue = '',
      onValueChange,
      variant = 'default',
      children,
      ...props
    },
    ref
  ) => {
    const [uncontrolledValue, setUncontrolledValue] = React.useState(defaultValue);
    const activeValue =
      controlledValue !== undefined ? controlledValue : uncontrolledValue;

    const handleValueChange = React.useCallback(
      (nextValue: string) => {
        if (controlledValue === undefined) {
          setUncontrolledValue(nextValue);
        }
        onValueChange?.(nextValue);
      },
      [controlledValue, onValueChange]
    );

    return (
      <TabsContext.Provider
        value={{ value: activeValue, onValueChange: handleValueChange, variant }}
      >
        <div
          ref={ref}
          data-slot="tabs"
          data-variant={variant}
          className={cn('flex flex-col', className)}
          {...props}
        >
          {children}
        </div>
      </TabsContext.Provider>
    );
  }
);
Tabs.displayName = 'Tabs';

const TabsList = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => {
  const { variant } = useTabsContext();
  return (
    <div
      ref={ref}
      role="tablist"
      data-slot="tabs-list"
      className={cn(
        variant === 'underline'
          ? 'flex items-center gap-1 border-b border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900'
          : 'inline-flex items-center gap-1 rounded-lg bg-stone-200/75 dark:bg-zinc-800/80 p-1 text-stone-600 dark:text-zinc-400 border border-stone-300/60 dark:border-zinc-700/60',
        className
      )}
      {...props}
    />
  );
});
TabsList.displayName = 'TabsList';

export interface TabsTriggerProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  value: string;
}

const TabsTrigger = React.forwardRef<HTMLButtonElement, TabsTriggerProps>(
  ({ className, value, onClick, ...props }, ref) => {
    const { value: activeValue, onValueChange, variant } = useTabsContext();
    const isActive = activeValue === value;

    return (
      <button
        ref={ref}
        type="button"
        role="tab"
        aria-selected={isActive}
        data-slot="tabs-trigger"
        data-state={isActive ? 'active' : 'inactive'}
        onClick={(e) => {
          onValueChange(value);
          onClick?.(e);
        }}
        className={cn(
          'inline-flex items-center justify-center gap-1.5 whitespace-nowrap text-xs font-semibold transition-all cursor-pointer select-none focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50',
          variant === 'underline'
            ? cn(
                'px-3 py-2 border-b-2',
                isActive
                  ? 'border-amber-500 text-amber-700 dark:text-amber-400'
                  : 'border-transparent text-stone-500 dark:text-zinc-400 hover:text-stone-800 dark:hover:text-zinc-200'
              )
            : cn(
                'px-2.5 py-1 rounded-[5px]',
                isActive
                  ? 'skeuo-btn bg-white dark:bg-zinc-800 text-stone-900 dark:text-zinc-100 shadow-2xs border border-stone-300/80 dark:border-zinc-700'
                  : 'text-stone-600 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-200'
              ),
          className
        )}
        {...props}
      />
    );
  }
);
TabsTrigger.displayName = 'TabsTrigger';

export interface TabsContentProps extends React.HTMLAttributes<HTMLDivElement> {
  value: string;
}

const TabsContent = React.forwardRef<HTMLDivElement, TabsContentProps>(
  ({ className, value, children, ...props }, ref) => {
    const { value: activeValue } = useTabsContext();
    if (activeValue !== value) return null;

    return (
      <div
        ref={ref}
        role="tabpanel"
        data-slot="tabs-content"
        data-state="active"
        className={cn('focus-visible:outline-none', className)}
        {...props}
      >
        {children}
      </div>
    );
  }
);
TabsContent.displayName = 'TabsContent';

export { Tabs, TabsList, TabsTrigger, TabsContent };
