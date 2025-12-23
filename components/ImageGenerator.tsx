
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/

import React, { useState } from 'react';
import { Wand2, X } from 'lucide-react';

interface Props {
  onGenerate: (prompt: string, aspectRatio: string, imageSize: string) => void;
  onClose: () => void;
}

const ASPECT_RATIOS = ["1:1", "16:9", "9:16", "4:3", "3:4"];
const SIZES = ["1K", "2K", "4K"];

const ImageGenerator: React.FC<Props> = ({ onGenerate, onClose }) => {
  const [prompt, setPrompt] = useState('');
  const [aspectRatio, setAspectRatio] = useState('1:1');
  const [imageSize, setImageSize] = useState('1K');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (prompt.trim()) {
      onGenerate(prompt, aspectRatio, imageSize);
    }
  };

  return (
    <div className="absolute inset-0 bg-black/30 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in">
      <div className="bg-white rounded-[2rem] shadow-2xl p-8 max-w-lg w-full relative">
        <button onClick={onClose} className="absolute top-4 right-4 text-stone-400 hover:text-stone-700">
          <X size={24} />
        </button>
        <h3 className="font-serif text-2xl mb-6">Generate an Image</h3>
        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label htmlFor="prompt" className="text-sm font-medium text-stone-500 uppercase tracking-wider">Prompt</label>
            <textarea
              id="prompt"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="e.g., A futuristic city skyline at sunset, cinematic..."
              className="w-full h-24 mt-2 bg-stone-50 border-2 border-stone-100 rounded-xl p-3 resize-none outline-none focus:border-accent focus:bg-white transition-all"
            />
          </div>
          <div className="grid grid-cols-2 gap-6">
            <div>
              <label htmlFor="aspectRatio" className="text-sm font-medium text-stone-500 uppercase tracking-wider">Aspect Ratio</label>
              <select
                id="aspectRatio"
                value={aspectRatio}
                onChange={(e) => setAspectRatio(e.target.value)}
                className="w-full mt-2 bg-stone-50 border-2 border-stone-100 rounded-xl p-3 outline-none focus:border-accent focus:bg-white transition-all appearance-none"
              >
                {ASPECT_RATIOS.map(ar => <option key={ar} value={ar}>{ar}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="imageSize" className="text-sm font-medium text-stone-500 uppercase tracking-wider">Size</label>
              <select
                id="imageSize"
                value={imageSize}
                onChange={(e) => setImageSize(e.target.value)}
                className="w-full mt-2 bg-stone-50 border-2 border-stone-100 rounded-xl p-3 outline-none focus:border-accent focus:bg-white transition-all appearance-none"
              >
                {SIZES.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
          </div>
          <button
            type="submit"
            disabled={!prompt.trim()}
            className="w-full bg-accent text-white py-3 rounded-full font-bold text-base hover:opacity-90 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            <Wand2 size={18} />
            Generate
          </button>
        </form>
      </div>
    </div>
  );
};

export default ImageGenerator;
