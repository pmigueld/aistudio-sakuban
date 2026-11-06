import * as React from 'react';
import { cn } from '../../lib/utils';

export interface TooltipProviderProps {
  children: React.ReactNode;
}

const TooltipProvider: React.FC<TooltipProviderProps> = ({ children }) => <>{children}</>;

export interface TooltipProps {
  children: React.ReactNode;
  content?: string;
}

const Tooltip: React.FC<TooltipProps> = ({ children }) => (
  <span data-slot="tooltip" className="relative inline-flex group/tooltip">
    {children}
  </span>
);

const TooltipTrigger = React.forwardRef<
  HTMLSpanElement,
  React.HTMLAttributes<HTMLSpanElement>
>(({ className, ...props }, ref) => (
  <span ref={ref} data-slot="tooltip-trigger" className={cn('inline-flex', className)} {...props} />
));
TooltipTrigger.displayName = 'TooltipTrigger';

const TooltipContent = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    role="tooltip"
    data-slot="tooltip-content"
    className={cn(
      'pointer-events-none invisible opacity-0 group-hover/tooltip:visible group-hover/tooltip:opacity-100 transition-opacity absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 z-50 whitespace-nowrap rounded-[5px] bg-stone-900 dark:bg-zinc-800 px-2 py-1 text-[10px] font-mono text-stone-100 shadow-md border border-stone-700/80',
      className
    )}
    {...props}
  />
));
TooltipContent.displayName = 'TooltipContent';

export { TooltipProvider, Tooltip, TooltipTrigger, TooltipContent };
