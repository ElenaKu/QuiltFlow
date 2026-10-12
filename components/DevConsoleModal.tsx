import React, { useState, useEffect, useMemo } from 'react';
import { 
  X, 
  Code, 
  Terminal, 
  Sliders, 
  Clock, 
  Check, 
  AlertCircle, 
  Copy, 
  Trash2, 
  Play, 
  Loader2, 
  ExternalLink, 
  Sparkles,
  Cpu,
  RefreshCw,
  Eye,
  CheckCircle2,
  FileText,
  Layers,
  Save,
  RotateCcw,
  Search,
  Filter,
  ArrowRight,
  Maximize2
} from 'lucide-react';
import { 
  DevModeSettings, 
  DevModeRequestLog, 
  OutputResolution, 
  PatternPlan, 
  FabricPattern, 
  CollectionContext, 
  CollectionConfig, 
  FabricCategory 
} from '../types';
import { devModeService } from '../services/devModeService';
import { generatePattern, buildCompiledPatternPrompt } from '../services/geminiService';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onOpenMotifPromptModal?: (type?: 'motif' | 'pattern', id?: string) => void;
  plannedPlans?: PatternPlan[];
  patterns?: FabricPattern[];
  context?: CollectionContext | null;
  config?: CollectionConfig;
  onUpdatePlan?: (updatedPlan: PatternPlan) => void;
  onUpdatePattern?: (updatedPattern: FabricPattern) => void;
  onGenerateSingleFromModal?: (item: {
    type: 'motif' | 'pattern';
    id: string;
    prompt: string;
    category: FabricCategory;
    motif: string;
    model?: string;
    resolution?: OutputResolution;
  }) => Promise<string | void>;
  onSelectPattern?: (pattern: FabricPattern) => void;
  onSwitchToStudio?: () => void;
}

export const DevConsoleModal: React.FC<Props> = ({ 
  isOpen, 
  onClose, 
  onOpenMotifPromptModal,
  plannedPlans = [],
  patterns = [],
  context = null,
  config,
  onUpdatePlan,
  onUpdatePattern,
  onGenerateSingleFromModal,
  onSelectPattern,
  onSwitchToStudio
}) => {
  const [settings, setSettings] = useState<DevModeSettings>(() => devModeService.getSettings());
  const [history, setHistory] = useState<DevModeRequestLog[]>(() => devModeService.getHistory());
  const [activeTab, setActiveTab] = useState<'settings' | 'motifs_prompts' | 'history' | 'tester'>('motifs_prompts');
  const [selectedLog, setSelectedLog] = useState<DevModeRequestLog | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Filter and search for Motifs & Prompts tab
  const [promptsFilter, setPromptsFilter] = useState<'all' | 'motifs' | 'patterns'>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [draftPrompts, setDraftPrompts] = useState<Record<string, string>>({});
  const [savedSuccessId, setSavedSuccessId] = useState<string | null>(null);
  const [generatingItemId, setGeneratingItemId] = useState<string | null>(null);
  const [justGeneratedMap, setJustGeneratedMap] = useState<Record<string, string>>({});
  const [fullscreenPreviewUrl, setFullscreenPreviewUrl] = useState<string | null>(null);

  // Playground / Tester states
  const [testPrompt, setTestPrompt] = useState<string>(
    'A magnificent seamless repeating fabric tile featuring ornate golden Victorian keys and midnight blue botanical jasmine vines. Masterclass textile print, hyper-detailed, clean flat background.'
  );
  const [testModel, setTestModel] = useState<string>('gemini-nano-banana-2.1');
  const [testResolution, setTestResolution] = useState<OutputResolution>('2K');
  const [isTesting, setIsTesting] = useState<boolean>(false);
  const [testResultUrl, setTestResultUrl] = useState<string | null>(null);
  const [testError, setTestError] = useState<string | null>(null);

  useEffect(() => {
    const unsubSettings = devModeService.subscribeSettings(setSettings);
    const unsubHistory = devModeService.subscribeHistory(setHistory);
    return () => {
      unsubSettings();
      unsubHistory();
    };
  }, []);

  // Compute all suggested requests that will be sent to the AI
  const allSuggestedRequests = useMemo(() => {
    const list: Array<{
      type: 'motif' | 'pattern';
      id: string;
      index: number;
      title: string;
      category: FabricCategory;
      motif: string;
      description: string;
      defaultPrompt: string;
      prompt: string;
      customPrompt?: string;
      model: string;
      resolution: OutputResolution;
      isModified: boolean;
      url?: string;
    }> = [];

    // Motifs (planned pattern blueprints before generation)
    plannedPlans.forEach((plan, idx) => {
      const defaultCompiled = context ? buildCompiledPatternPrompt(
        context,
        plan.category,
        plan.suggestedMotif,
        undefined,
        plan.description,
        config?.outputType || 'pattern',
        config?.includeCharacters !== false,
        config?.patternFormat || 'tile'
      ) : plan.description;

      const activePrompt = plan.customCompiledPrompt || defaultCompiled;
      const matchingPattern = patterns.find(p => p.id === plan.id || p.name === plan.suggestedMotif || p.customCompiledPrompt === activePrompt);

      list.push({
        type: 'motif',
        id: plan.id,
        index: idx + 1,
        title: `Motif ${idx + 1}: ${plan.suggestedMotif || plan.category}`,
        category: plan.category,
        motif: plan.suggestedMotif,
        description: plan.description,
        defaultPrompt: defaultCompiled,
        prompt: activePrompt,
        customPrompt: plan.customCompiledPrompt,
        model: plan.targetModel || 'gemini-3-pro-image',
        resolution: plan.resolution || config?.resolution || '2K',
        isModified: Boolean(plan.customCompiledPrompt),
        url: matchingPattern?.url
      });
    });

    // Generated patterns
    patterns.forEach((pat, idx) => {
      const defaultCompiled = pat.prompt;
      const activePrompt = pat.customCompiledPrompt || pat.prompt;

      list.push({
        type: 'pattern',
        id: pat.id,
        index: idx + 1,
        title: `Pattern ${idx + 1}: ${pat.name || pat.category}`,
        category: pat.category,
        motif: pat.name || pat.category,
        description: pat.prompt,
        defaultPrompt: defaultCompiled,
        prompt: activePrompt,
        customPrompt: pat.customCompiledPrompt,
        model: 'gemini-3-pro-image',
        resolution: pat.resolution || config?.resolution || '2K',
        isModified: Boolean(pat.customCompiledPrompt && pat.customCompiledPrompt !== pat.prompt),
        url: pat.url
      });
    });

    return list;
  }, [plannedPlans, patterns, context, config]);

  // Sync draft prompts when allSuggestedRequests changes
  useEffect(() => {
    setDraftPrompts(prev => {
      const updated = { ...prev };
      allSuggestedRequests.forEach(item => {
        if (updated[item.id] === undefined) {
          updated[item.id] = item.prompt;
        }
      });
      return updated;
    });
  }, [allSuggestedRequests]);

  // Filtered requests list
  const filteredRequests = useMemo(() => {
    return allSuggestedRequests.filter(item => {
      if (promptsFilter === 'motifs' && item.type !== 'motif') return false;
      if (promptsFilter === 'patterns' && item.type !== 'pattern') return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const text = `${item.title} ${item.category} ${item.prompt}`.toLowerCase();
        if (!text.includes(q)) return false;
      }
      return true;
    });
  }, [allSuggestedRequests, promptsFilter, searchQuery]);

  const handleToggleDevMode = (enabled: boolean) => {
    devModeService.updateSettings({ isEnabled: enabled });
  };

  const handleToggleIntercept = (intercept: boolean) => {
    devModeService.updateSettings({ interceptRequests: intercept });
  };

  const handleModelOverrideChange = (model: string) => {
    devModeService.updateSettings({ modelOverride: model || undefined });
  };

  const handleResolutionOverrideChange = (res: string) => {
    devModeService.updateSettings({ 
      resolutionOverride: res ? (res as OutputResolution) : undefined 
    });
  };

  const handleAppendCustomPromptChange = (val: string) => {
    devModeService.updateSettings({ appendCustomPrompt: val || undefined });
  };

  const handleClearHistory = () => {
    if (confirm('Clear all request history in Developer Mode?')) {
      devModeService.clearHistory();
      setSelectedLog(null);
    }
  };

  const handleCopyText = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleDraftChange = (id: string, value: string) => {
    setDraftPrompts(prev => ({ ...prev, [id]: value }));
  };

  const handleSaveItemPrompt = (id: string) => {
    const item = allSuggestedRequests.find(it => it.id === id);
    if (!item) return;
    const newPrompt = (draftPrompts[id] ?? item.prompt).trim();

    if (item.type === 'motif' && onUpdatePlan) {
      const existingPlan = plannedPlans.find(p => p.id === id);
      if (existingPlan) {
        onUpdatePlan({
          ...existingPlan,
          customCompiledPrompt: newPrompt
        });
      }
    } else if (item.type === 'pattern' && onUpdatePattern) {
      const existingPattern = patterns.find(p => p.id === id);
      if (existingPattern) {
        onUpdatePattern({
          ...existingPattern,
          customCompiledPrompt: newPrompt
        });
      }
    }

    setSavedSuccessId(id);
    setTimeout(() => setSavedSuccessId(null), 2500);
  };

  const handleResetItemPrompt = (id: string) => {
    const item = allSuggestedRequests.find(it => it.id === id);
    if (!item) return;

    setDraftPrompts(prev => ({ ...prev, [id]: item.defaultPrompt }));

    if (item.type === 'motif' && onUpdatePlan) {
      const existingPlan = plannedPlans.find(p => p.id === id);
      if (existingPlan) {
        onUpdatePlan({
          ...existingPlan,
          customCompiledPrompt: undefined
        });
      }
    } else if (item.type === 'pattern' && onUpdatePattern) {
      const existingPattern = patterns.find(p => p.id === id);
      if (existingPattern) {
        onUpdatePattern({
          ...existingPattern,
          customCompiledPrompt: undefined
        });
      }
    }

    setSavedSuccessId(id);
    setTimeout(() => setSavedSuccessId(null), 2000);
  };

  const handleAppendSnippetToItem = (id: string, snippet: string) => {
    const current = draftPrompts[id] || '';
    handleDraftChange(id, `${current.trim()}\n- ${snippet}`);
  };

  const handleRunItemDirectly = async (item: typeof allSuggestedRequests[0]) => {
    if (!onGenerateSingleFromModal) return;
    const promptToSend = (draftPrompts[item.id] ?? item.prompt).trim();
    setGeneratingItemId(item.id);

    try {
      // Save draft first
      handleSaveItemPrompt(item.id);

      const generatedUrl = await onGenerateSingleFromModal({
        type: item.type,
        id: item.id,
        prompt: promptToSend,
        category: item.category,
        motif: item.motif,
        model: item.model,
        resolution: item.resolution,
        skipIntercept: true
      });

      if (generatedUrl) {
        setJustGeneratedMap(prev => ({ ...prev, [item.id]: generatedUrl }));
      }
    } catch (e: any) {
      if (e?.name !== 'DevModeSkipError' && e?.name !== 'DevModeCancelledError') {
        alert(`Generation error: ${e.message || String(e)}`);
      }
    } finally {
      setGeneratingItemId(null);
    }
  };

  const handleRunTest = async () => {
    if (!testPrompt.trim()) return;
    setIsTesting(true);
    setTestError(null);
    setTestResultUrl(null);
    try {
      const dummyContext = {
        style: 'Artisan Textile',
        theme: 'Developer Test',
        harmonyExplanation: 'Custom Test',
        palette: {
          mainColors: [{ hex: '#1e293b', name: 'Navy', description: 'Deep blue' }],
          supportingColors: [{ hex: '#f59e0b', name: 'Amber', description: 'Gold' }],
          softVersion: ['#1e293b', '#f59e0b'],
          boldVersion: ['#0f172a', '#d97706']
        }
      };

      const url = await generatePattern(
        dummyContext as any,
        'Hero Print' as any,
        'Direct Developer Test',
        testResolution,
        ['#1e293b', '#f59e0b'],
        testPrompt,
        'pattern',
        true,
        'tile',
        true,
        testModel,
        true // skipIntercept so direct developer tests run immediately without second modal
      );
      setTestResultUrl(url);
    } catch (e: any) {
      if (e?.name !== 'DevModeSkipError' && e?.name !== 'DevModeCancelledError') {
        setTestError(e.message || String(e));
      }
    } finally {
      setIsTesting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-60 bg-stone-950/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overflow-y-auto animate-in fade-in duration-200">
      <div className="bg-stone-900 border border-stone-800 rounded-2xl w-full max-w-5xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden text-stone-100">
        
        {/* Header */}
        <div className="px-5 py-4 bg-stone-950 border-b border-stone-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className={`p-2 rounded-xl border ${settings.isEnabled ? 'bg-amber-500/15 border-amber-500/30 text-amber-400' : 'bg-stone-800 border-stone-700 text-stone-400'}`}>
              <Terminal size={20} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-stone-100">
                  Developer Console
                </h2>
                <button
                  type="button"
                  onClick={() => handleToggleDevMode(!settings.isEnabled)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold tracking-wider uppercase border transition-all cursor-pointer flex items-center gap-1.5 ${
                    settings.isEnabled 
                      ? 'bg-emerald-950/80 border-emerald-600 text-emerald-300 hover:bg-red-950/80 hover:border-red-600 hover:text-red-300'
                      : 'bg-stone-800 border-stone-600 text-stone-300 hover:bg-emerald-950/80 hover:border-emerald-600 hover:text-emerald-300'
                  }`}
                  title={settings.isEnabled ? "Click to TURN OFF Developer Mode" : "Click to TURN ON Developer Mode"}
                >
                  <span className={`w-2 h-2 rounded-full ${settings.isEnabled ? 'bg-emerald-400 animate-pulse' : 'bg-stone-500'}`} />
                  <span>{settings.isEnabled ? 'Dev Mode: ON (Click to disable)' : 'Dev Mode: OFF (Click to enable)'}</span>
                </button>
              </div>
              <p className="text-xs text-stone-400">
                Full AI request control: view motif & pattern prompts, edit, intercept, and review history
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {onOpenMotifPromptModal && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenMotifPromptModal(promptsFilter === 'patterns' ? 'pattern' : 'motif');
                }}
                className="px-3 py-1.5 bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                title="Open detailed full-screen motif & pattern inspector"
              >
                <Maximize2 size={13} />
                <span className="hidden sm:inline">Fullscreen Inspector</span>
              </button>
            )}

            <button
              onClick={onClose}
              className="p-1.5 text-stone-400 hover:text-stone-200 hover:bg-stone-800 rounded-lg transition-colors cursor-pointer"
              title="Close console"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="px-5 py-2.5 bg-stone-900/90 border-b border-stone-800 flex items-center gap-2 text-xs shrink-0 overflow-x-auto">
          <button
            onClick={() => setActiveTab('motifs_prompts')}
            className={`px-3 py-1.5 rounded-xl font-bold transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              activeTab === 'motifs_prompts'
                ? 'bg-amber-500 text-stone-950 shadow-xs'
                : 'text-stone-400 hover:text-stone-200 hover:bg-stone-800'
            }`}
          >
            <Sparkles size={13} />
            <span>Motifs & AI Prompts</span>
            <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
              activeTab === 'motifs_prompts' ? 'bg-stone-950 text-amber-400' : 'bg-stone-800 text-stone-300'
            }`}>
              {allSuggestedRequests.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('settings')}
            className={`px-3 py-1.5 rounded-xl font-bold transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              activeTab === 'settings'
                ? 'bg-amber-500 text-stone-950 shadow-xs'
                : 'text-stone-400 hover:text-stone-200 hover:bg-stone-800'
            }`}
          >
            <Sliders size={13} />
            <span>Interceptor Settings</span>
          </button>

          <button
            onClick={() => setActiveTab('history')}
            className={`px-3 py-1.5 rounded-xl font-bold transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              activeTab === 'history'
                ? 'bg-amber-500 text-stone-950 shadow-xs'
                : 'text-stone-400 hover:text-stone-200 hover:bg-stone-800'
            }`}
          >
            <Clock size={13} />
            <span>Request History ({history.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('tester')}
            className={`px-3 py-1.5 rounded-xl font-bold transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              activeTab === 'tester'
                ? 'bg-amber-500 text-stone-950 shadow-xs'
                : 'text-stone-400 hover:text-stone-200 hover:bg-stone-800'
            }`}
          >
            <Play size={13} />
            <span>Prompt Playground</span>
          </button>
        </div>

        {/* Content Body */}
        <div className="p-5 overflow-y-auto flex-1 text-xs">
          
          {/* TAB: MOTIFS & PATTERN PROMPTS */}
          {activeTab === 'motifs_prompts' && (
            <div className="space-y-4">
              {/* Top Banner and Quick Open Controls */}
              <div className="p-4 bg-gradient-to-r from-stone-950 via-stone-900 to-amber-950/30 border border-stone-800 rounded-xl flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-stone-100 flex items-center gap-2">
                    <Sparkles size={16} className="text-amber-400" />
                    <span>Suggested AI Requests</span>
                  </h3>
                  <p className="text-stone-400 text-xs mt-1 max-w-2xl leading-relaxed">
                    Exact request prompt that will be sent to Gemini for collection or single pattern generation. You can edit any prompt directly here or run it individually.
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {onOpenMotifPromptModal && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenMotifPromptModal('motif');
                        }}
                        className="px-3 py-1.5 bg-stone-800 hover:bg-stone-700 text-stone-200 border border-stone-700 rounded-xl font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                        title="Open all story motifs in inspector"
                      >
                        <Layers size={13} className="text-amber-400" />
                        <span>Motifs ({plannedPlans.length})</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenMotifPromptModal('pattern');
                        }}
                        className="px-3 py-1.5 bg-stone-800 hover:bg-stone-700 text-stone-200 border border-stone-700 rounded-xl font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                        title="Open generated patterns in inspector"
                      >
                        <FileText size={13} className="text-amber-400" />
                        <span>Patterns ({patterns.length})</span>
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Filters & Search Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-2.5 bg-stone-950/60 p-2.5 rounded-xl border border-stone-800">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPromptsFilter('all')}
                    className={`px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer ${
                      promptsFilter === 'all'
                        ? 'bg-amber-500 text-stone-950 shadow-2xs'
                        : 'text-stone-400 hover:text-stone-200 hover:bg-stone-850'
                    }`}
                  >
                    All ({allSuggestedRequests.length})
                  </button>

                  <button
                    type="button"
                    onClick={() => setPromptsFilter('motifs')}
                    className={`px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer ${
                      promptsFilter === 'motifs'
                        ? 'bg-amber-500 text-stone-950 shadow-2xs'
                        : 'text-stone-400 hover:text-stone-200 hover:bg-stone-850'
                    }`}
                  >
                    Story Motifs ({plannedPlans.length})
                  </button>

                  <button
                    type="button"
                    onClick={() => setPromptsFilter('patterns')}
                    className={`px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer ${
                      promptsFilter === 'patterns'
                        ? 'bg-amber-500 text-stone-950 shadow-2xs'
                        : 'text-stone-400 hover:text-stone-200 hover:bg-stone-850'
                    }`}
                  >
                    Patterns ({patterns.length})
                  </button>
                </div>

                <div className="relative min-w-[200px]">
                  <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-stone-500" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search category, motif or prompt text..."
                    className="w-full bg-stone-900 border border-stone-800 rounded-lg pl-8 pr-3 py-1 text-xs text-stone-200 placeholder-stone-500 focus:outline-hidden focus:border-amber-400"
                  />
                </div>
              </div>

              {/* List of Suggested AI Requests */}
              {filteredRequests.length === 0 ? (
                <div className="p-8 text-center text-stone-500 bg-stone-950/40 rounded-xl border border-dashed border-stone-800">
                  {searchQuery ? 'No matching prompts found.' : 'Prompt list is empty. Set a theme or upload reference image.'}
                </div>
              ) : (
                <div className="space-y-4">
                  {filteredRequests.map((item) => {
                    const currentPrompt = draftPrompts[item.id] ?? item.prompt;
                    const isDraftDirty = currentPrompt !== item.prompt;
                    const isSaved = savedSuccessId === item.id;
                    const isGenerating = generatingItemId === item.id;
                    const cardImageUrl = justGeneratedMap[item.id] || item.url;

                    return (
                      <div 
                        key={`${item.type}-${item.id}-${item.index}`}
                        className={`p-4 bg-stone-950 border rounded-xl space-y-3 transition-all ${
                          item.isModified || isDraftDirty 
                            ? 'border-amber-500/60 shadow-xs bg-stone-950/90' 
                            : 'border-stone-800 hover:border-stone-700'
                        }`}
                      >
                        {/* Item Header */}
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="w-5 h-5 rounded-md bg-stone-800 text-stone-300 font-mono font-bold flex items-center justify-center text-[11px]">
                              {item.index}
                            </span>
                            <span className="px-2 py-0.5 bg-amber-500/15 border border-amber-500/30 text-amber-300 rounded text-[10px] font-mono uppercase font-bold">
                              {item.category}
                            </span>
                            <span className="font-bold text-stone-100 text-sm">
                              {item.motif || item.title}
                            </span>
                            <span className={`px-2 py-0.5 rounded text-[10px] font-mono border ${
                              item.type === 'motif' 
                                ? 'bg-sky-950/50 border-sky-800/60 text-sky-300' 
                                : 'bg-emerald-950/50 border-emerald-800/60 text-emerald-300'
                            }`}>
                              {item.type === 'motif' ? 'Story Motif (Blueprint)' : 'Generated Pattern'}
                            </span>
                            {(item.isModified || isDraftDirty) && (
                              <span className="px-2 py-0.5 bg-amber-950 border border-amber-700 text-amber-300 rounded text-[10px] font-bold">
                                {isDraftDirty ? 'Unsaved edits' : 'Prompt modified'}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-2">
                            <span className="text-[10px] font-mono text-stone-400">
                              {item.model} • {item.resolution}
                            </span>

                            {onOpenMotifPromptModal && (
                              <button
                                type="button"
                                onClick={() => {
                                  onClose();
                                  onOpenMotifPromptModal(item.type, item.id);
                                }}
                                className="px-2 py-1 bg-stone-900 hover:bg-stone-800 border border-stone-700 hover:border-amber-400 text-stone-300 rounded text-[11px] font-bold transition-colors flex items-center gap-1 cursor-pointer"
                                title="Open in dedicated editor page"
                              >
                                <span>Open in Editor</span>
                                <ArrowRight size={11} />
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Generated Image Preview Banner if exists */}
                        {cardImageUrl && (
                          <div className="p-3 bg-stone-900/90 rounded-xl border border-stone-800 flex flex-wrap items-center justify-between gap-3">
                            <div className="flex items-center gap-3">
                              <img
                                src={cardImageUrl}
                                alt={item.motif || item.title}
                                className="w-14 h-14 rounded-lg object-cover border-2 border-amber-500/50 shadow-md cursor-pointer hover:scale-105 transition-transform bg-stone-950"
                                onClick={() => setFullscreenPreviewUrl(cardImageUrl)}
                              />
                              <div>
                                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 inline-flex items-center gap-1">
                                  <CheckCircle2 size={10} />
                                  Image Created
                                </span>
                                <p className="text-xs text-stone-200 font-bold mt-0.5">
                                  {item.motif || item.title}
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setFullscreenPreviewUrl(cardImageUrl)}
                                className="px-2.5 py-1.5 bg-stone-800 hover:bg-stone-750 text-stone-200 border border-stone-700 rounded-lg text-xs font-bold transition-colors flex items-center gap-1 cursor-pointer"
                              >
                                <Maximize2 size={12} />
                                <span>View</span>
                              </button>
                            </div>
                          </div>
                        )}

                        {/* Editable AI Prompt Textarea */}
                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <label className="text-[11px] font-bold text-stone-400 uppercase tracking-wider flex items-center gap-1.5">
                              <Code size={13} className="text-amber-400" />
                              <span>Prompt to send to AI model:</span>
                            </label>
                            <span className="text-[10px] font-mono text-stone-500">
                              {currentPrompt.length} chars • ~{Math.ceil(currentPrompt.length / 4)} tokens
                            </span>
                          </div>

                          <textarea
                            value={currentPrompt}
                            onChange={(e) => handleDraftChange(item.id, e.target.value)}
                            rows={5}
                            className="w-full bg-stone-900/90 border border-stone-700/80 rounded-lg p-3 text-stone-200 font-mono text-xs leading-relaxed focus:outline-hidden focus:border-amber-400 resize-y"
                            placeholder="Enter full prompt text to send to Gemini AI model..."
                          />
                        </div>

                        {/* Quick Snippets & Modifiers */}
                        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                          <span className="text-[10px] font-bold text-stone-500 uppercase mr-1">
                            Quick rules:
                          </span>
                          <button
                            type="button"
                            onClick={() => handleAppendSnippetToItem(item.id, "STRICT RULE: Seamless repeating pattern tile. Zero seam artifacts.")}
                            className="px-2 py-0.5 bg-stone-900 hover:bg-stone-800 border border-stone-800 text-[10px] text-stone-300 rounded-md transition-colors cursor-pointer"
                          >
                            + Seamless
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAppendSnippetToItem(item.id, "STRICT RULE: Clean solid flat background without textures or dirt.")}
                            className="px-2 py-0.5 bg-stone-900 hover:bg-stone-800 border border-stone-800 text-[10px] text-stone-300 rounded-md transition-colors cursor-pointer"
                          >
                            + Clean BG
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAppendSnippetToItem(item.id, "STRICT RULE: Absolutely no characters, no human figures, no animals.")}
                            className="px-2 py-0.5 bg-stone-900 hover:bg-stone-800 border border-stone-800 text-[10px] text-stone-300 rounded-md transition-colors cursor-pointer"
                          >
                            + No Characters
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAppendSnippetToItem(item.id, "Masterclass textile print, hyper-detailed contours, ultra crisp lines.")}
                            className="px-2 py-0.5 bg-stone-900 hover:bg-stone-800 border border-stone-800 text-[10px] text-stone-300 rounded-md transition-colors cursor-pointer"
                          >
                            + Ultra Detail
                          </button>
                        </div>

                        {/* Card Bottom Actions */}
                        <div className="pt-2 border-t border-stone-850 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleCopyText(item.id, currentPrompt)}
                              className="px-2.5 py-1 bg-stone-900 hover:bg-stone-850 text-stone-300 border border-stone-800 rounded-lg text-xs font-bold transition-colors flex items-center gap-1 cursor-pointer"
                            >
                              {copiedId === item.id ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                              <span>{copiedId === item.id ? 'Copied!' : 'Copy'}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                const payload = {
                                  model: item.model,
                                  type: item.type,
                                  category: item.category,
                                  motif: item.motif,
                                  prompt: currentPrompt,
                                  imageConfig: {
                                    aspectRatio: "1:1",
                                    imageSize: item.resolution
                                  }
                                };
                                handleCopyText(`json-${item.id}`, JSON.stringify(payload, null, 2));
                              }}
                              className="px-2.5 py-1 bg-stone-900 hover:bg-stone-850 text-stone-300 border border-stone-800 rounded-lg text-xs font-bold transition-colors flex items-center gap-1 cursor-pointer"
                            >
                              {copiedId === `json-${item.id}` ? <Check size={12} className="text-emerald-400" /> : <Code size={12} />}
                              <span>{copiedId === `json-${item.id}` ? 'JSON Copied!' : 'JSON SDK'}</span>
                            </button>

                            {(item.isModified || isDraftDirty) && (
                              <button
                                type="button"
                                onClick={() => handleResetItemPrompt(item.id)}
                                className="px-2 py-1 text-stone-400 hover:text-stone-200 text-xs font-bold transition-colors flex items-center gap-1 cursor-pointer"
                                title="Reset to initial automatically generated prompt"
                              >
                                <RotateCcw size={12} />
                                <span>Reset to Default</span>
                              </button>
                            )}
                          </div>

                          <div className="flex items-center gap-2">
                            {isSaved && (
                              <span className="text-xs text-emerald-400 font-bold flex items-center gap-1 animate-in fade-in">
                                <CheckCircle2 size={13} />
                                Prompt Updated!
                              </span>
                            )}

                            <button
                              type="button"
                              onClick={() => handleSaveItemPrompt(item.id)}
                              className="px-3 py-1.5 bg-stone-800 hover:bg-stone-700 text-stone-100 rounded-lg text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer border border-stone-700 hover:border-amber-400"
                            >
                              <Save size={12} />
                              <span>Save to Plan</span>
                            </button>

                            {onGenerateSingleFromModal && (
                              <button
                                type="button"
                                onClick={() => handleRunItemDirectly(item)}
                                disabled={isGenerating}
                                className="px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-stone-950 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 shadow-sm shadow-amber-500/20 disabled:opacity-50 cursor-pointer"
                              >
                                {isGenerating ? (
                                  <Loader2 size={12} className="animate-spin" />
                                ) : (
                                  <Play size={12} className="fill-stone-950" />
                                )}
                                <span>{isGenerating ? 'Generating...' : 'Run AI Request'}</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB: SETTINGS */}
          {activeTab === 'settings' && (
            <div className="space-y-5 max-w-2xl">
              {/* Highlight Card for Motifs and Pattern Prompts */}
              <div className="p-4 bg-gradient-to-r from-stone-950 to-amber-950/20 border border-amber-500/40 rounded-xl space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-amber-300 flex items-center gap-2">
                      <Sparkles size={16} />
                      <span>Story Motifs & AI Prompts</span>
                    </h3>
                    <p className="text-stone-400 text-xs mt-0.5">
                      Planned Motifs: <strong>{plannedPlans.length}</strong> • Created Patterns: <strong>{patterns.length}</strong>
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setActiveTab('motifs_prompts')}
                    className="px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-stone-950 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-xs"
                  >
                    <span>View All Requests</span>
                    <ArrowRight size={13} />
                  </button>
                </div>

                {onOpenMotifPromptModal && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 border-t border-stone-800/80">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenMotifPromptModal('motif');
                      }}
                      className="p-2.5 bg-stone-900 hover:bg-stone-850 border border-stone-800 hover:border-amber-500/50 rounded-lg text-left transition-all cursor-pointer group"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-stone-200 text-xs group-hover:text-amber-300">
                          Open Collection Motifs
                        </span>
                        <Layers size={13} className="text-stone-400 group-hover:text-amber-300" />
                      </div>
                      <p className="text-[11px] text-stone-500 mt-0.5">
                        Inspect & configure {plannedPlans.length} motif blueprints
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenMotifPromptModal('pattern');
                      }}
                      className="p-2.5 bg-stone-900 hover:bg-stone-850 border border-stone-800 hover:border-amber-500/50 rounded-lg text-left transition-all cursor-pointer group"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-stone-200 text-xs group-hover:text-amber-300">
                          Open Generated Patterns
                        </span>
                        <FileText size={13} className="text-stone-400 group-hover:text-amber-300" />
                      </div>
                      <p className="text-[11px] text-stone-500 mt-0.5">
                        Prompt inspector for {patterns.length} generated prints
                      </p>
                    </button>
                  </div>
                )}
              </div>

              {/* Primary Master Switch */}
              <div className="p-4 bg-stone-950 border border-stone-800 rounded-xl flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-stone-100 flex items-center gap-2">
                    <Code size={16} className="text-amber-400" />
                    <span>Developer Mode</span>
                  </h3>
                  <p className="text-stone-400 text-xs mt-0.5">
                    Enables live inspection, manual prompt editing, and AI request debugging.
                  </p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.isEnabled}
                    onChange={(e) => handleToggleDevMode(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-stone-800 peer-focus:outline-hidden rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-stone-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-amber-500"></div>
                </label>
              </div>

              {/* Intercept Switch */}
              <div className="p-4 bg-stone-950 border border-stone-800 rounded-xl flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-stone-100 flex items-center gap-2">
                    <Eye size={16} className="text-amber-400" />
                    <span>Live Request Interceptor</span>
                  </h3>
                  <p className="text-stone-400 text-xs mt-0.5">
                    Opens an inspector popup before sending requests to Gemini, allowing manual tweaking of prompts and JSON.
                  </p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.interceptRequests}
                    disabled={!settings.isEnabled}
                    onChange={(e) => handleToggleIntercept(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-stone-800 peer-focus:outline-hidden rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-stone-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-amber-500 peer-disabled:opacity-40"></div>
                </label>
              </div>

              {/* Overrides Section */}
              <div className="p-4 bg-stone-950 border border-stone-800 rounded-xl space-y-4">
                <h3 className="text-sm font-bold text-stone-100 flex items-center gap-2">
                  <Sliders size={16} className="text-amber-400" />
                  <span>Global Overrides</span>
                </h3>

                {/* Model Override */}
                <div>
                  <label className="block text-stone-400 font-bold mb-1">
                    Default Model Override
                  </label>
                  <select
                    value={settings.modelOverride || ''}
                    disabled={!settings.isEnabled}
                    onChange={(e) => handleModelOverrideChange(e.target.value)}
                    className="w-full bg-stone-900 border border-stone-700 rounded-lg px-3 py-2 text-stone-100 font-mono text-xs focus:outline-hidden focus:border-amber-400 disabled:opacity-40 cursor-pointer"
                  >
                    <option value="">No Override (Default: Gemini Nano Banana 2.1)</option>
                    <option value="gemini-nano-banana-2.1">gemini-nano-banana-2.1 (Flagship Seamless)</option>
                    <option value="gemini-3-pro-image">gemini-3-pro-image (High Quality)</option>
                    <option value="gemini-3.1-flash-image">gemini-3.1-flash-image (Fast & Crisp)</option>
                    <option value="gemini-3.1-flash-lite-image">gemini-3.1-flash-lite-image (Lite)</option>
                  </select>
                </div>

                {/* Resolution Override */}
                <div>
                  <label className="block text-stone-400 font-bold mb-1">
                    Resolution Override
                  </label>
                  <select
                    value={settings.resolutionOverride || ''}
                    disabled={!settings.isEnabled}
                    onChange={(e) => handleResolutionOverrideChange(e.target.value)}
                    className="w-full bg-stone-900 border border-stone-700 rounded-lg px-3 py-2 text-stone-100 font-mono text-xs focus:outline-hidden focus:border-amber-400 disabled:opacity-40 cursor-pointer"
                  >
                    <option value="">No Override (Use UI setting)</option>
                    <option value="1K">1K (1024x1024)</option>
                    <option value="2K">2K (2048x2048)</option>
                    <option value="4K">4K (4096x4096)</option>
                  </select>
                </div>

                {/* Append Prompt Rule */}
                <div>
                  <label className="block text-stone-400 font-bold mb-1">
                    Append system instructions to all prompts:
                  </label>
                  <textarea
                    value={settings.appendCustomPrompt || ''}
                    disabled={!settings.isEnabled}
                    onChange={(e) => handleAppendCustomPromptChange(e.target.value)}
                    placeholder="e.g. STRICT RULE: Never use watercolor splashes, only crisp clean screen printing contours."
                    className="w-full bg-stone-900 border border-stone-700 rounded-lg p-2.5 text-stone-100 font-mono text-xs focus:outline-hidden focus:border-amber-400 disabled:opacity-40 h-20 resize-none"
                  />
                  <p className="text-[11px] text-stone-500 mt-1">
                    This string will automatically be appended to the end of every image generation prompt.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* TAB: HISTORY */}
          {activeTab === 'history' && (
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <span className="text-stone-400">
                  Saved recent requests: <strong>{history.length}</strong>
                </span>
                {history.length > 0 && (
                  <button
                    onClick={handleClearHistory}
                    className="px-2.5 py-1 text-red-400 hover:text-red-300 hover:bg-red-950/40 border border-red-900/50 rounded-lg transition-colors flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 size={12} />
                    <span>Clear History</span>
                  </button>
                )}
              </div>

              {history.length === 0 ? (
                <div className="p-8 text-center text-stone-500 bg-stone-950/40 rounded-xl border border-dashed border-stone-800">
                  History is empty. Run a pattern generation or test in playground.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {/* List of Requests */}
                  <div className="space-y-2 max-h-[500px] overflow-y-auto pr-1">
                    {history.map((item) => (
                      <div
                        key={item.id}
                        onClick={() => setSelectedLog(item)}
                        className={`p-3 rounded-xl border transition-all cursor-pointer ${
                          selectedLog?.id === item.id
                            ? 'bg-amber-500/10 border-amber-500/60 shadow-xs'
                            : 'bg-stone-950 border-stone-800 hover:border-stone-700'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1.5">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase ${
                            item.status === 'success' 
                              ? 'bg-emerald-950 text-emerald-400 border border-emerald-800' 
                              : item.status === 'failed'
                                ? 'bg-red-950 text-red-400 border border-red-800'
                                : 'bg-stone-800 text-stone-400'
                          }`}>
                            {item.status}
                          </span>
                          <span className="text-[10px] text-stone-500 font-mono">
                            {new Date(item.timestamp).toLocaleTimeString()}
                          </span>
                        </div>

                        <div className="font-bold text-stone-200 text-xs truncate">
                          {item.request.title}
                        </div>
                        <div className="text-[11px] font-mono text-stone-400 mt-1 line-clamp-2">
                          {item.request.prompt}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Selected Log Inspector */}
                  <div className="p-4 bg-stone-950 border border-stone-800 rounded-xl max-h-[500px] overflow-y-auto space-y-3">
                    {selectedLog ? (
                      <>
                        <div className="flex items-center justify-between pb-2 border-b border-stone-800">
                          <div>
                            <h4 className="font-bold text-stone-100 text-xs">
                              {selectedLog.request.title}
                            </h4>
                            <span className="text-[10px] font-mono text-stone-500">
                              ID: {selectedLog.id} • {selectedLog.durationMs}ms
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleCopyText('log-json', JSON.stringify(selectedLog, null, 2))}
                            className="px-2 py-1 bg-stone-900 hover:bg-stone-800 text-stone-300 rounded border border-stone-700 text-[11px] flex items-center gap-1 cursor-pointer"
                          >
                            {copiedId === 'log-json' ? <Check size={11} className="text-emerald-400" /> : <Copy size={11} />}
                            <span>Copy JSON</span>
                          </button>
                        </div>

                        {selectedLog.resultUrl && (
                          <div>
                            <label className="text-[10px] font-bold text-stone-400 uppercase">
                              Generated Image:
                            </label>
                            <img 
                              src={selectedLog.resultUrl} 
                              alt="Result" 
                              className="mt-1 w-full max-h-48 object-contain rounded-lg border border-stone-800 bg-stone-900" 
                            />
                          </div>
                        )}

                        <div>
                          <label className="text-[10px] font-bold text-stone-400 uppercase">
                            Used Prompt:
                          </label>
                          <div className="mt-1 p-2 bg-stone-900 border border-stone-850 rounded font-mono text-[11px] text-stone-300 max-h-40 overflow-y-auto whitespace-pre-wrap">
                            {selectedLog.request.prompt}
                          </div>
                        </div>

                        <div>
                          <label className="text-[10px] font-bold text-stone-400 uppercase">
                            Model & Parameters:
                          </label>
                          <div className="mt-1 p-2 bg-stone-900 border border-stone-850 rounded font-mono text-[11px] text-stone-400 space-y-1">
                            <div>Model: <span className="text-amber-300">{selectedLog.request.model}</span></div>
                            <div>Resolution: <span className="text-amber-300">{selectedLog.request.imageConfig?.imageSize || '2K'}</span></div>
                            <div>Aspect Ratio: <span className="text-amber-300">{selectedLog.request.imageConfig?.aspectRatio || '1:1'}</span></div>
                          </div>
                        </div>

                        {selectedLog.error && (
                          <div>
                            <label className="text-[10px] font-bold text-red-400 uppercase">
                              Error:
                            </label>
                            <div className="mt-1 p-2 bg-red-950/40 border border-red-900/60 rounded font-mono text-[11px] text-red-300">
                              {selectedLog.error}
                            </div>
                          </div>
                        )}
                      </>
                    ) : (
                      <div className="p-8 text-center text-stone-500">
                        Select a request from the left list to view detailed logs
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB: TESTER (PLAYGROUND) */}
          {activeTab === 'tester' && (
            <div className="space-y-4 max-w-3xl">
              <div className="p-4 bg-stone-950 border border-stone-800 rounded-xl space-y-3">
                <h3 className="text-sm font-bold text-stone-100 flex items-center gap-2">
                  <Play size={16} className="text-amber-400" />
                  <span>Gemini Image API Playground</span>
                </h3>
                <p className="text-stone-400 text-xs">
                  Send prompt directly to Gemini to test model behavior and quality.
                </p>

                {/* Prompt Input */}
                <div>
                  <label className="block text-stone-400 font-bold mb-1">
                    Test Prompt:
                  </label>
                  <textarea
                    value={testPrompt}
                    onChange={(e) => setTestPrompt(e.target.value)}
                    rows={4}
                    className="w-full bg-stone-900 border border-stone-700 rounded-lg p-3 text-stone-100 font-mono text-xs focus:outline-hidden focus:border-amber-400"
                    placeholder="Describe image prompt..."
                  />
                </div>

                {/* Resolution & Model Selectors */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-stone-400 font-bold mb-1">Model:</label>
                    <select
                      value={testModel}
                      onChange={(e) => setTestModel(e.target.value)}
                      className="w-full bg-stone-900 border border-stone-700 rounded-lg px-3 py-2 text-stone-100 font-mono text-xs focus:outline-hidden focus:border-amber-400"
                    >
                      <option value="gemini-nano-banana-2.1">gemini-nano-banana-2.1 (Flagship Seamless)</option>
                      <option value="gemini-3-pro-image">gemini-3-pro-image (High Quality)</option>
                      <option value="gemini-3.1-flash-image">gemini-3.1-flash-image (Fast & Crisp)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-stone-400 font-bold mb-1">Resolution:</label>
                    <select
                      value={testResolution}
                      onChange={(e) => setTestResolution(e.target.value as OutputResolution)}
                      className="w-full bg-stone-900 border border-stone-700 rounded-lg px-3 py-2 text-stone-100 font-mono text-xs focus:outline-hidden focus:border-amber-400"
                    >
                      <option value="1K">1K (1024x1024)</option>
                      <option value="2K">2K (2048x2048)</option>
                      <option value="4K">4K (4096x4096)</option>
                    </select>
                  </div>
                </div>

                {/* Test Run Button */}
                <div className="flex items-center justify-between pt-2">
                  <span className="text-[11px] text-stone-500 font-mono">
                    {testPrompt.length} chars
                  </span>

                  <button
                    type="button"
                    onClick={handleRunTest}
                    disabled={isTesting || !testPrompt.trim()}
                    className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-stone-950 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-md shadow-amber-500/20 disabled:opacity-50 cursor-pointer"
                  >
                    {isTesting ? (
                      <Loader2 size={13} className="animate-spin" />
                    ) : (
                      <Play size={13} className="fill-stone-950" />
                    )}
                    <span>{isTesting ? 'Generating image...' : 'Run Test'}</span>
                  </button>
                </div>
              </div>

              {/* Test Error */}
              {testError && (
                <div className="p-4 bg-red-950/40 border border-red-900/60 rounded-xl text-red-300 text-xs flex items-center gap-2">
                  <AlertCircle size={16} className="text-red-400 shrink-0" />
                  <span>{testError}</span>
                </div>
              )}

              {/* Test Result Image */}
              {testResultUrl && (
                <div className="p-4 bg-stone-950 border border-stone-800 rounded-xl space-y-3 animate-in fade-in">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-emerald-400 flex items-center gap-1.5">
                      <CheckCircle2 size={14} />
                      Image generated successfully!
                    </span>
                    <a
                      href={testResultUrl}
                      download="quiltflow-dev-test.png"
                      className="px-2.5 py-1 bg-stone-800 hover:bg-stone-700 text-stone-200 rounded text-[11px] font-bold transition-colors cursor-pointer"
                    >
                      Download PNG
                    </a>
                  </div>

                  <div className="flex justify-center bg-stone-900 rounded-lg p-2 border border-stone-850">
                    <img 
                      src={testResultUrl} 
                      alt="Test Result" 
                      className="max-h-80 rounded shadow-md object-contain"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

        </div>

        {/* Footer Bar */}
        <div className="px-5 py-3 bg-stone-950 border-t border-stone-800 flex items-center justify-between text-xs text-stone-500 shrink-0">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
            <span>Developer Mode v2.1 Active</span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 bg-stone-800 hover:bg-stone-700 text-stone-200 rounded-lg font-bold transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>

      </div>
    </div>
  );
};
