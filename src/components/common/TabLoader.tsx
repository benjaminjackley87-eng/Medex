import React from 'react';
import { Loader2 } from 'lucide-react';

/** Loading fallback used inside each tab or for lazy-loaded modules */
export const TabLoader = () => (
  <div className="flex items-center justify-center py-24 h-full">
    <div className="flex flex-col items-center gap-3">
      <Loader2 className="w-8 h-8 text-cyan-500 animate-spin" />
      <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">
        Loading Module...
      </span>
    </div>
  </div>
);

export default TabLoader;
