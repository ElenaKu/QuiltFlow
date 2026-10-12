import React, { useState, useEffect, useMemo } from 'react';
import { 
  X, 
  Terminal, 
  Code, 
  Sparkles, 
  Play, 
  Check, 
  Copy, 
  RotateCcw, 
  Sliders, 
  Save, 
  Loader2, 
  Layers, 
  Crown, 
  FileText, 
  FileJson, 
  CheckCircle2, 
  Eye, 
  Info, 
  ChevronRight, 
  ExternalLink, 
  Flame, 
  Grid,
  Download,
  Maximize2,
  ArrowRight
} from 'lucide-react';
import { 
  PatternPlan, 
  FabricPattern, 
  CollectionContext, 
  CollectionConfig, 
  FabricCategory, 
  OutputResolution 
} from '../types';
import { buildCompiledPatternPrompt } from '../services/geminiService';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  plannedPlans: PatternPlan[];
  patterns: FabricPattern[];
  context: CollectionContext | null;
  config: CollectionConfig;
  initialSelection?: {
    type: 'motif' | 'pattern';
    id: string;
  } | null;
  onUpdatePlan: (updatedPlan: PatternPlan) => void;
  onUpdatePattern: (updatedPattern: FabricPattern) => void;
  onGenerateSingleFromModal: (item: {
    type: 'motif' | 'pattern';
    id: string;
    prompt: string;
    category: FabricCategory;
    motif: string;
    model?: string;
    resolution?: OutputResolution;
  }) => Promise<string | void>;
  onGenerateFullCollection?: () => void;
  onSelectPattern?: (pattern: FabricPattern) => void;
  onSwitchToStudio?: () => void;
}

export const MotifPatternPromptModal: React.FC<Props> = ({
  isOpen,
  onClose,
  plannedPlans,
  patterns,
  context,
  config,
  initialSelection,
  onUpdatePlan,
  onUpdatePattern,
  onGenerateSingleFromModal,
  onGenerateFullCollection,
  onSelectPattern,
  onSwitchToStudio
}) => {
  // Combine all items into a unified list
  const allItems = useMemo(() => {
    const list: Array<{
      type: 'motif' | 'pattern';
      id: string;
      index: number;
      label: string;
      category: FabricCategory;
      suggestedMotif: string;
      description: string;
      customCompiledPrompt?: string;
      targetModel?: string;
      resolution?: OutputResolution;
      url?: string;
    }> = [];

    // Motifs (planned blueprints)
    plannedPlans.forEach((plan, idx) => {
      const matchingPattern = patterns.find(p => p.id === plan.id || p.name === plan.suggestedMotif || (plan.customCompiledPrompt && p.customCompiledPrompt === plan.customCompiledPrompt));
      list.push({
        type: 'motif',
        id: plan.id,
        index: idx + 1,
        label: `Motif ${idx + 1}: ${plan.suggestedMotif || plan.category}`,
        category: plan.category,
        suggestedMotif: plan.suggestedMotif,
        description: plan.description,
        customCompiledPrompt: plan.customCompiledPrompt,
        targetModel: plan.targetModel,
        resolution: plan.resolution,
        url: matchingPattern?.url
      });
    });

    // Generated patterns
    patterns.forEach((pat, idx) => {
      list.push({
        type: 'pattern',
        id: pat.id,
        index: idx + 1,
        label: `Pattern ${idx + 1}: ${pat.category}`,
        category: pat.category,
        suggestedMotif: pat.name || pat.category,
        description: pat.prompt,
        customCompiledPrompt: pat.customCompiledPrompt || pat.prompt,
        url: pat.url
      });
    });

    return list;
  }, [plannedPlans, patterns]);

  // Selected item ID
  const [selectedItemId, setSelectedItemId] = useState<string>('');
  const [filterType, setFilterType] = useState<'all' | 'motifs' | 'patterns'>('all');
  const [activeTab, setActiveTab] = useState<'editor' | 'json' | 'all_overview'>('editor');

  // Active item draft fields
  const [draftCategory, setDraftCategory] = useState<FabricCategory>(FabricCategory.HERO);
  const [draftMotif, setDraftMotif] = useState<string>('');
  const [draftDescription, setDraftDescription] = useState<string>('');
  const [draftCompiledPrompt, setDraftCompiledPrompt] = useState<string>('');
  const [draftModel, setDraftModel] = useState<string>('gemini-nano-banana-2.1');
  const [draftResolution, setDraftResolution] = useState<OutputResolution>('2K');

  const [isGeneratingItem, setIsGeneratingItem] = useState<boolean>(false);
  const [isSavedNotice, setIsSavedNotice] = useState<boolean>(false);
  const [copiedPrompt, setCopiedPrompt] = useState<boolean>(false);
  const [copiedJson, setCopiedJson] = useState<boolean>(false);

  // Result display states
  const [justGeneratedUrl, setJustGeneratedUrl] = useState<string | null>(null);
  const [justGeneratedId, setJustGeneratedId] = useState<string | null>(null);
  const [justGeneratedMap, setJustGeneratedMap] = useState<Record<string, string>>({});
  const [isSuccessBannerVisible, setIsSuccessBannerVisible] = useState<boolean>(false);
  const [previewTilingMode, setPreviewTilingMode] = useState<boolean>(false);
  const [fullscreenImageUrl, setFullscreenImageUrl] = useState<string | null>(null);

  // Initialize selection ONLY when opened or when initialSelection explicitly changes
  // Do NOT reset selection when allItems reference changes due to pattern generation!
  const hasInitializedRef = React.useRef<boolean>(false);
  const prevInitialSelectionRef = React.useRef(initialSelection);

  useEffect(() => {
    if (!isOpen) {
      hasInitializedRef.current = false;
      return;
    }

    const selectionChanged = 
      initialSelection?.id !== prevInitialSelectionRef.current?.id ||
      initialSelection?.type !== prevInitialSelectionRef.current?.type;
    prevInitialSelectionRef.current = initialSelection;

    if (!hasInitializedRef.current || selectionChanged) {
      hasInitializedRef.current = true;
      if (initialSelection && initialSelection.id) {
        setSelectedItemId(initialSelection.id);
        if (initialSelection.type === 'motif') setFilterType('motifs');
        else setFilterType('patterns');
      } else if (allItems.length > 0) {
        setSelectedItemId(prev => prev && allItems.some(it => it.id === prev) ? prev : allItems[0].id);
      }
    }
  }, [isOpen, initialSelection, allItems]);

  const activeItem = useMemo(() => {
    return allItems.find(it => it.id === selectedItemId) || allItems[0] || null;
  }, [allItems, selectedItemId]);

  const matchingPattern = useMemo(() => {
    if (!activeItem) return null;
    return patterns.find(p => p.id === activeItem.id || (activeItem.suggestedMotif && p.name === activeItem.suggestedMotif) || (draftCompiledPrompt && p.customCompiledPrompt === draftCompiledPrompt));
  }, [patterns, activeItem, draftCompiledPrompt]);

  const currentImageUrl = 
    (activeItem ? justGeneratedMap[activeItem.id] : null) ||
    (justGeneratedId === activeItem?.id ? justGeneratedUrl : null) || 
    activeItem?.url || 
    matchingPattern?.url;

  // Compute default compiled prompt for active item
  const defaultCompiledPromptForActive = useMemo(() => {
    if (!activeItem || !context) return '';
    return buildCompiledPatternPrompt(
      context,
      activeItem.category,
      activeItem.suggestedMotif,
      undefined,
      activeItem.description,
      config.outputType || 'pattern',
      config.includeCharacters !== false,
      config.patternFormat || 'tile'
    );
  }, [activeItem, context, config]);

  // When active item changes, load fields into draft
  useEffect(() => {
    if (!activeItem) return;
    setDraftCategory(activeItem.category);
    setDraftMotif(activeItem.suggestedMotif || '');
    setDraftDescription(activeItem.description || '');
    setDraftModel(activeItem.targetModel || 'gemini-3-pro-image');
    setDraftResolution(activeItem.resolution || config.resolution || '2K');

    // If item has a custom compiled prompt, use it; otherwise use the compiled template
    if (activeItem.customCompiledPrompt) {
      setDraftCompiledPrompt(activeItem.customCompiledPrompt);
    } else {
      setDraftCompiledPrompt(defaultCompiledPromptForActive);
    }
    setIsSavedNotice(false);
  }, [activeItem, defaultCompiledPromptForActive, config.resolution]);

  if (!isOpen) return null;

  // Filter items for navigation
  const filteredItems = allItems.filter(it => {
    if (filterType === 'motifs') return it.type === 'motif';
    if (filterType === 'patterns') return it.type === 'pattern';
    return true;
  });

  const handleSaveDraft = () => {
    if (!activeItem) return;

    if (activeItem.type === 'motif') {
      const existingPlan = plannedPlans.find(p => p.id === activeItem.id);
      if (existingPlan) {
        onUpdatePlan({
          ...existingPlan,
          category: draftCategory,
          suggestedMotif: draftMotif,
          description: draftDescription,
          customCompiledPrompt: draftCompiledPrompt,
          targetModel: draftModel,
          resolution: draftResolution
        });
      }
    } else {
      const existingPattern = patterns.find(p => p.id === activeItem.id);
      if (existingPattern) {
        onUpdatePattern({
          ...existingPattern,
          category: draftCategory,
          prompt: draftDescription,
          customCompiledPrompt: draftCompiledPrompt,
          resolution: draftResolution
        });
      }
    }

    setIsSavedNotice(true);
    setTimeout(() => setIsSavedNotice(false), 2500);
  };

  const handleResetToDefaultPrompt = () => {
    setDraftCompiledPrompt(defaultCompiledPromptForActive);
  };

  const handleAppendSnippet = (snippet: string) => {
    setDraftCompiledPrompt(prev => `${prev.trim()}\n- ${snippet}`);
  };

  const handleCopyPrompt = () => {
    navigator.clipboard.writeText(draftCompiledPrompt);
    setCopiedPrompt(true);
    setTimeout(() => setCopiedPrompt(false), 2000);
  };

  const handleCopyJson = () => {
    const jsonPayload = {
      model: draftModel,
      itemType: activeItem?.type,
      category: draftCategory,
      motif: draftMotif,
      prompt: draftCompiledPrompt,
      config: {
        resolution: draftResolution,
        aspectRatio: '1:1'
      }
    };
    navigator.clipboard.writeText(JSON.stringify(jsonPayload, null, 2));
    setCopiedJson(true);
    setTimeout(() => setCopiedJson(false), 2000);
  };

  const handleGenerateNow = async () => {
    if (!activeItem || !onGenerateSingleFromModal) return;
    // Save draft first
    handleSaveDraft();

    setIsGeneratingItem(true);
    setIsSuccessBannerVisible(false);
    try {
      const generatedUrl = await onGenerateSingleFromModal({
        type: activeItem.type,
        id: activeItem.id,
        prompt: draftCompiledPrompt,
        category: draftCategory,
        motif: draftMotif,
        model: draftModel,
        resolution: draftResolution,
        skipIntercept: true
      });
      if (generatedUrl) {
        setJustGeneratedUrl(generatedUrl);
        setJustGeneratedId(activeItem.id);
        setJustGeneratedMap(prev => ({ ...prev, [activeItem.id]: generatedUrl }));
        setIsSuccessBannerVisible(true);
      }
    } catch (e: any) {
      if (
        e?.name === 'DevModeSkipError' ||
        e?.name === 'DevModeCancelledError' ||
        e?.message?.includes('cancelled by user') ||
        e?.message?.includes('skipped by user')
      ) {
        // Normal user action in Developer Mode, do not treat as error
        return;
      }
      console.error("Single generation failed from Dev Modal", e);
    } finally {
      setIsGeneratingItem(false);
    }
  };

  const wordCount = draftCompiledPrompt.trim().split(/\s+/).filter(Boolean).length;
  const charCount = draftCompiledPrompt.length;
  const tokenEstimate = Math.ceil(charCount / 4);

  return (
    <div className="fixed inset-0 z-60 bg-stone-950/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overflow-y-auto animate-in fade-in duration-200">
      <div className="bg-stone-900 border border-amber-500/50 rounded-2xl w-full max-w-5xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden text-stone-100">
        
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-stone-900 via-stone-850 to-amber-950/40 border-b border-stone-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-amber-500/20 border border-amber-500/40 rounded-xl text-amber-400">
              <Terminal size={20} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 bg-amber-500/20 text-amber-300 border border-amber-500/40 rounded-md text-[10px] font-black tracking-wider uppercase">
                  Developer Mode
                </span>
                <span className="text-xs text-stone-400 font-mono">
                  MOTIF & PATTERN PROMPTS INSPECTOR
                </span>
              </div>
              <h2 className="text-base font-bold text-stone-100 flex items-center gap-2 mt-0.5">
                <span>AI Request Inspector (Motif & Pattern Prompts)</span>
              </h2>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 text-stone-400 hover:text-stone-200 hover:bg-stone-800 rounded-lg transition-colors cursor-pointer"
            title="Close"
          >
            <X size={18} />
          </button>
        </div>

        {/* Top Control Bar: Item Switcher & Filter */}
        <div className="px-5 py-3 bg-stone-950/80 border-b border-stone-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
          {/* Filter Pills */}
          <div className="flex items-center gap-1.5 bg-stone-900 p-1 rounded-xl border border-stone-800 text-xs">
            <button
              type="button"
              onClick={() => setFilterType('all')}
              className={`px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer ${
                filterType === 'all'
                  ? 'bg-amber-500 text-stone-950 shadow-2xs'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              All ({allItems.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterType('motifs')}
              className={`px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer ${
                filterType === 'motifs'
                  ? 'bg-amber-500 text-stone-950 shadow-2xs'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              Story Motifs ({plannedPlans.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterType('patterns')}
              className={`px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer ${
                filterType === 'patterns'
                  ? 'bg-amber-500 text-stone-950 shadow-2xs'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              Patterns ({patterns.length})
            </button>
          </div>

          {/* Mode Tabs */}
          <div className="flex items-center gap-1.5 bg-stone-900 p-1 rounded-xl border border-stone-800 text-xs">
            <button
              type="button"
              onClick={() => setActiveTab('editor')}
              className={`px-3 py-1 rounded-lg font-bold transition-all flex items-center gap-1 cursor-pointer ${
                activeTab === 'editor'
                  ? 'bg-stone-800 text-amber-300 border border-stone-700'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              <FileText size={12} />
              <span>Prompt Editor</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('json')}
              className={`px-3 py-1 rounded-lg font-bold transition-all flex items-center gap-1 cursor-pointer ${
                activeTab === 'json'
                  ? 'bg-stone-800 text-amber-300 border border-stone-700'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              <Code size={12} />
              <span>JSON SDK</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('all_overview')}
              className={`px-3 py-1 rounded-lg font-bold transition-all flex items-center gap-1 cursor-pointer ${
                activeTab === 'all_overview'
                  ? 'bg-stone-800 text-amber-300 border border-stone-700'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              <Grid size={12} />
              <span>Requests Overview</span>
            </button>
          </div>
        </div>

        {/* Carousel / Item Selector Row */}
        {activeTab !== 'all_overview' && filteredItems.length > 0 && (
          <div className="px-5 py-2.5 bg-stone-950/40 border-b border-stone-800/80 overflow-x-auto flex items-center gap-2 text-xs shrink-0">
            <span className="text-[11px] font-bold text-stone-500 uppercase tracking-wider mr-1">
              Items:
            </span>
            {filteredItems.map((item) => {
              const itemPattern = item.type === 'pattern' ? item : patterns.find(p => p.id === item.id || (item.suggestedMotif && p.name === item.suggestedMotif));
              const itemImgUrl = justGeneratedMap[item.id] || (item.id === justGeneratedId ? justGeneratedUrl : null) || item.url || itemPattern?.url;
              const isReady = Boolean(itemImgUrl);

              return (
                <button
                  key={`${item.type}-${item.id}-${item.index}`}
                  type="button"
                  onClick={() => {
                    setSelectedItemId(item.id);
                    setIsSuccessBannerVisible(false);
                  }}
                  className={`px-3 py-1.5 rounded-xl font-bold font-mono transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer border ${
                    activeItem?.id === item.id
                      ? 'bg-amber-500/20 text-amber-300 border-amber-500/60 shadow-xs'
                      : 'bg-stone-900 text-stone-400 border-stone-800 hover:border-stone-700 hover:text-stone-200'
                  }`}
                >
                  {isReady && itemImgUrl ? (
                    <img
                      src={itemImgUrl}
                      alt=""
                      className="w-5 h-5 rounded object-cover border border-amber-400/80 shrink-0"
                    />
                  ) : (
                    <span className="w-4 h-4 rounded-full bg-stone-800 text-[10px] flex items-center justify-center font-bold">
                      {item.index}
                    </span>
                  )}
                  <span className="truncate max-w-[140px]">{item.suggestedMotif || item.category}</span>
                  {isReady ? (
                    <span className="px-1.5 py-0.2 rounded text-[9px] bg-emerald-500/20 text-emerald-300 font-bold border border-emerald-500/30">
                      ✓ Ready
                    </span>
                  ) : item.customCompiledPrompt ? (
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-400" title="Manually edited"></span>
                  ) : null}
                </button>
              );
            })}
          </div>
        )}

        {/* Modal Main Body */}
        <div className="p-5 overflow-y-auto flex-1 text-xs">
          
          {/* TAB 1: INDIVIDUAL PROMPT EDITOR */}
          {activeTab === 'editor' && (
            <div className="space-y-4">
              {activeItem ? (
                <>
                  {/* Top Bar for Selected Item */}
                  <div className="p-3.5 bg-stone-950 border border-stone-800 rounded-xl grid grid-cols-1 sm:grid-cols-4 gap-3 items-center">
                    {/* Category Selector */}
                    <div>
                      <label className="block text-[10px] font-bold text-stone-400 uppercase tracking-wider mb-1">
                        Pattern Category
                      </label>
                      <select
                        value={draftCategory}
                        onChange={(e) => setDraftCategory(e.target.value as FabricCategory)}
                        className="w-full bg-stone-900 border border-stone-700 rounded-lg px-2.5 py-1.5 text-stone-100 font-mono text-xs cursor-pointer focus:border-amber-400 focus:outline-hidden"
                      >
                        <option value={FabricCategory.HERO}>Hero Print</option>
                        <option value={FabricCategory.SECONDARY}>Secondary Floral</option>
                        <option value={FabricCategory.GEOMETRIC}>Geometric</option>
                        <option value={FabricCategory.NOVELTY}>Novelty</option>
                        <option value={FabricCategory.ELEMENTS}>Isolated Elements</option>
                      </select>
                    </div>

                    {/* Motif Name */}
                    <div>
                      <label className="block text-[10px] font-bold text-stone-400 uppercase tracking-wider mb-1">
                        Title / Motif
                      </label>
                      <input
                        type="text"
                        value={draftMotif}
                        onChange={(e) => setDraftMotif(e.target.value)}
                        placeholder="Key motif theme..."
                        className="w-full bg-stone-900 border border-stone-700 rounded-lg px-2.5 py-1.5 text-stone-100 font-mono text-xs focus:border-amber-400 focus:outline-hidden"
                      />
                    </div>

                    {/* AI Model */}
                    <div>
                      <label className="block text-[10px] font-bold text-stone-400 uppercase tracking-wider mb-1">
                        AI Model
                      </label>
                      <select
                        value={draftModel}
                        onChange={(e) => setDraftModel(e.target.value)}
                        className="w-full bg-stone-900 border border-stone-700 rounded-lg px-2.5 py-1.5 text-stone-100 font-mono text-xs cursor-pointer focus:border-amber-400 focus:outline-hidden"
                      >
                        <option value="gemini-nano-banana-2.1">gemini-nano-banana-2.1 (Default - Flagship Seamless)</option>
                        <option value="gemini-3-pro-image">gemini-3-pro-image (High Quality)</option>
                        <option value="gemini-3.1-flash-image">gemini-3.1-flash-image (Fast & Crisp)</option>
                        <option value="gemini-3.1-flash-lite-image">gemini-3.1-flash-lite-image</option>
                      </select>
                    </div>

                    {/* Resolution */}
                    <div>
                      <label className="block text-[10px] font-bold text-stone-400 uppercase tracking-wider mb-1">
                        Resolution
                      </label>
                      <div className="grid grid-cols-3 gap-1">
                        {(['1K', '2K', '4K'] as OutputResolution[]).map(r => (
                          <button
                            key={r}
                            type="button"
                            onClick={() => setDraftResolution(r)}
                            className={`py-1 rounded text-center font-bold font-mono transition-all cursor-pointer ${
                              draftResolution === r
                                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/60'
                                : 'bg-stone-900 text-stone-400 border border-stone-800 hover:border-stone-700'
                            }`}
                          >
                            {r}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Core Description */}
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-stone-300 flex items-center justify-between">
                      <span>Visual Motif Description (Brief / Description):</span>
                      <span className="text-[10px] text-stone-500 font-normal">
                        Used to construct prompt
                      </span>
                    </label>
                    <textarea
                      value={draftDescription}
                      onChange={(e) => setDraftDescription(e.target.value)}
                      rows={2}
                      className="w-full bg-stone-950 border border-stone-700 rounded-xl p-3 font-mono text-xs text-stone-200 leading-relaxed focus:outline-hidden focus:border-amber-400 resize-none"
                    />
                  </div>

                  {/* FULL COMPILED PROMPT (THE EXACT REQUEST THAT WILL BE SENT TO AI) */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Sparkles size={14} className="text-amber-400" />
                        <span className="font-bold text-amber-300 text-xs">
                          Full Compiled Request Prompt in Gemini:
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={handleCopyPrompt}
                          className="text-stone-400 hover:text-stone-200 transition-colors flex items-center gap-1 cursor-pointer"
                        >
                          {copiedPrompt ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                          <span>{copiedPrompt ? 'Copied!' : 'Copy'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={handleResetToDefaultPrompt}
                          className="text-stone-400 hover:text-amber-400 transition-colors flex items-center gap-1 cursor-pointer"
                          title="Reset to default compiled prompt"
                        >
                          <RotateCcw size={12} />
                          <span>Reset to Default</span>
                        </button>
                      </div>
                    </div>

                    <div className="relative rounded-xl overflow-hidden border border-amber-500/40 focus-within:border-amber-400 transition-colors">
                      <textarea
                        value={draftCompiledPrompt}
                        onChange={(e) => setDraftCompiledPrompt(e.target.value)}
                        rows={9}
                        className="w-full bg-stone-950 p-4 font-mono text-xs sm:text-sm text-stone-200 leading-relaxed resize-y focus:outline-hidden selection:bg-amber-500/30"
                        placeholder="Compiled prompt text for AI model..."
                        spellCheck={false}
                      />
                    </div>

                    {/* Metrics Bar */}
                    <div className="flex items-center justify-between text-stone-400 font-mono text-[11px] px-1">
                      <div className="flex items-center gap-3">
                        <span>Words: <strong className="text-amber-300">{wordCount}</strong></span>
                        <span>Chars: <strong className="text-amber-300">{charCount}</strong></span>
                        <span>Tokens: ~<strong className="text-amber-300">{tokenEstimate}</strong></span>
                      </div>
                      <span className="text-[10px] text-stone-500">
                        Any edits here will be sent directly to the AI model
                      </span>
                    </div>

                    {/* Quick Snippet Injectors */}
                    <div className="pt-1 space-y-1.5">
                      <span className="text-[10px] font-bold text-stone-400 uppercase">
                        Quick prompt modifiers:
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {[
                          { label: '+ Ultra Crisp Linework', text: 'STYLE: Razor-sharp lines, masterclass vector trace quality, no blur.' },
                          { label: '+ Strict Seamless Edges', text: 'SEAMLESS REPEAT: Ensure whatever exits one border enters the opposite border at the exact pixel position.' },
                          { label: '+ Solid Clean Ground', text: 'BACKGROUND: Solid uniform ground color with ample breathing space between motifs.' },
                          { label: '+ No Living Beings', text: 'STRICT PROHIBITION: NO humans, NO animals, NO birds, NO insects. Strictly botanical flora and ornamental geometry.' },
                          { label: '+ High Saturation', text: 'COLORWAY: Vivid pigment saturation, rich jewel tones, ultra-clean contrasts.' }
                        ].map((s, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => handleAppendSnippet(s.text)}
                            className="px-2 py-0.5 bg-stone-850 hover:bg-amber-950/40 text-stone-300 hover:text-amber-300 border border-stone-750 hover:border-amber-500/40 rounded-lg text-[10px] font-mono transition-all cursor-pointer"
                          >
                            {s.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* ========================================================= */}
                  {/* SECTION: IMAGE GENERATION RESULT (PREVIEW & STATUS) */}
                  {/* ========================================================= */}
                  <div className="p-4 bg-stone-950 border border-stone-800 rounded-2xl space-y-3 shadow-lg">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-850 pb-2.5">
                      <div className="flex items-center gap-2">
                        <Eye size={16} className="text-amber-400" />
                        <h3 className="text-xs font-bold text-stone-100 uppercase tracking-wider">
                          Image Generation Result:
                        </h3>
                        {currentImageUrl ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 flex items-center gap-1">
                            <CheckCircle2 size={11} />
                            Generated & Ready
                          </span>
                        ) : isGeneratingItem ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40 animate-pulse flex items-center gap-1">
                            <Loader2 size={11} className="animate-spin" />
                            Generating...
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-stone-850 text-stone-400 border border-stone-700">
                            Awaiting Generation
                          </span>
                        )}
                      </div>

                      {currentImageUrl && (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setPreviewTilingMode(prev => !prev)}
                            className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all border flex items-center gap-1 cursor-pointer ${
                              previewTilingMode
                                ? 'bg-amber-500 text-stone-950 border-amber-400 shadow-2xs'
                                : 'bg-stone-900 text-stone-300 border-stone-700 hover:border-stone-600'
                            }`}
                            title="Toggle 3x3 seamless repeat grid"
                          >
                            <Grid size={12} />
                            <span>{previewTilingMode ? '3x3 Grid (ON)' : '3x3 Seamless Test'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setFullscreenImageUrl(currentImageUrl)}
                            className="px-2.5 py-1 bg-stone-900 hover:bg-stone-800 text-stone-300 border border-stone-700 rounded-lg text-xs font-bold transition-colors flex items-center gap-1 cursor-pointer"
                            title="Open full screen"
                          >
                            <Maximize2 size={12} />
                            <span>Fullscreen</span>
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Active Generation Loading State */}
                    {isGeneratingItem && (
                      <div className="p-8 rounded-xl bg-gradient-to-b from-stone-900 to-amber-950/20 border border-amber-500/30 flex flex-col items-center justify-center text-center space-y-3 animate-pulse">
                        <div className="w-14 h-14 rounded-2xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400">
                          <Loader2 size={28} className="animate-spin text-amber-400" />
                        </div>
                        <div className="space-y-1">
                          <p className="text-sm font-bold text-amber-200">
                            Gemini AI is generating textile pattern image...
                          </p>
                          <p className="text-xs text-stone-400">
                            Applying palette, stylistic parameters, and seamless repeat. Takes ~5–15 seconds.
                          </p>
                        </div>
                      </div>
                    )}

                    {/* Success Banner if just generated */}
                    {isSuccessBannerVisible && currentImageUrl && !isGeneratingItem && (
                      <div className="p-3 bg-emerald-950/40 border border-emerald-500/50 rounded-xl flex items-center justify-between gap-3 text-emerald-200 animate-in fade-in">
                        <div className="flex items-center gap-2">
                          <CheckCircle2 size={16} className="text-emerald-400 shrink-0" />
                          <span className="text-xs font-bold">
                            🎉 Image created successfully and added to active collection!
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setIsSuccessBannerVisible(false)}
                          className="text-[10px] text-emerald-400 hover:text-emerald-200 underline cursor-pointer"
                        >
                          Close
                        </button>
                      </div>
                    )}

                    {/* Generated Image Result Display */}
                    {currentImageUrl && !isGeneratingItem && (
                      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center pt-1">
                        {/* Visual Canvas / Preview */}
                        <div className="md:col-span-5 flex justify-center">
                          <div className="relative group rounded-xl overflow-hidden border-2 border-amber-500/50 shadow-xl bg-stone-900 w-full max-w-[280px] aspect-square flex items-center justify-center">
                            {previewTilingMode ? (
                              <div 
                                className="w-full h-full"
                                style={{
                                  backgroundImage: `url(${currentImageUrl})`,
                                  backgroundSize: '33.333% 33.333%',
                                  backgroundRepeat: 'repeat'
                                }}
                                title="3x3 Seamless Repeat"
                              />
                            ) : (
                              <img 
                                src={currentImageUrl} 
                                alt={draftMotif || 'Generated Pattern'} 
                                className="w-full h-full object-cover transition-transform group-hover:scale-105 duration-300"
                              />
                            )}

                            <div className="absolute inset-0 bg-stone-950/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2 backdrop-blur-2xs">
                              <button
                                type="button"
                                onClick={() => setFullscreenImageUrl(currentImageUrl)}
                                className="p-2 bg-stone-900/90 hover:bg-stone-800 text-stone-100 rounded-lg text-xs font-bold border border-stone-600 transition-all cursor-pointer flex items-center gap-1 shadow-lg"
                                title="Fullscreen view"
                              >
                                <Maximize2 size={14} />
                                <span>Expand</span>
                              </button>
                            </div>
                          </div>
                        </div>

                        {/* Details & Actions for the Generated Image */}
                        <div className="md:col-span-7 space-y-3">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-bold text-stone-100">
                                {draftMotif || activeItem.label}
                              </span>
                              <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 font-mono text-[10px] font-bold">
                                {draftCategory}
                              </span>
                              <span className="px-2 py-0.5 rounded bg-stone-800 text-stone-300 font-mono text-[10px]">
                                {draftResolution}
                              </span>
                            </div>
                            <p className="text-xs text-stone-400 mt-1 line-clamp-2">
                              {draftDescription}
                            </p>
                          </div>

                          <div className="p-3 bg-stone-900/80 rounded-xl border border-stone-800 space-y-1.5 text-stone-300 text-xs">
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="text-stone-400">Model:</span>
                              <span className="font-mono text-amber-300">{draftModel}</span>
                            </div>
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="text-stone-400">Tiling Format:</span>
                              <span className="font-mono text-stone-200">Seamless Repeat (1:1 Tile)</span>
                            </div>
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="text-stone-400">Collection Status:</span>
                              <span className="font-bold text-emerald-400">Saved to Active Session</span>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            {onSwitchToStudio && (
                              <button
                                type="button"
                                onClick={() => {
                                  if (matchingPattern && onSelectPattern) {
                                    onSelectPattern(matchingPattern);
                                  }
                                  onClose();
                                  onSwitchToStudio();
                                }}
                                className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-stone-950 rounded-xl text-xs font-bold transition-all shadow-md shadow-amber-500/20 flex items-center gap-1.5 cursor-pointer font-sans"
                                title="Close window and open in Pattern Studio"
                              >
                                <ArrowRight size={14} />
                                <span>Go to Pattern Studio</span>
                              </button>
                            )}

                            <a
                              href={currentImageUrl}
                              download={`quiltflow-${(draftMotif || 'pattern').toLowerCase().replace(/\s+/g, '-')}.png`}
                              className="px-3.5 py-2 bg-stone-900 hover:bg-stone-850 text-stone-200 border border-stone-700 rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer"
                              title="Download PNG image"
                            >
                              <Download size={13} />
                              <span>Download PNG</span>
                            </a>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Empty State when no image generated yet */}
                    {!currentImageUrl && !isGeneratingItem && (
                      <div className="p-6 rounded-xl bg-stone-900/60 border border-dashed border-stone-800 flex flex-col items-center justify-center text-center space-y-2">
                        <div className="w-12 h-12 rounded-xl bg-stone-850 border border-stone-700 flex items-center justify-center text-stone-500">
                          <Sparkles size={22} className="text-amber-500/60" />
                        </div>
                        <div>
                          <p className="text-xs font-bold text-stone-300">
                            No image created for this motif yet
                          </p>
                          <p className="text-[11px] text-stone-500 max-w-md mt-0.5">
                            Adjust prompt parameters above if needed, then click "Generate Image Now".
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={handleGenerateNow}
                          className="mt-2 px-4 py-1.5 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                        >
                          <Play size={12} className="fill-amber-300" />
                          <span>Generate Image Now</span>
                        </button>
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <div className="p-12 text-center text-stone-500">
                  No planned items to display. Create a concept or generate a collection.
                </div>
              )}
            </div>
          )}

          {/* TAB 2: RAW JSON SDK PAYLOAD */}
          {activeTab === 'json' && activeItem && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-stone-300 flex items-center gap-1.5">
                  <Code size={13} className="text-amber-400" />
                  Full Request JSON Object (@google/genai SDK):
                </span>
                <button
                  type="button"
                  onClick={handleCopyJson}
                  className="text-stone-400 hover:text-stone-100 transition-colors flex items-center gap-1 cursor-pointer"
                >
                  {copiedJson ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                  <span>{copiedJson ? 'Copied!' : 'Copy JSON'}</span>
                </button>
              </div>

              <div className="rounded-xl overflow-hidden border border-stone-700 bg-stone-950 p-4 font-mono text-xs text-amber-200/90 leading-relaxed max-h-[450px] overflow-y-auto">
                <pre>
                  {JSON.stringify(
                    {
                      model: draftModel,
                      contents: {
                        parts: [{ text: draftCompiledPrompt }]
                      },
                      config: {
                        imageConfig: {
                          aspectRatio: "1:1",
                          imageSize: draftResolution
                        }
                      },
                      meta: {
                        itemType: activeItem.type,
                        id: activeItem.id,
                        category: draftCategory,
                        motif: draftMotif,
                        theme: context?.theme,
                        style: context?.style
                      }
                    },
                    null,
                    2
                  )}
                </pre>
              </div>
            </div>
          )}

          {/* TAB 3: ALL REQUESTS OVERVIEW */}
          {activeTab === 'all_overview' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-stone-100">
                    Collection Requests Overview ({allItems.length})
                  </h3>
                  <p className="text-stone-400 text-xs">
                    Complete list of compiled prompts for each motif and pattern in the set.
                  </p>
                </div>

                {onGenerateFullCollection && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onGenerateFullCollection();
                    }}
                    className="px-3.5 py-1.5 bg-amber-500 hover:bg-amber-400 text-stone-950 rounded-xl font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-md"
                  >
                    <Play size={13} className="fill-stone-950" />
                    <span>Generate Full Collection</span>
                  </button>
                )}
              </div>

              <div className="space-y-3">
                {filteredItems.map((item, idx) => {
                  const itemCompiledPrompt = item.customCompiledPrompt || (
                    context ? buildCompiledPatternPrompt(
                      context,
                      item.category,
                      item.suggestedMotif,
                      undefined,
                      item.description,
                      config.outputType || 'pattern',
                      config.includeCharacters !== false,
                      config.patternFormat || 'tile'
                    ) : item.description
                  );

                  return (
                    <div
                      key={`${item.type}-${item.id}-${item.index}`}
                      className={`p-4 bg-stone-950 border rounded-xl space-y-2.5 transition-all ${
                        item.customCompiledPrompt ? 'border-amber-500/60 shadow-xs' : 'border-stone-800 hover:border-stone-700'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="w-6 h-6 rounded-lg bg-amber-500/20 text-amber-300 font-mono font-bold flex items-center justify-center text-xs">
                            {item.index}
                          </span>
                          <span className="px-2 py-0.5 bg-stone-900 border border-stone-700 text-stone-300 rounded text-[10px] font-mono uppercase">
                            {item.category}
                          </span>
                          <span className="font-bold text-stone-200">
                            {item.suggestedMotif || item.label}
                          </span>
                          <span className="text-[10px] text-stone-500 font-mono">
                            ({item.type === 'motif' ? 'Story Motif' : 'Pattern'})
                          </span>
                          {item.customCompiledPrompt && (
                            <span className="px-2 py-0.5 bg-amber-950 border border-amber-700 text-amber-300 rounded text-[10px] font-bold">
                              Manually Edited
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(itemCompiledPrompt);
                              alert('Prompt copied to clipboard!');
                            }}
                            className="px-2.5 py-1 bg-stone-900 hover:bg-stone-800 border border-stone-700 text-stone-300 rounded-lg text-xs font-bold transition-colors flex items-center gap-1 cursor-pointer"
                          >
                            <Copy size={12} />
                            <span>Copy</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setSelectedItemId(item.id);
                              setActiveTab('editor');
                            }}
                            className="px-2.5 py-1 bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 rounded-lg text-xs font-bold transition-colors flex items-center gap-1 cursor-pointer"
                          >
                            <span>Edit Request</span>
                            <ChevronRight size={13} />
                          </button>
                        </div>
                      </div>

                      <div className="p-2.5 bg-stone-900/90 border border-stone-850 rounded-lg font-mono text-[11px] text-stone-300 leading-relaxed max-h-36 overflow-y-auto whitespace-pre-wrap">
                        {itemCompiledPrompt}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

        </div>

        {/* Footer Bar */}
        <div className="px-5 py-3.5 bg-stone-950 border-t border-stone-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2">
            {isSavedNotice && (
              <span className="text-xs text-emerald-400 font-bold flex items-center gap-1.5 animate-in fade-in">
                <CheckCircle2 size={14} />
                Changes saved!
              </span>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-xl text-xs font-bold text-stone-400 hover:text-stone-200 hover:bg-stone-850 transition-colors cursor-pointer"
            >
              Close
            </button>

            {activeTab === 'editor' && activeItem && (
              <>
                <button
                  type="button"
                  onClick={handleSaveDraft}
                  className="px-4 py-2 bg-stone-800 hover:bg-stone-700 text-stone-200 rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer"
                  title="Save changes to motif"
                >
                  <Save size={13} />
                  <span>Save to Plan</span>
                </button>

                {currentImageUrl && onSwitchToStudio && (
                  <button
                    type="button"
                    onClick={() => {
                      if (matchingPattern && onSelectPattern) {
                        onSelectPattern(matchingPattern);
                      }
                      onClose();
                      onSwitchToStudio();
                    }}
                    className="px-4 py-2 bg-stone-850 hover:bg-stone-800 text-amber-300 border border-amber-500/40 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer font-sans"
                    title="Go to Pattern Studio"
                  >
                    <ArrowRight size={13} />
                    <span>To Studio</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleGenerateNow}
                  disabled={isGeneratingItem}
                  className="px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-stone-950 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-md shadow-amber-500/20 disabled:opacity-50 cursor-pointer font-sans"
                  title="Run image generation in Gemini AI"
                >
                  {isGeneratingItem ? (
                    <Loader2 size={13} className="animate-spin" />
                  ) : (
                    <Sparkles size={13} className="text-stone-950 fill-stone-950" />
                  )}
                  <span>
                    {isGeneratingItem
                      ? 'Generating image...'
                      : (currentImageUrl ? 'Regenerate Image' : 'Generate Image')}
                  </span>
                </button>
              </>
            )}
          </div>
        </div>

      </div>

      {/* Fullscreen Lightbox Modal */}
      {fullscreenImageUrl && (
        <div 
          className="fixed inset-0 z-70 bg-stone-950/95 flex flex-col items-center justify-center p-4 backdrop-blur-md animate-in fade-in"
          onClick={() => setFullscreenImageUrl(null)}
        >
          <div className="max-w-3xl max-h-[88vh] relative flex flex-col items-center gap-3" onClick={e => e.stopPropagation()}>
            <div className="w-full flex items-center justify-between text-stone-200 pb-1">
              <span className="font-bold text-sm">{draftMotif || 'Image Preview'}</span>
              <button 
                type="button"
                onClick={() => setFullscreenImageUrl(null)} 
                className="p-1.5 bg-stone-800 hover:bg-stone-700 rounded-lg text-stone-300 hover:text-white cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
            <img 
              src={fullscreenImageUrl} 
              alt="Preview" 
              className="max-h-[75vh] max-w-full rounded-2xl border-2 border-amber-500/40 shadow-2xl object-contain bg-stone-900" 
            />
            <div className="flex items-center gap-3 pt-1">
              <a 
                href={fullscreenImageUrl} 
                download="quiltflow-pattern.png" 
                className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-xs rounded-xl flex items-center gap-1.5 shadow-md cursor-pointer"
              >
                <Download size={13} />
                <span>Download Original</span>
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
