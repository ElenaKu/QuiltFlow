import React from 'react';
import { 
  ImagePlus, 
  Sparkles, 
  Loader2, 
  AlertCircle, 
  Wand2, 
  Copy, 
  Check, 
  CheckCheck, 
  FileJson, 
  Square, 
  LayoutGrid, 
  Trash2, 
  ArrowRight,
  Layers,
  Palette,
  Compass,
  Terminal
} from 'lucide-react';
import { 
  FabricPattern, 
  FabricCategory, 
  CollectionConfig, 
  CollectionContext, 
  PatternPlan 
} from '../types';

export interface GenerationViewProps {
  referenceImage: string | null;
  context: CollectionContext | null;
  patterns: FabricPattern[];
  isAnalyzing: boolean;
  analysisError: string | null;
  isGenerating: boolean;
  genProgress: number;
  plannedPlans: PatternPlan[];
  activePaletteView: 'standard' | 'soft' | 'bold';
  activeAnalysisTab: 'harmony' | 'research';
  trendResearch: any;
  isResearching: boolean;
  copiedPlanId: string | null;
  copiedPlanJsonId: string | null;
  isAllPromptsCopied: boolean;
  config: CollectionConfig;
  setConfig: React.Dispatch<React.SetStateAction<CollectionConfig>>;
  setActivePaletteView: (view: 'standard' | 'soft' | 'bold') => void;
  setActiveAnalysisTab: (tab: 'harmony' | 'research') => void;
  onFileUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onStartFromText: () => void;
  onClearReference: () => void;
  onGenerateFullCollection: () => void;
  onCopyBlueprintPrompt: (plan: PatternPlan) => void;
  onCopyBlueprintPromptJson: (plan: PatternPlan, index: number) => void;
  onCopyAllBlueprintPrompts: () => void;
  onUpdatePlanCategory: (planId: string, category: FabricCategory) => void;
  onOpenPromptExport: () => void;
  onOpenMotifPromptModal?: (planId?: string) => void;
  onSwitchToStudio: () => void;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
}

export const GenerationView: React.FC<GenerationViewProps> = ({
  referenceImage,
  context,
  patterns,
  isAnalyzing,
  analysisError,
  isGenerating,
  genProgress,
  plannedPlans,
  activePaletteView,
  activeAnalysisTab,
  trendResearch,
  isResearching,
  copiedPlanId,
  copiedPlanJsonId,
  isAllPromptsCopied,
  config,
  setConfig,
  setActivePaletteView,
  setActiveAnalysisTab,
  onFileUpload,
  onStartFromText,
  onClearReference,
  onGenerateFullCollection,
  onCopyBlueprintPrompt,
  onCopyBlueprintPromptJson,
  onCopyAllBlueprintPrompts,
  onUpdatePlanCategory,
  onOpenPromptExport,
  onOpenMotifPromptModal,
  onSwitchToStudio,
  fileInputRef,
}) => {
  const renderColorInfo = (c: any) => (
    <div key={c.hex} className="flex items-center gap-3 p-2 bg-stone-50 rounded-lg hover:bg-stone-100/80 transition-colors">
      <div className="w-8 h-8 rounded-md shadow-xs border border-stone-200" style={{ backgroundColor: c.hex }} />
      <div className="flex-1 min-w-0">
        <p className="text-xs font-bold text-stone-800 truncate">{c.name}</p>
        <p className="text-[10px] text-stone-400 font-mono">{c.hex}</p>
      </div>
      <span className="text-[10px] text-stone-500 italic max-w-[120px] truncate">{c.role}</span>
    </div>
  );

  return (
    <div className="flex-1 overflow-y-auto p-6 md:p-8 bg-[#fcfbfa]">
      <div className="max-w-7xl mx-auto space-y-8">

        {/* Stage 1 Header Callout */}
        <div className="bg-gradient-to-r from-amber-600 via-amber-700 to-stone-800 text-white p-6 md:p-8 rounded-3xl shadow-sm relative overflow-hidden">
          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <div className="inline-flex items-center gap-2 bg-white/15 backdrop-blur px-3 py-1 rounded-full text-xs font-bold tracking-wide uppercase">
                <Sparkles size={14} className="text-amber-200" />
                <span>Stage 1: Collection Generation</span>
              </div>
              <h1 className="text-2xl md:text-3xl font-serif font-bold text-white tracking-tight">
                Create Fabric Patterns & Cohesive Palettes
              </h1>
              <p className="text-sm text-amber-100/90 leading-relaxed">
                Configure references, pick styles, and generate an ideal prompt blueprint. All generated prints flow directly into Pattern Studio for inspection, tiling, and refining.
              </p>
            </div>

            {patterns.length > 0 && (
              <div className="bg-white/10 backdrop-blur-md border border-white/20 p-4 rounded-2xl flex flex-col items-center sm:items-end gap-3 flex-shrink-0">
                <div className="text-right">
                  <span className="text-xs font-medium text-amber-200 block">In Collection:</span>
                  <span className="text-2xl font-bold font-serif text-white">{patterns.length} patterns</span>
                </div>
                <button
                  type="button"
                  onClick={onSwitchToStudio}
                  className="bg-white text-stone-900 hover:bg-amber-50 px-5 py-2.5 rounded-xl font-bold text-xs shadow-md transition-all flex items-center gap-2 group cursor-pointer"
                >
                  <span>Open Pattern Studio</span>
                  <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform text-amber-700" />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Upload / Start options when no reference/context */}
        {!referenceImage && !context ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4">
            {/* Option 1: Upload Reference Image */}
            <div 
              className="border-2 border-dashed border-stone-200 rounded-3xl p-8 md:p-10 text-center bg-white shadow-sm hover:border-amber-400 hover:shadow-md cursor-pointer transition-all flex flex-col items-center justify-center group" 
              onClick={() => fileInputRef.current?.click()}
            >
              <div className="w-20 h-20 bg-amber-50 text-amber-600 rounded-2xl flex items-center justify-center mb-6 group-hover:scale-105 transition-transform">
                <ImagePlus size={36} />
              </div>
              <h2 className="text-xl font-serif font-bold text-stone-800 mb-2">Upload Reference Image</h2>
              <p className="text-xs text-stone-500 mb-6 max-w-sm">
                Mood board, fabric swatch, photo, or sketch to extract cohesive palette and style cues.
              </p>
              <button 
                type="button"
                className="bg-amber-600 text-white px-6 py-2.5 rounded-xl text-xs font-bold shadow-sm hover:bg-amber-700 transition-colors pointer-events-none"
              >
                Choose Image File
              </button>
            </div>

            {/* Option 2: Start from Text & Trends */}
            <div className="bg-white border border-stone-200 rounded-3xl p-8 md:p-10 text-center shadow-sm hover:border-stone-300 hover:shadow-md transition-all flex flex-col items-center justify-center">
              <div className="w-20 h-20 bg-stone-50 text-stone-700 rounded-2xl flex items-center justify-center mb-6">
                <Wand2 size={36} />
              </div>
              <h2 className="text-xl font-serif font-bold text-stone-800 mb-2">Generate from Trends & Description</h2>
              <p className="text-xs text-stone-500 mb-6 max-w-sm">
                AI will automatically synthesize color harmony and prompt blueprints based on your theme settings.
              </p>
              <button 
                type="button"
                onClick={onStartFromText}
                className="bg-stone-900 text-white px-6 py-2.5 rounded-xl text-xs font-bold shadow-sm hover:bg-stone-800 transition-colors cursor-pointer"
              >
                Generate from Settings
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-8">
            {analysisError && (
              <div className={`border p-4 rounded-xl flex items-center gap-3 transition-colors ${analysisError.includes('exhausted') ? 'bg-amber-50 border-amber-200 text-amber-800' : 'bg-red-50 border-red-100 text-red-700'}`}>
                <AlertCircle size={20} />
                <p className="text-sm font-medium">{analysisError}</p>
                <button onClick={() => fileInputRef.current?.click()} className="ml-auto text-xs font-bold underline cursor-pointer">Retry</button>
              </div>
            )}

            {/* Reference & Palette Row */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Reference Card */}
              <div className="lg:col-span-1 bg-white border border-stone-200 rounded-3xl p-6 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-stone-400">Reference Source</span>
                  {referenceImage && (
                    <button onClick={onClearReference} className="text-xs text-red-600 hover:underline flex items-center gap-1 cursor-pointer">
                      <Trash2 size={12} /> Clear
                    </button>
                  )}
                </div>
                
                <div className="aspect-square bg-stone-100 rounded-2xl overflow-hidden relative group border border-stone-200 flex items-center justify-center">
                  {referenceImage ? (
                    <img src={referenceImage} alt="Reference" className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center text-stone-400 p-4 text-center">
                      <Wand2 size={32} className="mb-2 opacity-50" />
                      <p className="text-xs font-semibold">Synthetic Trend Reference</p>
                      <p className="text-[10px] text-stone-400 mt-1">Palette and concept generated from trend research</p>
                    </div>
                  )}
                  {isAnalyzing && (
                    <div className="absolute inset-0 bg-white/80 backdrop-blur-xs flex flex-col items-center justify-center space-y-2">
                      <Loader2 className="animate-spin text-amber-600" size={28} />
                      <span className="text-xs font-medium text-stone-600">Analyzing palette & style...</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Palette Card */}
              <div className="lg:col-span-2 bg-white border border-stone-200 rounded-3xl p-6 shadow-sm flex flex-col justify-between">
                {context ? (
                  <>
                    <div className="space-y-4">
                      <div className="flex items-center justify-between border-b border-stone-100 pb-4">
                        <div>
                          <h3 className="font-serif font-bold text-lg text-stone-800">{context.theme}</h3>
                          <p className="text-xs text-stone-500">{context.style} • Textile Harmony</p>
                        </div>
                        <div className="flex gap-1 bg-stone-100 p-1 rounded-xl">
                          {(['standard', 'soft', 'bold'] as const).map(v => (
                            <button
                              key={v}
                              onClick={() => setActivePaletteView(v)}
                              className={`px-3 py-1 rounded-lg text-xs font-semibold capitalize transition-all cursor-pointer ${
                                activePaletteView === v ? 'bg-white shadow-xs text-stone-800' : 'text-stone-500 hover:text-stone-700'
                              }`}
                            >
                              {v === 'standard' ? 'Standard' : v === 'soft' ? 'Soft' : 'Bold'}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                        {activePaletteView === 'standard' ? (
                          <>
                            {context.palette.mainColors.map(renderColorInfo)}
                            {context.palette.supportingColors.map(renderColorInfo)}
                            {context.palette.accentColor && renderColorInfo(context.palette.accentColor)}
                          </>
                        ) : (
                          <div className="col-span-2 flex flex-wrap gap-3 p-2">
                            {(activePaletteView === 'soft' ? context.palette.softVersion : context.palette.boldVersion).map(hex => (
                              <div key={hex} className="flex flex-col items-center gap-2">
                                <div className="w-12 h-12 rounded-xl shadow-xs border border-stone-200" style={{ backgroundColor: hex }} />
                                <span className="text-[10px] font-mono text-stone-400">{hex}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="pt-4 mt-4 border-t border-stone-100">
                      <div className="p-3.5 bg-amber-50/50 border border-amber-200/60 rounded-2xl">
                        <p className="text-xs text-stone-600 leading-relaxed">
                          <span className="font-bold text-amber-800">Designer Tip:</span> Use the {context.palette.accentColor?.name || 'accent'} shade for small novelty & geometric coordinates to establish collection rhythm.
                        </p>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="h-full flex items-center justify-center text-stone-300 min-h-[220px]">
                    <p className="font-serif italic text-base">Upload a sample or start from text for automatic color analysis</p>
                  </div>
                )}
              </div>
            </div>

            {/* Collection Blueprint & Action Bar */}
            {context && plannedPlans.length > 0 && (
              <section className="bg-white border border-stone-200 rounded-3xl p-6 md:p-8 shadow-sm space-y-6">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-stone-100 pb-6">
                  <div>
                    <div className="flex items-center gap-2.5">
                      <h3 className="text-xl font-serif font-bold text-stone-800">
                        {config.outputType === 'illustration' ? 'Illustration Motif Blueprint' : 'Collection Blueprint'}
                      </h3>
                      <span className="text-xs font-bold text-amber-800 bg-amber-100/70 px-2.5 py-0.5 rounded-full">
                        {plannedPlans.length} prints
                      </span>
                    </div>
                    <p className="text-xs text-stone-500 mt-1">
                      Curated balance: Hero, Secondary Florals, Geometric, and Novelty with a unified palette.
                    </p>
                  </div>

                  {/* Top Blueprint Action Buttons */}
                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={onCopyAllBlueprintPrompts}
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all border flex items-center gap-1.5 cursor-pointer shadow-xs ${
                        isAllPromptsCopied
                          ? 'bg-emerald-600 border-emerald-600 text-white'
                          : 'bg-stone-50 hover:bg-stone-100 border-stone-200 text-stone-700'
                      }`}
                      title="Copy all prompts"
                    >
                      {isAllPromptsCopied ? (
                        <>
                          <CheckCheck size={14} />
                          <span>Copied!</span>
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
                      className="px-3.5 py-2 rounded-xl text-xs font-bold transition-all border border-stone-200 bg-stone-50 hover:bg-stone-100 text-stone-700 flex items-center gap-1.5 cursor-pointer shadow-xs"
                      title="Export to JSON"
                    >
                      <FileJson size={14} className="text-amber-600" />
                      <span>JSON Export</span>
                    </button>

                    {/* Pattern Format Switcher */}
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
                          title="Generate single seamless tile (1:1)"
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
                          title="Generate repeating fabric sheet"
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

                    {/* Main Launch Button */}
                    <button 
                      onClick={onGenerateFullCollection}
                      disabled={isGenerating}
                      className="bg-amber-600 text-white px-6 py-2.5 rounded-xl font-bold hover:bg-amber-700 disabled:opacity-50 transition-all shadow-md shadow-amber-600/20 flex items-center justify-center gap-2 cursor-pointer flex-shrink-0"
                    >
                      {isGenerating ? <Loader2 size={18} className="animate-spin" /> : <Sparkles size={18} />}
                      <span>
                        {isGenerating 
                          ? `Generating... (${Math.round(genProgress)}%)` 
                          : 'Generate Full Collection'}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Progress bar when generating */}
                {isGenerating && (
                  <div className="space-y-2">
                    <div className="flex justify-between text-xs font-semibold text-stone-600">
                      <span>Generating prints with Gemini AI...</span>
                      <span>{Math.round(genProgress)}%</span>
                    </div>
                    <div className="w-full h-2.5 bg-stone-100 rounded-full overflow-hidden border border-stone-200">
                      <div 
                        className="h-full bg-gradient-to-r from-amber-500 to-amber-600 transition-all duration-300"
                        style={{ width: `${genProgress}%` }}
                      />
                    </div>
                  </div>
                )}

                {/* Grid of Planned Prints */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {plannedPlans.map((plan, idx) => {
                    const matchingPattern = patterns.find(p => p.id === plan.id || p.name === plan.suggestedMotif);
                    return (
                    <div 
                      key={`${plan.id}-${idx}`} 
                      className={`p-4 rounded-2xl border transition-all flex flex-col justify-between group ${
                        matchingPattern?.url 
                          ? 'bg-amber-50/40 border-amber-200/80 hover:bg-white hover:border-amber-400 hover:shadow-md'
                          : 'bg-stone-50/70 border-stone-200/80 hover:bg-white hover:border-amber-300 hover:shadow-md'
                      }`}
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="w-6 h-6 rounded-lg bg-amber-100 text-amber-900 flex items-center justify-center text-xs font-bold">
                              {idx + 1}
                            </span>
                            <select
                              value={plan.category}
                              onChange={(e) => onUpdatePlanCategory(plan.id, e.target.value as FabricCategory)}
                              className="text-[10px] font-bold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded px-1.5 py-0.5 uppercase tracking-wider outline-none cursor-pointer"
                            >
                              <option value={FabricCategory.HERO}>Hero Print</option>
                              <option value={FabricCategory.SECONDARY}>Secondary Floral</option>
                              <option value={FabricCategory.GEOMETRIC}>Geometric</option>
                              <option value={FabricCategory.NOVELTY}>Novelty</option>
                              <option value={FabricCategory.ELEMENTS}>Isolated Elements</option>
                            </select>
                          </div>

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onCopyBlueprintPrompt(plan)}
                              className={`p-1.5 rounded-lg text-xs font-bold transition-all border cursor-pointer ${
                                copiedPlanId === plan.id
                                  ? 'bg-emerald-600 border-emerald-600 text-white'
                                  : 'bg-white hover:bg-stone-100 text-stone-600 border-stone-200'
                              }`}
                              title="Copy prompt text"
                            >
                              {copiedPlanId === plan.id ? <Check size={12} /> : <Copy size={12} />}
                            </button>
                            <button
                              type="button"
                              onClick={() => onCopyBlueprintPromptJson(plan, idx)}
                              className={`p-1.5 rounded-lg text-xs font-bold transition-all border cursor-pointer ${
                                copiedPlanJsonId === plan.id
                                  ? 'bg-emerald-600 border-emerald-600 text-white'
                                  : 'bg-white hover:bg-stone-100 text-stone-600 border-stone-200'
                              }`}
                              title="Copy as JSON"
                            >
                              <FileJson size={12} className="text-amber-600" />
                            </button>
                            {onOpenMotifPromptModal && (
                              <button
                                type="button"
                                onClick={() => onOpenMotifPromptModal(plan.id)}
                                className="px-1.5 py-1 rounded-lg text-[10px] font-bold transition-all border cursor-pointer bg-white hover:bg-amber-50 text-stone-600 hover:text-amber-800 border-stone-200 hover:border-amber-300 flex items-center gap-1 shadow-2xs"
                                title="Inspect and edit prompt in Prompt Studio"
                              >
                                <Terminal size={11} className="text-amber-600" />
                                <span className="font-mono">Dev</span>
                              </button>
                            )}
                          </div>
                        </div>

                        <p className="text-xs font-bold text-stone-800">{plan.suggestedMotif}</p>
                        <p className="text-[11px] text-stone-500 italic leading-relaxed line-clamp-3">
                          "{plan.description}"
                        </p>

                        {matchingPattern?.url && (
                          <div className="pt-2 mt-2 border-t border-stone-200/80 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <img 
                                src={matchingPattern.url} 
                                alt={plan.suggestedMotif} 
                                className="w-10 h-10 rounded-lg object-cover border border-amber-400/80 shadow-2xs bg-stone-100" 
                              />
                              <div>
                                <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200 flex items-center gap-1">
                                  ✓ Created
                                </span>
                                <span className="text-[10px] text-stone-500 font-mono block mt-0.5">In Collection</span>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={onSwitchToStudio}
                              className="text-[10px] font-bold text-amber-700 hover:text-amber-900 underline flex items-center gap-0.5 cursor-pointer"
                            >
                              Studio →
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );})}
                </div>
              </section>
            )}

            {/* Generated Prints Quick Strip (Link to Stage 2) */}
            {patterns.length > 0 && (
              <div className="bg-white border-2 border-amber-200 rounded-3xl p-6 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <h3 className="text-lg font-serif font-bold text-stone-800">
                      Generated in this session: {patterns.length} prints
                    </h3>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
                      Ready for production
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={onSwitchToStudio}
                    className="bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold px-5 py-2 rounded-xl transition-all shadow-sm flex items-center gap-2 cursor-pointer group"
                  >
                    <span>Open in Pattern Studio</span>
                    <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
                  </button>
                </div>

                <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-3">
                  {patterns.map((p) => (
                    <div 
                      key={p.id}
                      onClick={onSwitchToStudio}
                      className="aspect-square rounded-xl overflow-hidden border border-stone-200 bg-stone-100 cursor-pointer hover:scale-105 hover:shadow-md transition-all relative group"
                      title="Click to open in Pattern Studio"
                    >
                      <img src={p.url} alt={p.name} className="w-full h-full object-cover" />
                      <div className="absolute inset-0 bg-stone-900/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white text-[10px] font-bold">
                        Open
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default GenerationView;
