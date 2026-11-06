import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/utils';
import type { CardRole, CardStatus } from '../../types';

const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-[4px] border px-1.5 py-0.5 text-[10px] font-mono font-semibold transition-colors select-none shrink-0',
  {
    variants: {
      variant: {
        default:
          'border-amber-600/35 bg-amber-500/15 text-amber-800 dark:bg-amber-400/15 dark:text-amber-300',
        secondary:
          'border-stone-300/80 dark:border-zinc-700 bg-stone-200/80 dark:bg-zinc-800 text-stone-700 dark:text-zinc-300',
        outline:
          'border-stone-300 dark:border-zinc-700 bg-transparent text-stone-600 dark:text-zinc-400',
        destructive:
          'border-rose-300/80 dark:border-rose-800 bg-rose-100/90 dark:bg-rose-950/80 text-rose-800 dark:text-rose-300',
        amber:
          'border-amber-400/50 bg-amber-100/90 dark:bg-amber-950/80 text-amber-900 dark:text-amber-300',
        purple:
          'border-purple-400/40 bg-purple-100/90 dark:bg-purple-950/80 text-purple-800 dark:text-purple-300',
        emerald:
          'border-emerald-400/40 bg-emerald-100/90 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300',
        sky:
          'border-sky-300/80 dark:border-sky-800 bg-sky-100/90 dark:bg-sky-950/80 text-sky-800 dark:text-sky-300',
        /* Sakuban Card Status Variants */
        'status-draft':
          'bg-stone-200/80 dark:bg-zinc-800 text-stone-700 dark:text-zinc-300 border-stone-300 dark:border-zinc-700',
        'status-ready':
          'bg-sky-100/90 dark:bg-sky-950/80 text-sky-800 dark:text-sky-300 border-sky-300/80 dark:border-sky-800',
        'status-in-progress':
          'bg-amber-100/90 dark:bg-amber-950/80 text-amber-900 dark:text-amber-300 border-amber-300/80 dark:border-amber-800',
        'status-done':
          'bg-emerald-100/90 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 border-emerald-300/80 dark:border-emerald-800',
        'status-blocked':
          'bg-rose-100/90 dark:bg-rose-950/80 text-rose-800 dark:text-rose-300 border-rose-300/80 dark:border-rose-800',
        /* Sakuban Card Role Variants */
        'role-spec':
          'text-indigo-700 dark:text-indigo-300 bg-indigo-500/10 border-indigo-400/30',
        'role-task':
          'text-amber-800 dark:text-amber-300 bg-amber-500/10 border-amber-500/30',
        'role-constraint':
          'text-rose-700 dark:text-rose-300 bg-rose-500/10 border-rose-400/30',
        'role-context':
          'text-teal-700 dark:text-teal-300 bg-teal-500/10 border-teal-400/30',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

export type BadgeVariant = NonNullable<VariantProps<typeof badgeVariants>['variant']>;

export function getStatusBadgeVariant(status: CardStatus): BadgeVariant {
  switch (status) {
    case 'ready':
      return 'status-ready';
    case 'in-progress':
      return 'status-in-progress';
    case 'done':
      return 'status-done';
    case 'blocked':
      return 'status-blocked';
    case 'draft':
    default:
      return 'status-draft';
  }
}

export function getRoleBadgeVariant(role: CardRole = 'spec'): BadgeVariant {
  switch (role) {
    case 'task':
      return 'role-task';
    case 'constraint':
      return 'role-constraint';
    case 'context':
      return 'role-context';
    case 'spec':
    default:
      return 'role-spec';
  }
}

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

const Badge = React.forwardRef<HTMLSpanElement, BadgeProps>(
  ({ className, variant, ...props }, ref) => {
    return (
      <span
        ref={ref}
        data-slot="badge"
        data-variant={variant || 'default'}
        className={cn(badgeVariants({ variant }), className)}
        {...props}
      />
    );
  }
);
Badge.displayName = 'Badge';

export { Badge, badgeVariants };
