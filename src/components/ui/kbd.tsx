import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/utils';

const kbdVariants = cva(
  'inline-flex items-center justify-center font-mono select-none shrink-0',
  {
    variants: {
      variant: {
        default:
          'skeuo-kbd px-1.5 py-0.5 rounded-[4px] text-[10px]',
        subtle:
          'px-1.5 py-0.5 rounded-[3px] text-[10px] bg-stone-200/80 dark:bg-zinc-900 text-stone-600 dark:text-zinc-400 border border-stone-300/80 dark:border-zinc-700',
        outline:
          'px-1.5 py-0.5 rounded-[4px] text-[10px] bg-white dark:bg-zinc-800 text-stone-700 dark:text-zinc-300 border border-stone-300 dark:border-zinc-700',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

export interface KbdProps
  extends React.HTMLAttributes<HTMLElement>,
    VariantProps<typeof kbdVariants> {}

const Kbd = React.forwardRef<HTMLElement, KbdProps>(
  ({ className, variant, ...props }, ref) => (
    <kbd
      ref={ref}
      data-slot="kbd"
      className={cn(kbdVariants({ variant }), className)}
      {...props}
    />
  )
);
Kbd.displayName = 'Kbd';

export { Kbd, kbdVariants };
