import * as React from 'react';
import { cn } from '@/lib/utils';

type BadgeTone =
  | 'violet'
  | 'sky'
  | 'mint'
  | 'sunshine'
  | 'coral'
  | 'slate';

const TONE_CLASSES: Record<BadgeTone, string> = {
  violet: 'bg-[#6D28D9]/12 text-[#6D28D9] border-[#6D28D9]/20',
  sky: 'bg-[#38BDF8]/20 text-[#172033] border-[#38BDF8]/35',
  mint: 'bg-[#34D399]/20 text-[#172033] border-[#34D399]/35',
  sunshine: 'bg-[#FBBF24]/25 text-[#172033] border-[#FBBF24]/45',
  coral: 'bg-[#F472B6]/20 text-[#172033] border-[#F472B6]/35',
  slate: 'bg-slate-100 text-[#64748B] border-slate-200',
};

export function Badge({
  tone = 'slate',
  className,
  children,
}: {
  tone?: BadgeTone;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium',
        TONE_CLASSES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
