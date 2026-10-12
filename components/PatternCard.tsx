
import React, { useState } from 'react';
import { FabricPattern } from '../types';
import { Maximize2, Lock, Unlock, CheckCircle2, Download, RotateCcw, Copy, Check, Sparkles, Terminal } from 'lucide-react';

interface PatternCardProps {
  pattern: FabricPattern;
  onRegenerate: (id: string) => void;
  onToggleLock: (id: string) => void;
  onSelect: (pattern: FabricPattern) => void;
  onDownload: (pattern: FabricPattern) => void;
  onCopyPrompt?: (prompt: string) => void;
  onAnalyzeSeamless?: (pattern: FabricPattern) => void;
  onOpenDevPrompt?: (pattern: FabricPattern) => void;
}

const PatternCard: React.FC<PatternCardProps> = ({ 
  pattern, 
  onRegenerate, 
  onToggleLock, 
  onSelect, 
  onDownload, 
  onCopyPrompt,
  onAnalyzeSeamless,
  onOpenDevPrompt
}) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onCopyPrompt) {
      onCopyPrompt(pattern.prompt);
    } else {
      navigator.clipboard.writeText(pattern.prompt);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div 
      className="group relative bg-white border border-stone-200 rounded-lg overflow-hidden transition-all hover:shadow-lg cursor-pointer"
      onClick={() => onSelect(pattern)}
    >
      <div className="aspect-square relative overflow-hidden bg-stone-100">
        <img 
          src={pattern.url} 
          alt={pattern.prompt} 
          className="w-full h-full object-cover"
          referrerPolicy="no-referrer"
        />

        {/* Overlay Controls */}
        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col justify-between p-2">
          <div className="flex justify-between items-start">
            <div className="p-1 bg-white/20 backdrop-blur-sm rounded text-[8px] font-bold text-white uppercase tracking-tighter">
              {pattern.category}
            </div>
            <button 
              onClick={(e) => { e.stopPropagation(); onToggleLock(pattern.id); }}
              className="p-1.5 bg-white/20 hover:bg-white/40 rounded-full text-white backdrop-blur-sm transition-colors"
            >
              {pattern.locked ? <Lock size={14} /> : <Unlock size={14} />}
            </button>
          </div>
          
          <div className="flex justify-between items-end">
            <div className="flex gap-1.5">
              <button 
                onClick={handleCopy}
                className={`p-1.5 rounded-full transition-colors shadow-sm ${
                  copied 
                    ? 'bg-emerald-600 text-white' 
                    : 'bg-white/90 hover:bg-white text-stone-800'
                }`}
                title={copied ? "Copied Prompt!" : "Copy Prompt"}
              >
                {copied ? <Check size={14} /> : <Copy size={14} />}
              </button>
              <button 
                onClick={(e) => { e.stopPropagation(); onRegenerate(pattern.id); }}
                className="p-1.5 bg-white/90 hover:bg-white rounded-full text-stone-800 transition-colors shadow-sm"
                disabled={pattern.locked}
                title="Regenerate"
              >
                <RotateCcw size={14} />
              </button>
              <button 
                onClick={(e) => { e.stopPropagation(); onDownload(pattern); }}
                className="p-1.5 bg-white/90 hover:bg-white rounded-full text-stone-800 transition-colors shadow-sm"
                title={pattern.patternFormat === 'sheet' ? "Download Repeated Pattern Sheet" : "Download Tile"}
              >
                <Download size={14} />
              </button>
              {onAnalyzeSeamless && (
                <button 
                  onClick={(e) => { e.stopPropagation(); onAnalyzeSeamless(pattern); }}
                  className="p-1.5 bg-amber-500 hover:bg-amber-600 text-white rounded-full transition-colors shadow-sm"
                  title="Analyze Seamless Quality (2D-FFT)"
                >
                  <Sparkles size={14} />
                </button>
              )}
              {onOpenDevPrompt && (
                <button 
                  onClick={(e) => { e.stopPropagation(); onOpenDevPrompt(pattern); }}
                  className="p-1.5 bg-amber-600/90 hover:bg-amber-500 text-white rounded-full transition-colors shadow-sm"
                  title="Tune AI Prompt (Dev Mode)"
                >
                  <Terminal size={14} />
                </button>
              )}
              <button 
                onClick={(e) => { e.stopPropagation(); onSelect(pattern); }}
                className="p-1.5 bg-white/90 hover:bg-white rounded-full text-stone-800 transition-colors shadow-sm"
                title="View Full Scale & Edit Prompt"
              >
                <Maximize2 size={14} />
              </button>
            </div>
            {pattern.locked && (
              <div className="p-1 bg-green-500 rounded-full text-white shadow-sm">
                <CheckCircle2 size={10} />
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="p-2 bg-white flex items-center justify-between gap-1 border-t border-stone-100">
        <span className="text-[9px] font-bold uppercase tracking-wider text-stone-500 truncate">
          {pattern.category}
        </span>
        <div className="flex items-center gap-1">
          {pattern.seamlessResult && (
            <span 
              className={`text-[8px] font-bold px-1.5 py-0.5 rounded leading-none ${
                pattern.seamlessResult.seamless_flag === 'PASS' 
                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-300' 
                  : pattern.seamlessResult.seamless_flag === 'REVIEW'
                  ? 'bg-amber-100 text-amber-800 border border-amber-300'
                  : 'bg-rose-100 text-rose-800 border border-rose-300'
              }`}
              title={`Seamless Quality Score: ${pattern.seamlessResult.seamless_percent.toFixed(1)}%`}
            >
              {pattern.seamlessResult.seamless_percent.toFixed(0)}%
            </span>
          )}
          {pattern.outputType === 'illustration' ? (
            <span className="text-[8px] font-semibold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200/60 leading-none">
              Art
            </span>
          ) : pattern.patternFormat === 'sheet' ? (
            <span className="text-[8px] font-semibold text-amber-800 bg-amber-100/90 px-1.5 py-0.5 rounded border border-amber-300 leading-none" title="Sheet with repeated pattern">
              Sheet
            </span>
          ) : (
            <span className="text-[8px] font-medium text-stone-500 bg-stone-100 px-1.5 py-0.5 rounded border border-stone-200 leading-none" title="Seamless single tile">
              Tile
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

export default PatternCard;
