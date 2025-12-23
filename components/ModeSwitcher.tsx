
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/

import React from 'react';
import { Compass, MessageSquare } from 'lucide-react';

interface Props {
  mode: 'journey' | 'explore';
  onModeChange: (mode: 'journey' | 'explore') => void;
}

const ModeSwitcher: React.FC<Props> = ({ mode, onModeChange }) => {
  return (
    <div className="max-w-xs mx-auto mb-8">
      <div className="flex gap-2 bg-stone-100/50 p-1.5 rounded-full border border-stone-100">
        <button
          onClick={() => onModeChange('journey')}
          className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg font-medium text-sm transition-all ${
            mode === 'journey' 
                ? 'bg-white text-editorial-900 shadow-md' 
                : 'text-stone-500 hover:bg-stone-200/50 hover:text-stone-700'
          }`}
        >
          <Compass size={18} />
          <span>Journey</span>
        </button>
        <button
          onClick={() => onModeChange('explore')}
          className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg font-medium text-sm transition-all ${
            mode === 'explore' 
                ? 'bg-white text-editorial-900 shadow-md' 
                : 'text-stone-500 hover:bg-stone-200/50 hover:text-stone-700'
          }`}
        >
          <MessageSquare size={18} />
          <span>Explore</span>
        </button>
      </div>
    </div>
  );
};

export default ModeSwitcher;
