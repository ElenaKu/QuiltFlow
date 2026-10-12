import React, { useState, useMemo } from 'react';
import { 
  Copy, 
  Check, 
  Sparkles, 
  Download, 
  ArrowLeft, 
  Sliders, 
  Code, 
  Layers, 
  Eye, 
  Wand2, 
  RotateCcw,
  CheckCircle2,
  FileJson,
  FileText,
  ChevronDown
} from 'lucide-react';
import { FabricPattern, PatternPlan, CollectionConfig, CollectionContext, FabricCategory } from '../types';
import { buildPromptsExportData } from '../services/promptExportService';

export interface PromptStudioWorkspaceProps {
  patterns: FabricPattern[];
  plannedPlans: PatternPlan[];
  selectedPattern: FabricPattern | null;
  context: CollectionContext | null;
  config: CollectionConfig;
  onSelectPattern: (pattern: FabricPattern) => void;
  onUpdatePlan: (plan: PatternPlan) => void;
  onUpdatePattern: (pattern: FabricPattern) => void;
  onGenerateSingle: (id: string, customInstruction?: string) => void;
  onBackToStudio: () => void;
}

export const PromptStudioWorkspace: React.FC<PromptStudioWorkspaceProps> = ({
  patterns,
  plannedPlans,
  selectedPattern,
  context,
  config,
  onSelectPattern,
  onUpdatePlan,
  onUpdatePattern,
  onGenerateSingle,
  onBackToStudio
}) => {
  const currentPattern = selectedPattern || patterns[0] || null;
  const [selectedPlanId, setSelectedPlanId] = useState<string>(
    currentPattern ? currentPattern.id : (plannedPlans[0]?.id || '')
  );
  const [activeTab, setActiveTab] = useState<'prompt' | 'json' | 'export'>('prompt');
  const [editedPrompt, setEditedPrompt] = useState<string>('');
  const [isCopied, setIsCopied] = useState<boolean>(false);
  const [exportFormat, setExportFormat] = useState<'json' | 'txt' | 'midjourney'>('json');

  // Find active item (either from patterns or plans)
  const activePlan = plannedPlans.find(p => p.id === selectedPlanId) || plannedPlans[0];
  const activePattern = patterns.find(p => p.id === selectedPlanId) || currentPattern;

  const currentDisplayPrompt = activePattern?.customCompiledPrompt || activePattern?.prompt || activePlan?.suggestedMotif || '';

  const handleCopyPrompt = () => {
    navigator.clipboard.writeText(editedPrompt || currentDisplayPrompt);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  const handleSavePrompt = () => {
    if (activePattern) {
      onUpdatePattern({
        ...activePattern,
        customCompiledPrompt: editedPrompt || currentDisplayPrompt
      });
    } else if (activePlan) {
      onUpdatePlan({
        ...activePlan,
        suggestedMotif: editedPrompt || activePlan.suggestedMotif
      });
    }
  };

  const exportData = useMemo(() => {
    if (!context) return null;
    return buildPromptsExportData(context, plannedPlans, patterns, config, false);
  }, [context, plannedPlans, patterns, config]);

  const handleDownloadExport = () => {
    if (!exportData) return;
    let content = '';
    let filename = 'quiltflow-prompts.json';
    let mimeType = 'application/json';

    if (exportFormat === 'json') {
      content = JSON.stringify(exportData, null, 2);
    } else {
      filename = 'quiltflow-prompts.txt';
      mimeType = 'text/plain';
      content = exportData.items.map((item, idx) => 
        `[${idx + 1}] ${item.title.toUpperCase()} (${item.category})\nPrompt: ${item.prompt}\n`
      ).join('\n---\n\n');
    }

    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex-1 flex flex-col h-full bg-[#121316] text-stone-200 overflow-hidden select-none">
      
      {/* 1. COMPACT TOP TOOLBAR */}
      <header className="h-13 bg-stone-900/95 border-b border-stone-800 px-4 flex items-center justify-between gap-3 flex-shrink-0 z-30">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onBackToStudio}
            className="p-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 hover:text-white transition-colors cursor-pointer flex items-center gap-1 text-[11px] font-bold"
          >
            <ArrowLeft size={14} />
            <span>Studio</span>
          </button>

          <div className="h-4 w-[1px] bg-stone-700" />

          {/* Mode Selector */}
          <div className="flex items-center bg-stone-950 p-0.5 rounded-lg border border-stone-800 text-[11px] font-bold">
            <button
              type="button"
              onClick={() => setActiveTab('prompt')}
              className={`px-2.5 py-1 rounded-md transition-all cursor-pointer ${
                activeTab === 'prompt' ? 'bg-amber-600 text-white shadow-2xs' : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              Prompt Editor
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('export')}
              className={`px-2.5 py-1 rounded-md transition-all cursor-pointer ${
                activeTab === 'export' ? 'bg-amber-600 text-white shadow-2xs' : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              Batch Export
            </button>
          </div>
        </div>

        {/* Right side actions */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopyPrompt}
            className="px-3 py-1.5 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5"
          >
            {isCopied ? <Check size={13} className="text-emerald-400" /> : <Copy size={13} />}
            <span>{isCopied ? 'Copied!' : 'Copy Prompt'}</span>
          </button>

          {activePattern && (
            <button
              type="button"
              onClick={() => onGenerateSingle(activePattern.id, editedPrompt)}
              className="bg-amber-600 hover:bg-amber-500 text-white px-3.5 py-1.5 rounded-xl font-bold text-xs shadow-md transition-all cursor-pointer flex items-center gap-1.5"
            >
              <Sparkles size={13} />
              <span>Regenerate Tile</span>
            </button>
          )}
        </div>
      </header>

      {/* 2. MAIN WORKSPACE: PATTERN VISUAL + PROMPT STUDIO */}
      <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
        
        {/* Left Filmstrip / Selector (Compact) */}
        <div className="w-full md:w-64 border-r border-stone-800 bg-stone-900/50 p-3 overflow-y-auto flex-shrink-0">
          <p className="text-[10px] font-bold uppercase tracking-wider text-stone-400 mb-2 font-mono">
            Collection Items ({patterns.length || plannedPlans.length})
          </p>

          <div className="space-y-1.5">
            {patterns.map((pat, idx) => (
              <button
                key={pat.id}
                type="button"
                onClick={() => {
                  setSelectedPlanId(pat.id);
                  onSelectPattern(pat);
                  setEditedPrompt(pat.customCompiledPrompt || pat.prompt || '');
                }}
                className={`w-full flex items-center gap-2.5 p-2 rounded-xl text-left transition-all cursor-pointer border ${
                  pat.id === (activePattern?.id || selectedPlanId)
                    ? 'bg-amber-600/20 border-amber-500/50 text-white'
                    : 'bg-stone-850/60 border-stone-800 text-stone-400 hover:bg-stone-800'
                }`}
              >
                <img src={pat.url} alt={pat.name} className="w-9 h-9 rounded-lg object-cover border border-stone-700" />
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold truncate">{pat.name}</p>
                  <span className="text-[9px] uppercase font-mono px-1 bg-stone-800 text-stone-400 rounded">
                    {pat.category}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Center: Main Work Area */}
        <div className="flex-1 flex flex-col md:flex-row overflow-hidden bg-[#0e0f11]">
          
          {/* Main Visual Display (Large Pattern Focus) */}
          <div className="flex-1 p-6 flex flex-col items-center justify-center relative overflow-auto border-r border-stone-800">
            {activePattern ? (
              <div className="w-full max-w-[500px] aspect-square rounded-2xl overflow-hidden border-2 border-stone-700 shadow-2xl bg-black">
                <img 
                  src={activePattern.url} 
                  alt={activePattern.name} 
                  className="w-full h-full object-cover"
                />
              </div>
            ) : (
              <div className="text-center text-stone-500 text-xs">
                Select a pattern to inspect its prompt blueprint
              </div>
            )}
            
            {activePattern && (
              <div className="mt-3 text-center">
                <h4 className="text-xs font-bold text-stone-300">{activePattern.name}</h4>
                <p className="text-[10px] text-stone-500 font-mono">Format: Seamless Tile • Resolution: {activePattern.resolution || '1024x1024'}</p>
              </div>
            )}
          </div>

          {/* Right Editor Panel */}
          <div className="w-full md:w-[460px] p-4 flex flex-col justify-between overflow-y-auto bg-stone-900/30">
            {activeTab === 'prompt' ? (
              <div className="space-y-4">
                <div>
                  <label className="text-[11px] font-bold text-stone-300 block mb-1">
                    AI Generation Prompt:
                  </label>
                  <textarea
                    rows={8}
                    value={editedPrompt || currentDisplayPrompt}
                    onChange={(e) => setEditedPrompt(e.target.value)}
                    className="w-full bg-stone-950 border border-stone-700 rounded-xl p-3 text-xs text-stone-200 font-mono leading-relaxed focus:outline-none focus:border-amber-500 resize-none shadow-inner"
                    placeholder="Describe seamless repeat motif..."
                  />
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-stone-500 font-mono">
                    Characters: {(editedPrompt || currentDisplayPrompt).length}
                  </span>
                  <button
                    type="button"
                    onClick={handleSavePrompt}
                    className="px-3 py-1.5 bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-bold rounded-lg transition-colors cursor-pointer"
                  >
                    Save Custom Prompt
                  </button>
                </div>

                {context && (
                  <div className="p-3 bg-stone-950 rounded-xl border border-stone-800 space-y-2 text-xs">
                    <p className="font-bold text-stone-400 text-[10px] uppercase font-mono">Collection Style & Harmony</p>
                    <p className="text-stone-300 font-serif"><strong>Style:</strong> {context.style}</p>
                    <p className="text-stone-400 text-[11px]">{context.harmonyExplanation}</p>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setExportFormat('json')}
                    className={`px-2.5 py-1 text-xs font-bold rounded-lg border ${
                      exportFormat === 'json' ? 'bg-amber-600 border-amber-600 text-white' : 'bg-stone-800 border-stone-700 text-stone-400'
                    }`}
                  >
                    JSON
                  </button>
                  <button
                    type="button"
                    onClick={() => setExportFormat('txt')}
                    className={`px-2.5 py-1 text-xs font-bold rounded-lg border ${
                      exportFormat === 'txt' ? 'bg-amber-600 border-amber-600 text-white' : 'bg-stone-800 border-stone-700 text-stone-400'
                    }`}
                  >
                    Plain Text
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleDownloadExport}
                  className="w-full bg-amber-600 hover:bg-amber-500 text-white py-2.5 rounded-xl font-bold text-xs shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Download size={14} />
                  <span>Download Collection Prompts</span>
                </button>
              </div>
            )}
          </div>

        </div>

      </div>

    </div>
  );
};
export default PromptStudioWorkspace;
