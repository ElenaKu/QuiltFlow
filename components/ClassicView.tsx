import React, { useRef, useEffect, useState } from 'react';
import { ImagePlus, Download, Trash2, Scissors, Info, Sparkles, Loader2, Ruler, Droplets, RotateCcw, Lock, Unlock, AlertCircle, Maximize, MessageSquare, Wand2, Box, Save, Check, Move, Crosshair, Grid, Eraser, Copy, Edit3, FileEdit, CheckCheck, FileJson, Square, LayoutGrid, Layers, Terminal, X } from 'lucide-react';
import { FabricPattern, FabricCategory, CollectionConfig, CollectionContext, PatternPlan, OutputResolution, SeamlessAnalysisResult } from '../types';
import PatternCard from './PatternCard';

export interface ClassicViewProps {
  referenceImage: string | null;
  context: CollectionContext | null;
  patterns: FabricPattern[];
  isAnalyzing: boolean;
  analysisError: string | null;
  isGenerating: boolean;
  isExporting: boolean;
  genProgress: number;
  selectedPattern: FabricPattern | null;
  plannedPlans: PatternPlan[];
  activePaletteView: 'standard' | 'soft' | 'bold';
  previewScale: number;
  regenComment: string;
  isExtracting: boolean;
  activeAnalysisTab: 'harmony' | 'research';
  trendResearch: any;
  isResearching: boolean;
  activePreviewType: 'color' | 'lineArt';
  isGeneratingLineArt: boolean;
  isOffsetMode: boolean;
  offsetColorUrl: string | null;
  offsetLineArtUrl: string | null;
  showSeamGuides: boolean;
  isPromptCopied: boolean;
  copiedPlanId: string | null;
  copiedPlanJsonId: string | null;
  isAllPromptsCopied: boolean;
  isCopiedPatternJson: boolean;
  config: CollectionConfig;
  setConfig: React.Dispatch<React.SetStateAction<CollectionConfig>>;
  setActivePaletteView: (view: 'standard' | 'soft' | 'bold') => void;
  setActiveAnalysisTab: (tab: 'harmony' | 'research') => void;
  setPreviewScale: (scale: number) => void;
  setRegenComment: (comment: string) => void;
  setActivePreviewType: (type: 'color' | 'lineArt') => void;
  setIsOffsetMode: React.Dispatch<React.SetStateAction<boolean>>;
  setShowSeamGuides: React.Dispatch<React.SetStateAction<boolean>>;
  onFileUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onStartFromText: () => void;
  onClearReference: () => void;
  onSelectPattern: (pattern: FabricPattern | null) => void;
  onClosePatternModal: () => void;
  onRegenerateSingle: (pattern: FabricPattern, customPrompt?: string) => void;
  onToggleLock: (id: string) => void;
  onDownloadPattern: (pattern: FabricPattern, isLineArt?: boolean) => void;
  onDownloadOffsetPattern: (pattern: FabricPattern, isLineArt?: boolean) => void;
  onDownloadTiledPreview: (pattern: FabricPattern, scale: number, isLineArt?: boolean, isOffset?: boolean) => void;
  onGenerateFullCollection: () => void;
  onGenerateLineArt: (pattern: FabricPattern) => void;
  onExtractElements: (pattern: FabricPattern) => void;
  onCopyPrompt: (text: string) => void;
  onCopyPatternJson: (pattern: FabricPattern) => void;
  onCopyBlueprintPrompt: (plan: PatternPlan) => void;
  onCopyBlueprintPromptJson: (plan: PatternPlan, index: number) => void;
  onCopyAllBlueprintPrompts: () => void;
  onUpdatePlanCategory: (planId: string, category: FabricCategory) => void;
  onUpdatePatternCategory: (patternId: string, category: FabricCategory) => void;
  onOpenPromptExport: () => void;
  onOpenSeamlessModal: (pattern?: FabricPattern) => void;
  onOpenSeamRepair: () => void;
  onOpenMotifPromptModal?: (planId?: string) => void;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
}

export const ClassicView: React.FC<ClassicViewProps> = ({
  referenceImage,
  context,
  patterns,
  isAnalyzing,
  analysisError,
  isGenerating,
  genProgress,
  selectedPattern,
  plannedPlans,
  activePaletteView,
  previewScale,
  regenComment,
  isExtracting,
  activeAnalysisTab,
  trendResearch,
  isResearching,
  activePreviewType,
  isGeneratingLineArt,
  isOffsetMode,
  offsetColorUrl,
  offsetLineArtUrl,
  showSeamGuides,
  isPromptCopied,
  copiedPlanId,
  copiedPlanJsonId,
  isAllPromptsCopied,
  isCopiedPatternJson,
  config,
  setConfig,
  setActivePaletteView,
  setActiveAnalysisTab,
  setPreviewScale,
  setRegenComment,
  setActivePreviewType,
  setIsOffsetMode,
  setShowSeamGuides,
  onFileUpload,
  onStartFromText,
  onClearReference,
  onSelectPattern,
  onClosePatternModal,
  onRegenerateSingle,
  onToggleLock,
  onDownloadPattern,
  onDownloadOffsetPattern,
  onDownloadTiledPreview,
  onGenerateFullCollection,
  onGenerateLineArt,
  onExtractElements,
  onCopyPrompt,
  onCopyPatternJson,
  onCopyBlueprintPrompt,
  onCopyBlueprintPromptJson,
  onCopyAllBlueprintPrompts,
  onUpdatePlanCategory,
  onUpdatePatternCategory,
  onOpenPromptExport,
  onOpenSeamlessModal,
  onOpenSeamRepair,
  onOpenMotifPromptModal,
  fileInputRef,
}) => {
  const renderColorInfo = (c: any) => (
    <div key={c.hex} className="flex items-center gap-3 p-2 bg-stone-50 rounded-lg">
      <div className="w-8 h-8 rounded-md shadow-xs border border-stone-200" style={{ backgroundColor: c.hex }} />
      <div className="flex-1 min-w-0">
        <p className="text-xs font-bold text-stone-800 truncate">{c.name}</p>
        <p className="text-[10px] text-stone-400 font-mono">{c.hex}</p>
      </div>
      <span className="text-[10px] text-stone-500 italic max-w-[120px] truncate">{c.role}</span>
    </div>
  );

  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);

  const handleOpenPattern = (p: FabricPattern) => {
    onSelectPattern(p);
    setIsModalOpen(true);
  };

  const handleClose = () => {
    setIsModalOpen(false);
    onClosePatternModal();
  };

  // Keyboard listener for Escape key to close modal
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isModalOpen) {
        handleClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isModalOpen]);

  return (
    <div className="flex-1 overflow-y-auto p-8 bg-[#fdfdfc]">
      {!referenceImage && !context ? (
        <div className="max-w-3xl mx-auto mt-12 space-y-8">
          <div 
            className="border-2 border-dashed border-stone-200 rounded-3xl p-12 text-center bg-white shadow-sm hover:border-amber-300 cursor-pointer transition-colors" 
            onClick={() => fileInputRef.current?.click()}
          >
            <div className="w-20 h-20 bg-amber-50 text-amber-600 rounded-full flex items-center justify-center mx-auto mb-6">
              <ImagePlus size={32} />
            </div>
            <h2 className="text-2xl font-serif font-bold text-stone-800 mb-2">Upload Sample</h2>
            <p className="text-stone-500 mb-8">Mood board, swatch, or reference print to extract colors and style.</p>
            <button className="bg-amber-600 text-white px-8 py-3 rounded-xl font-bold shadow-md hover:bg-amber-700 transition-colors">
              Choose Image
            </button>
          </div>
          
          <div className="flex items-center gap-4">
            <div className="h-px bg-stone-200 flex-1" />
            <span className="text-stone-400 font-serif italic">or skip the image</span>
            <div className="h-px bg-stone-200 flex-1" />
          </div>

          <div className="bg-white border border-stone-200 rounded-3xl p-10 text-center shadow-sm">
            <div className="w-16 h-16 bg-stone-50 text-stone-400 rounded-full flex items-center justify-center mx-auto mb-6">
              <Wand2 size={28} />
            </div>
            <h2 className="text-xl font-serif font-bold text-stone-800 mb-2">Start with Trends & AI</h2>
            <p className="text-stone-500 mb-8 text-sm">
              Let AI design your palette and style based purely on your configuration settings and current textile trends.
            </p>
            <button 
              onClick={onStartFromText}
              className="bg-stone-800 text-white px-8 py-3 rounded-xl font-bold shadow-md hover:bg-stone-900 transition-colors"
            >
              Generate from Text & Settings
            </button>
          </div>
        </div>
      ) : (
        <div className="max-w-7xl mx-auto space-y-8">
          {analysisError && (
            <div className={`border p-4 rounded-xl flex items-center gap-3 transition-colors ${analysisError.includes('exhausted') ? 'bg-amber-50 border-amber-200 text-amber-800' : 'bg-red-50 border-red-100 text-red-700'}`}>
              <AlertCircle size={20} />
              <p className="text-sm font-medium">{analysisError}</p>
              <button onClick={() => fileInputRef.current?.click()} className="ml-auto text-xs font-bold underline">Try Again</button>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-1 bg-white border border-stone-200 rounded-2xl p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-stone-400">Reference Source</span>
                {referenceImage && (
                  <button onClick={onClearReference} className="text-xs text-red-600 hover:underline flex items-center gap-1">
                    <Trash2 size={12} /> Clear
                  </button>
                )}
              </div>
              
              <div className="aspect-square bg-stone-100 rounded-xl overflow-hidden relative group border border-stone-200">
                {referenceImage ? (
                  <img src={referenceImage} alt="Reference" className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center text-stone-400 p-4 text-center">
                    <Wand2 size={32} className="mb-2 opacity-50" />
                    <p className="text-xs">Synthetic Reference</p>
                    <p className="text-[10px] text-stone-400">Generated purely from current design settings</p>
                  </div>
                )}
                {isAnalyzing && (
                  <div className="absolute inset-0 bg-white/80 backdrop-blur-xs flex flex-col items-center justify-center space-y-2">
                    <Loader2 className="animate-spin text-amber-600" size={24} />
                    <span className="text-xs font-medium text-stone-600">Extracting Harmony...</span>
                  </div>
                )}
              </div>
            </div>

            <div className="lg:col-span-2 bg-white border border-stone-200 rounded-2xl p-6 shadow-sm flex flex-col justify-between">
              {context ? (
                <>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between border-b border-stone-100 pb-4">
                      <div>
                        <h3 className="font-serif font-bold text-lg text-stone-800">{context.theme}</h3>
                        <p className="text-xs text-stone-500">{context.style} • Quilt Top Collection</p>
                      </div>
                      <div className="flex gap-1 bg-stone-100 p-1 rounded-lg">
                        {(['standard', 'soft', 'bold'] as const).map(v => (
                          <button
                            key={v}
                            onClick={() => setActivePaletteView(v)}
                            className={`px-3 py-1 rounded-md text-xs font-semibold capitalize transition-all ${activePaletteView === v ? 'bg-white shadow-xs text-stone-800' : 'text-stone-500 hover:text-stone-700'}`}
                          >
                            {v}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-2">
                      {activePaletteView === 'standard' ? (
                        <>
                          {context.palette.mainColors.map(renderColorInfo)}
                          {context.palette.supportingColors.map(renderColorInfo)}
                          {context.palette.accentColor && renderColorInfo(context.palette.accentColor)}
                        </>
                      ) : (
                        <div className="flex flex-wrap gap-3">
                          {(activePaletteView === 'soft' ? context.palette.softVersion : context.palette.boldVersion).map(hex => (
                            <div key={hex} className="flex flex-col items-center gap-2">
                              <div className="w-12 h-12 rounded-lg shadow-sm border border-stone-100" style={{ backgroundColor: hex }} />
                              <span className="text-[9px] font-mono text-stone-400">{hex}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-col justify-end">
                    <div className="p-4 border-l-4 border-amber-200 bg-amber-50/30 rounded-r-xl">
                      <p className="text-xs text-stone-600 leading-relaxed">
                        <span className="font-bold text-amber-700">Designer Tip:</span> Use the {context.palette.accentColor?.name || 'accent'} shade for small-scale novelty prints to create focal points.
                        <br/><br/>
                        <span className="text-[10px] font-bold uppercase text-amber-600">Current Scheme: {activePaletteView}</span>
                      </p>
                    </div>
                  </div>
                </>
              ) : !analysisError && (
                <div className="h-full flex items-center justify-center text-stone-300 min-h-[300px]">
                  <p className="font-serif italic text-lg">Upload an image or start from configuration to reveal its professional color story</p>
                </div>
              )}
            </div>
          </div>

          {context && plannedPlans.length > 0 && (
            <section className="bg-amber-50/20 border border-amber-100 rounded-2xl p-8 space-y-6">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h3 className="text-xl font-serif font-bold text-stone-800">
                    {config.outputType === 'illustration' ? 'Story Motif Blueprint' : 'Collection Blueprint'}
                  </h3>
                  <p className="text-sm text-stone-500">
                    {config.outputType === 'illustration'
                      ? `AI has planned these ${config.packSize} coordinated story motifs for your pattern design.`
                      : `AI has planned these ${config.packSize} coordinated prints for your pack.`}
                  </p>
                </div>
                <div className="flex items-center gap-2 flex-wrap flex-shrink-0">
                  <button
                    type="button"
                    onClick={onCopyAllBlueprintPrompts}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all border flex items-center gap-1.5 cursor-pointer shadow-xs ${
                      isAllPromptsCopied
                        ? 'bg-emerald-600 border-emerald-600 text-white'
                        : 'bg-white hover:bg-stone-50 border-stone-200 text-stone-700 hover:border-amber-300'
                    }`}
                    title="Copy all planned blueprint prompts to clipboard"
                  >
                    {isAllPromptsCopied ? (
                      <>
                        <CheckCheck size={14} />
                        <span>All Prompts Copied!</span>
                      </>
                    ) : (
                      <>
                        <Copy size={14} />
                        <span>Copy All Prompts</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={onOpenPromptExport}
                    className="px-3.5 py-2 rounded-xl text-xs font-bold transition-all border flex items-center gap-1.5 cursor-pointer shadow-xs bg-white hover:bg-stone-50 border-stone-200 text-stone-700 hover:border-amber-400 hover:text-amber-800"
                    title="Export all generated prompts in JSON format for use in other apps"
                  >
                    <FileJson size={14} className="text-amber-600" />
                    <span>Export Prompts (JSON)</span>
                  </button>

                  {config.outputType !== 'illustration' && (
                    <div className="flex items-center bg-stone-100 p-0.5 rounded-xl border border-stone-200/80 shadow-2xs">
                      <button
                        type="button"
                        onClick={() => setConfig(prev => ({ ...prev, patternFormat: 'tile' }))}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                          (config.patternFormat || 'tile') === 'tile'
                            ? 'bg-white text-stone-900 shadow-xs border border-stone-200'
                            : 'text-stone-500 hover:text-stone-800'
                        }`}
                      >
                        <Square size={13} className={(config.patternFormat || 'tile') === 'tile' ? 'text-amber-600' : 'text-stone-400'} />
                        <span>Tile (1:1)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfig(prev => ({ ...prev, patternFormat: 'sheet' }))}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                          config.patternFormat === 'sheet'
                            ? 'bg-white text-stone-900 shadow-xs border border-stone-200'
                            : 'text-stone-500 hover:text-stone-800'
                        }`}
                      >
                        <LayoutGrid size={13} className={config.patternFormat === 'sheet' ? 'text-amber-600' : 'text-stone-400'} />
                        <span>Sheet (Repeat)</span>
                      </button>
                    </div>
                  )}

                  {onOpenMotifPromptModal && (
                    <button
                      type="button"
                      onClick={() => onOpenMotifPromptModal()}
                      className="px-3.5 py-2.5 bg-stone-100 hover:bg-amber-50 text-stone-700 hover:text-amber-900 border border-stone-200 hover:border-amber-300 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-2xs flex-shrink-0"
                      title="Open and customize AI blueprint requests in Developer Mode"
                    >
                      <Terminal size={14} className="text-amber-600" />
                      <span>AI Prompts ({plannedPlans.length})</span>
                    </button>
                  )}

                  {patterns.length === 0 && (
                    <button 
                      onClick={onGenerateFullCollection}
                      disabled={isGenerating}
                      className="bg-amber-600 text-white px-6 py-2.5 rounded-xl font-bold hover:bg-amber-700 disabled:opacity-50 transition-all shadow-md flex items-center justify-center gap-2 flex-shrink-0"
                    >
                      {isGenerating ? <Loader2 size={18} className="animate-spin" /> : <Sparkles size={18} />}
                      {isGenerating 
                        ? (config.outputType === 'illustration' ? 'Illustrating Story Motifs...' : 'Warping Fabrics...') 
                        : (config.outputType === 'illustration' ? 'Generate All Story Motifs' : 'Generate All Patterns')}
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {plannedPlans.map((plan, idx) => (
                  <div 
                    key={`${plan.id}-${idx}`} 
                    className="bg-white p-4 rounded-xl border border-stone-200 shadow-sm flex flex-col justify-between hover:border-amber-300 hover:shadow-md transition-all group/plan"
                  >
                    <div className="flex items-start gap-3.5">
                      <div className="w-9 h-9 bg-amber-100 text-amber-800 rounded-lg flex items-center justify-center text-xs font-bold flex-shrink-0">
                        {idx + 1}
                      </div>
                      <div className="space-y-1.5 flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <select
                            value={plan.category}
                            onChange={(e) => onUpdatePlanCategory(plan.id, e.target.value as FabricCategory)}
                            className="text-[10px] font-bold text-amber-700 bg-amber-50 hover:bg-amber-100/90 border border-amber-200/80 rounded px-1.5 py-0.5 uppercase tracking-wider outline-none cursor-pointer transition-all max-w-[140px]"
                          >
                            <option value={FabricCategory.HERO}>Hero Print</option>
                            <option value={FabricCategory.SECONDARY}>Secondary Floral</option>
                            <option value={FabricCategory.GEOMETRIC}>Geometric</option>
                            <option value={FabricCategory.NOVELTY}>Novelty</option>
                            <option value={FabricCategory.ELEMENTS}>Isolated Elements</option>
                          </select>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onCopyBlueprintPrompt(plan)}
                              className={`flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold transition-all cursor-pointer border flex-shrink-0 ${
                                copiedPlanId === plan.id
                                  ? 'bg-emerald-600 border-emerald-600 text-white shadow-xs'
                                  : 'bg-stone-50 hover:bg-amber-50 text-stone-600 hover:text-amber-800 border-stone-200 hover:border-amber-300'
                              }`}
                            >
                              {copiedPlanId === plan.id ? (
                                <>
                                  <Check size={11} className="stroke-[2.5]" />
                                  <span>Copied!</span>
                                </>
                              ) : (
                                <>
                                  <Copy size={11} />
                                  <span>Copy</span>
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => onCopyBlueprintPromptJson(plan, idx)}
                              className={`flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold transition-all cursor-pointer border flex-shrink-0 ${
                                copiedPlanJsonId === plan.id
                                  ? 'bg-emerald-600 border-emerald-600 text-white shadow-xs'
                                  : 'bg-stone-50 hover:bg-stone-100 text-stone-500 hover:text-stone-900 border-stone-200 hover:border-stone-300'
                              }`}
                            >
                              {copiedPlanJsonId === plan.id ? (
                                <>
                                  <Check size={11} className="stroke-[2.5]" />
                                  <span>JSON!</span>
                                </>
                              ) : (
                                <>
                                  <FileJson size={11} className="text-amber-600" />
                                  <span>JSON</span>
                                </>
                              )}
                            </button>
                            {onOpenMotifPromptModal && (
                              <button
                                type="button"
                                onClick={() => onOpenMotifPromptModal(plan.id)}
                                className="flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold transition-all cursor-pointer border flex-shrink-0 bg-white hover:bg-amber-50 text-stone-600 hover:text-amber-800 border-stone-200 hover:border-amber-300 shadow-2xs"
                                title="Inspect and edit prompt in Prompt Studio"
                              >
                                <Terminal size={11} className="text-amber-600" />
                                <span>Dev</span>
                              </button>
                            )}
                          </div>
                        </div>
                        <p className="text-xs font-bold text-stone-800">{plan.suggestedMotif}</p>
                        <p className="text-[11px] text-stone-500 italic leading-relaxed">"{plan.description}"</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          <section>
            <div className="flex items-center justify-between mb-8">
              <div className="flex items-center gap-3">
                <h2 className="text-2xl font-serif font-bold text-stone-800 flex items-center gap-3">
                  {config.outputType === 'illustration' ? 'Story Motifs Series' : 'Collection Board'}
                  {patterns.length > 0 && (
                    <span className="text-xs font-sans font-semibold text-stone-400 bg-stone-100 px-2.5 py-1 rounded-full">
                      {patterns.length} {config.outputType === 'illustration' ? 'story motifs' : 'prints'}
                    </span>
                  )}
                </h2>
              </div>
              {(patterns.length > 0 || plannedPlans.length > 0) && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenSeamlessModal()}
                    className="px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all border flex items-center gap-1.5 cursor-pointer shadow-xs bg-amber-50 hover:bg-amber-100/80 border-amber-300 text-amber-900 hover:border-amber-400"
                  >
                    <Sparkles size={14} className="text-amber-600" />
                    <span>Seamless Detector</span>
                    {patterns.some(p => p.seamlessResult?.is_seamless || p.seamlessResult?.seamless_flag === 'PASS') && (
                      <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={onOpenPromptExport}
                    className="px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all border flex items-center gap-1.5 cursor-pointer shadow-xs bg-white hover:bg-stone-50 border-stone-200 text-stone-700 hover:border-amber-400 hover:text-amber-800"
                  >
                    <FileJson size={14} className="text-amber-600" />
                    <span>Export Prompts (JSON)</span>
                  </button>
                </div>
              )}
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8 gap-4">
              {patterns.map((p) => (
                <PatternCard 
                  key={p.id} 
                  pattern={p} 
                  onRegenerate={onRegenerateSingle} 
                  onToggleLock={onToggleLock} 
                  onSelect={handleOpenPattern} 
                  onDownload={onDownloadPattern}
                  onCopyPrompt={onCopyPrompt}
                  onAnalyzeSeamless={onOpenSeamlessModal}
                  onOpenDevPrompt={(pattern) => onOpenMotifPromptModal?.(pattern.id)}
                />
              ))}
              {isGenerating && (
                <div className="aspect-square bg-stone-50 border border-stone-200 rounded-lg flex flex-col items-center justify-center animate-pulse">
                  <Loader2 className="animate-spin text-amber-600 mb-2" size={24} />
                  <span className="text-[10px] text-stone-400 font-bold uppercase tracking-widest">Warping...</span>
                </div>
              )}
            </div>
          </section>
        </div>
      )}

      {isModalOpen && selectedPattern && (
        <div className="fixed inset-0 bg-stone-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-8" onClick={handleClose}>
          <div className="bg-white rounded-3xl overflow-hidden shadow-2xl max-w-6xl w-full flex flex-col md:flex-row h-full max-h-[850px] relative" onClick={e => e.stopPropagation()}>
            {/* Prominent Universal Close Button [X] in top-right corner of modal */}
            <button
              type="button"
              onClick={handleClose}
              className="absolute top-4 right-4 z-50 p-2.5 rounded-full bg-white/95 hover:bg-white text-stone-700 hover:text-stone-950 border border-stone-200/90 shadow-md transition-all cursor-pointer hover:scale-110 active:scale-95 flex items-center justify-center"
              title="Close window (Esc)"
              aria-label="Close window"
            >
              <X size={20} />
            </button>
            <div className="flex-1 bg-stone-100 relative overflow-hidden flex flex-col">
              <div className="h-2/3 w-full border-b border-stone-200 relative group flex items-center justify-center bg-stone-150">
                {(() => {
                  const isLineArtActive = activePreviewType === 'lineArt' && !!selectedPattern.lineArtUrl;
                  const activeRawUrl = isLineArtActive ? selectedPattern.lineArtUrl! : selectedPattern.url;
                  const activeOffsetUrl = isLineArtActive ? (offsetLineArtUrl || activeRawUrl) : (offsetColorUrl || activeRawUrl);
                  const currentDisplayUrl = isOffsetMode ? activeOffsetUrl : activeRawUrl;

                  return (
                    <>
                      <div 
                        className="w-full h-full" 
                        style={{ 
                          backgroundImage: `url(${currentDisplayUrl})`, 
                          backgroundSize: selectedPattern.outputType === 'illustration' ? (previewScale === 100 ? 'contain' : `${previewScale}%`) : `${previewScale}%`, 
                          backgroundPosition: 'center',
                          backgroundRepeat: selectedPattern.outputType === 'illustration' ? 'no-repeat' : 'repeat' 
                        }} 
                      />

                      {isOffsetMode && showSeamGuides && (
                        <div className="absolute inset-0 pointer-events-none z-10 flex items-center justify-center">
                          <div className="absolute top-0 bottom-0 left-1/2 w-[1px] -translate-x-1/2 border-r border-dashed border-amber-500/70" />
                          <div className="absolute left-0 right-0 top-1/2 h-[1px] -translate-y-1/2 border-b border-dashed border-amber-500/70" />
                          <div className="bg-amber-600/95 text-white text-[9px] font-bold px-2 py-0.5 rounded-full shadow-md pointer-events-none backdrop-blur-xs flex items-center gap-1 border border-white/30 z-20">
                            <Crosshair size={10} />
                            <span>Center Seam (Edges Shifted to Middle)</span>
                          </div>
                        </div>
                      )}
                    </>
                  );
                })()}
                
                <div className="absolute top-4 left-4 flex items-center gap-2 z-20">
                  <div className="bg-stone-900/80 backdrop-blur px-3 py-1 rounded-full text-[10px] font-bold text-white shadow-sm uppercase tracking-widest animate-fade-in flex items-center gap-1.5">
                    {isOffsetMode ? (
                      <>
                        <Move size={11} className="text-amber-400" />
                        <span>Offset Mode (50% X/Y Shift)</span>
                      </>
                    ) : selectedPattern.outputType === 'illustration' ? (
                      'Story Motif Focal Preview'
                    ) : (
                      'Seamless Repeat Preview'
                    )}
                  </div>
                  {isOffsetMode && (
                    <button
                      onClick={() => setShowSeamGuides(prev => !prev)}
                      className={`px-2.5 py-1 rounded-full text-[10px] font-bold transition-all backdrop-blur shadow-sm border flex items-center gap-1 cursor-pointer ${
                        showSeamGuides
                          ? 'bg-amber-600 text-white border-amber-500'
                          : 'bg-white/80 text-stone-700 border-stone-200 hover:bg-white'
                      }`}
                    >
                      <Crosshair size={10} />
                      <span>{showSeamGuides ? 'Guides: On' : 'Guides: Off'}</span>
                    </button>
                  )}
                </div>
                
                <div className="absolute top-4 right-4 flex bg-white/95 backdrop-blur p-1 rounded-xl shadow-md border border-stone-200 gap-1 z-20">
                  <button
                    onClick={() => setActivePreviewType('color')}
                    className={`px-3 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer ${
                      activePreviewType === 'color' && !isOffsetMode
                        ? 'bg-stone-850 text-white shadow-sm' 
                        : 'text-stone-500 hover:text-stone-800'
                    }`}
                  >
                    Full Color
                  </button>
                  <button
                    onClick={() => {
                      if (!selectedPattern.lineArtUrl) {
                        onGenerateLineArt(selectedPattern);
                      } else {
                        setActivePreviewType('lineArt');
                      }
                    }}
                    disabled={isGeneratingLineArt}
                    className={`px-3 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all flex items-center gap-1 cursor-pointer ${
                      activePreviewType === 'lineArt' && !isOffsetMode
                        ? 'bg-stone-850 text-white shadow-sm' 
                        : 'text-stone-500 hover:text-stone-800'
                    } disabled:opacity-55`}
                  >
                    Vector Line Art
                    {isGeneratingLineArt ? (
                      <Loader2 size={10} className="animate-spin text-amber-600" />
                    ) : !selectedPattern.lineArtUrl ? (
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                    ) : null}
                  </button>

                  <button
                    onClick={() => setIsOffsetMode(prev => !prev)}
                    className={`px-3 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all flex items-center gap-1.5 cursor-pointer ${
                      isOffsetMode
                        ? 'bg-amber-600 text-white shadow-sm ring-2 ring-amber-500/20'
                        : 'text-amber-700 bg-amber-50/80 hover:bg-amber-100/80 border border-amber-200/60'
                    }`}
                  >
                    <Move size={12} className={isOffsetMode ? 'text-white' : 'text-amber-600'} />
                    <span>Offset (50% Wrap)</span>
                  </button>

                  <button
                    onClick={onOpenSeamRepair}
                    className="px-3 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all flex items-center gap-1.5 cursor-pointer bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-700 hover:to-amber-800 text-white shadow-sm"
                  >
                    <Eraser size={12} />
                    <span>Seam Eraser</span>
                  </button>
                </div>

                {isGeneratingLineArt && (
                  <div className="absolute inset-0 bg-white/75 backdrop-blur-md flex flex-col items-center justify-center space-y-4 z-10 animate-fade-in">
                    <div className="p-4 bg-white rounded-2xl shadow-xl flex items-center justify-center">
                      <Loader2 className="animate-spin text-amber-600" size={32} />
                    </div>
                    <div className="text-center px-4">
                      <h4 className="font-serif font-bold text-stone-850 text-base">Illustrating Vector Line Art</h4>
                      <p className="text-xs text-stone-500 max-w-sm mt-1 mx-auto leading-relaxed">Drawing clean black outlines on a pure white background...</p>
                    </div>
                  </div>
                )}

                <div className="absolute bottom-4 left-4 right-4 bg-white/90 backdrop-blur p-4 rounded-xl shadow-lg border border-stone-100">
                   <div className="flex items-center justify-between mb-2">
                     <span className="text-[10px] font-bold text-stone-400 uppercase tracking-widest">Preview Scale</span>
                     <span className="text-xs font-bold text-amber-600">{previewScale}%</span>
                   </div>
                   <input 
                     type="range" 
                     min="5" 
                     max="100" 
                     value={previewScale} 
                     onChange={(e) => setPreviewScale(parseInt(e.target.value))}
                     className="w-full h-1.5 bg-stone-200 rounded-lg appearance-none cursor-pointer accent-amber-600"
                   />
                </div>
              </div>

              {/* Quilt Block Real-Time Simulator */}
              <div className="h-1/3 p-6 bg-white flex items-center justify-between gap-6 border-t border-stone-200">
                <div className="flex items-center gap-4">
                  <div className="w-24 h-24 border-2 border-stone-800 rounded-lg overflow-hidden shadow-inner grid grid-cols-2 grid-rows-2 flex-shrink-0">
                    <div className="w-full h-full" style={{ backgroundImage: `url(${selectedPattern.url})`, backgroundSize: 'cover' }} />
                    <div className="w-full h-full bg-stone-50 border-l border-b border-stone-200 flex items-center justify-center">
                      <span className="text-[8px] font-mono text-stone-400">SOLID</span>
                    </div>
                    <div className="w-full h-full bg-stone-200 border-r border-t border-stone-200 flex items-center justify-center">
                      <span className="text-[8px] font-mono text-stone-500">ACCENT</span>
                    </div>
                    <div className="w-full h-full" style={{ backgroundImage: `url(${selectedPattern.url})`, backgroundSize: 'cover' }} />
                  </div>
                  <div>
                    <h4 className="font-serif font-bold text-stone-800 text-sm">Four-Patch Block Mockup</h4>
                    <p className="text-xs text-stone-500 max-w-xs mt-0.5 leading-relaxed">
                      Testing scale compatibility with complementary solids and secondary collection blenders.
                    </p>
                  </div>
                </div>
                <button 
                  onClick={handleClose} 
                  className="px-6 py-2 bg-stone-100 hover:bg-stone-200 rounded-xl text-xs font-bold text-stone-600 transition-colors cursor-pointer"
                >
                  Close Viewer
                </button>
              </div>
            </div>

            {/* Right side properties panel */}
            <div className="w-full md:w-96 p-8 flex flex-col justify-between overflow-y-auto space-y-6">
              <div className="space-y-6">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <select
                        value={selectedPattern.category || FabricCategory.HERO}
                        onChange={(e) => onUpdatePatternCategory(selectedPattern.id, e.target.value as FabricCategory)}
                        className="text-xs font-bold text-amber-700 bg-amber-50 hover:bg-amber-100/80 border border-amber-200 rounded-lg px-2 py-1 uppercase tracking-wider outline-none cursor-pointer transition-all"
                      >
                        <option value={FabricCategory.HERO}>Hero Print</option>
                        <option value={FabricCategory.SECONDARY}>Secondary Floral</option>
                        <option value={FabricCategory.GEOMETRIC}>Geometric</option>
                        <option value={FabricCategory.NOVELTY}>Novelty</option>
                        <option value={FabricCategory.ELEMENTS}>Isolated Elements</option>
                      </select>
                      <span className="text-[10px] text-stone-400 font-mono">
                        {selectedPattern.patternFormat === 'sheet' ? 'REPEATED SHEET' : 'SEAMLESS TILE'}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono text-stone-400">{selectedPattern.scale} Scale</span>
                      <button
                        type="button"
                        onClick={handleClose}
                        className="p-1 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition-colors cursor-pointer"
                        title="Close window (Esc)"
                      >
                        <X size={18} />
                      </button>
                    </div>
                  </div>
                  <h3 className="text-xl font-serif font-bold text-stone-800">Pattern Spec Sheet</h3>
                </div>

                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-stone-400 uppercase tracking-widest block">Original Prompt Blueprint</label>
                    <div className="relative">
                      <textarea
                        value={selectedPattern.prompt}
                        onChange={(e) => {
                          const newPrompt = e.target.value;
                          onRegenerateSingle(selectedPattern, newPrompt);
                        }}
                        rows={4}
                        className="w-full text-xs font-mono text-stone-600 p-3 bg-stone-50 border border-stone-200 rounded-xl leading-relaxed focus:bg-white focus:border-amber-500 focus:ring-1 focus:ring-amber-500 transition-all outline-none resize-y"
                      />
                    </div>
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-[9px] text-stone-400 italic">
                        Tip: Edit prompt here or add feedback below
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => onCopyPrompt(selectedPattern.prompt)}
                          className="text-[9px] font-semibold text-amber-700 hover:text-amber-800 flex items-center gap-1 hover:underline cursor-pointer"
                        >
                          <Copy size={10} /> {isPromptCopied ? 'Copied' : 'Copy'}
                        </button>
                        <button
                          onClick={() => onCopyPatternJson(selectedPattern)}
                          className="text-[9px] font-semibold text-stone-600 hover:text-stone-900 flex items-center gap-1 hover:underline cursor-pointer"
                        >
                          <FileJson size={10} className="text-amber-600" /> {isCopiedPatternJson ? 'Copied JSON!' : 'Copy JSON'}
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-[10px] font-bold text-stone-400 uppercase tracking-widest block">AI Variation Guidance</label>
                    <div className="flex gap-2">
                      <input 
                        type="text" 
                        placeholder="e.g. Add subtle gold stippling, reduce floral density..." 
                        value={regenComment}
                        onChange={(e) => setRegenComment(e.target.value)}
                        className="flex-1 text-xs px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-600"
                      />
                      <button 
                        onClick={() => onRegenerateSingle(selectedPattern, regenComment)}
                        disabled={isGenerating}
                        className="bg-amber-600 text-white px-4 py-2 rounded-xl text-xs font-bold hover:bg-amber-700 disabled:opacity-50 transition-colors flex items-center gap-1 cursor-pointer"
                      >
                        {isGenerating ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
                        <span>Update</span>
                      </button>
                    </div>
                  </div>
                </div>

                <div className="p-4 bg-amber-50/60 border border-amber-200 rounded-2xl space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-amber-900 flex items-center gap-1.5">
                      <Sparkles size={13} className="text-amber-600" />
                      Seamless Analysis & Seam Studio
                    </span>
                  </div>
                  <p className="text-[11px] text-stone-600 leading-relaxed">
                    Analyze repeating structure with 2D FFT or erase mismatched seams with interactive brush infill.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button 
                      onClick={() => onOpenSeamlessModal(selectedPattern)}
                      className="w-full py-2.5 bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 shadow-2xs cursor-pointer"
                    >
                      <Sparkles size={14} className="text-amber-600" />
                      <span>Seamless (FFT)</span>
                    </button>
                    <button 
                      onClick={onOpenSeamRepair}
                      className="w-full py-2.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 shadow-sm shadow-amber-600/20 cursor-pointer"
                    >
                      <Eraser size={14} />
                      <span>Seam Eraser</span>
                    </button>
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <button 
                      onClick={() => onToggleLock(selectedPattern.id)}
                      className={`flex items-center justify-center gap-2 p-3 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                        selectedPattern.locked ? 'bg-amber-50 border-amber-200 text-amber-700' : 'bg-stone-50 border-stone-100 text-stone-600'
                      }`}
                    >
                      {selectedPattern.locked ? <Lock size={14} /> : <Unlock size={14} />}
                      {selectedPattern.locked ? 'Locked' : 'Unlock'}
                    </button>
                    <button 
                      onClick={() => onExtractElements(selectedPattern)}
                      disabled={isExtracting}
                      className="flex items-center justify-center gap-2 p-3 rounded-xl border border-stone-200 bg-white text-xs font-bold text-stone-600 hover:border-amber-400 hover:text-amber-700 transition-all disabled:opacity-50 cursor-pointer"
                    >
                      {isExtracting ? <Loader2 size={14} className="animate-spin" /> : <Box size={14} />}
                      Extract Elements
                    </button>
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-[10px] font-bold text-stone-400 uppercase tracking-widest block">
                      Export Options ({activePreviewType === 'lineArt' ? 'Line Art' : 'Full Color'})
                    </label>
                    {isOffsetMode && (
                      <span className="text-[9px] font-bold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                        Offset Active
                      </span>
                    )}
                  </div>
                  
                  <button 
                    className="w-full py-3.5 bg-white border-2 border-stone-800 text-stone-800 rounded-xl font-bold hover:bg-stone-50 transition-all flex items-center justify-center gap-2 shadow-sm cursor-pointer" 
                    onClick={() => onDownloadPattern(selectedPattern, activePreviewType === 'lineArt')}
                  >
                    <Download size={16} />
                    <div className="text-left">
                      <div className="text-xs font-bold">
                        Download Master Tile
                      </div>
                      <div className="text-[9px] font-normal opacity-60 leading-tight">
                        1:1 {activePreviewType === 'lineArt' ? 'Line Art PNG' : 'Standard Master PNG'}
                      </div>
                    </div>
                  </button>

                  <button 
                    className="w-full py-3.5 bg-amber-50 border-2 border-amber-600 text-amber-900 rounded-xl font-bold hover:bg-amber-100/80 transition-all flex items-center justify-center gap-2 shadow-sm cursor-pointer" 
                    onClick={() => onDownloadOffsetPattern(selectedPattern, activePreviewType === 'lineArt')}
                  >
                    <Move size={16} className="text-amber-600" />
                    <div className="text-left">
                      <div className="text-xs font-bold">
                        Download Offset Tile (50% Shift)
                      </div>
                      <div className="text-[9px] font-normal opacity-70 leading-tight text-amber-800">
                        1:1 Shifted by Middle
                      </div>
                    </div>
                  </button>

                  <button 
                    className="w-full py-3.5 bg-stone-800 text-white rounded-xl font-bold hover:bg-stone-900 transition-all flex items-center justify-center gap-2 shadow-sm cursor-pointer" 
                    onClick={() => onDownloadTiledPreview(selectedPattern, previewScale, activePreviewType === 'lineArt', isOffsetMode)}
                  >
                    <Maximize size={16} />
                    <div className="text-left">
                      <div className="text-xs font-bold">
                        Download Seamless Sheet
                      </div>
                      <div className="text-[9px] font-normal opacity-60 leading-tight">
                        Seamless Sheet ({previewScale}% Scale)
                      </div>
                    </div>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ClassicView;
