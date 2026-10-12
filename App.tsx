
import React, { useState, useCallback, useEffect, useRef } from 'react';
import { ImagePlus, Download, Trash2, Scissors, Info, Sparkles, Loader2, Ruler, Key, ExternalLink, BookOpen, Droplets, RotateCcw, Lock, Unlock, AlertCircle, Maximize, MessageSquare, Wand2, Box, Save, Database, Check, Move, Crosshair, Grid, Eraser, Copy, Edit3, FileEdit, CheckCheck, FileJson, Square, LayoutGrid, Layers, Terminal, Code, X } from 'lucide-react';
import { FabricPattern, FabricCategory, CollectionConfig, CollectionContext, PatternPlan, SavedCollection, TrendInspiration, OutputResolution, SeamlessAnalysisResult, DevModeSettings } from './types';
import { analyzeReferenceImage, generatePattern, createContextFromText, generatePlannedPrompts, searchTrendInspiration, generateLineArtPattern, isCreditExhaustedError, generateFallbackContext } from './services/geminiService';
import { saveActiveSession, loadActiveSession, clearActiveSession, saveGalleryCollections, loadGalleryCollections } from './services/storageService';
import { generateOffsetImage } from './services/imageUtils';
import { devModeService, InterceptTicket, ActiveGenerationStatus } from './services/devModeService';
import ConfigPanel from './components/ConfigPanel';
import PatternCard from './components/PatternCard';
import GalleryOverlay from './components/GalleryOverlay';
import { SeamRepairModal } from './components/SeamRepairModal';
import { PromptExportModal } from './components/PromptExportModal';
import { SeamlessDetectorModal } from './components/SeamlessDetectorModal';
import { AiRequestInterceptorModal } from './components/AiRequestInterceptorModal';
import { DevConsoleModal } from './components/DevConsoleModal';
import { MotifPatternPromptModal } from './components/MotifPatternPromptModal';
import { buildPromptsExportData, getCategorySlug } from './services/promptExportService';
import ClassicView from './components/ClassicView';
import GenerationView from './components/GenerationView';
import PatternStudioView from './components/PatternStudioView';
import { SeamRepairWorkspace } from './components/SeamRepairWorkspace';
import { SeamlessQualityWorkspace } from './components/SeamlessQualityWorkspace';
import { PromptStudioWorkspace } from './components/PromptStudioWorkspace';
import JSZip from 'jszip';

declare global {
  interface AIStudio {
    hasSelectedApiKey: () => Promise<boolean>;
    openSelectKey: () => Promise<void>;
  }
  interface Window {
    aistudio?: AIStudio;
  }
}

const App: React.FC = () => {
  const [hasKey, setHasKey] = useState<boolean | null>(null);
  const [referenceImage, setReferenceImage] = useState<string | null>(null);
  const [context, setContext] = useState<CollectionContext | null>(null);
  const [patterns, setPatterns] = useState<FabricPattern[]>([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [genProgress, setGenProgress] = useState(0);
  const [selectedPattern, setSelectedPattern] = useState<FabricPattern | null>(null);
  const [plannedPlans, setPlannedPlans] = useState<PatternPlan[]>([]);
  const [activePaletteView, setActivePaletteView] = useState<'standard' | 'soft' | 'bold'>('standard');
  const [previewScale, setPreviewScale] = useState<number>(25);
  const [regenComment, setRegenComment] = useState<string>('');
  const [isExtracting, setIsExtracting] = useState<boolean>(false);
  const [savedCollections, setSavedCollections] = useState<SavedCollection[]>([]);
  const [isGalleryOpen, setIsGalleryOpen] = useState(false);
  const [activeAnalysisTab, setActiveAnalysisTab] = useState<'harmony' | 'research'>('harmony');
  const [trendResearch, setTrendResearch] = useState<TrendInspiration | null>(null);
  const [isResearching, setIsResearching] = useState<boolean>(false);
  const [activePreviewType, setActivePreviewType] = useState<'color' | 'lineArt'>('color');
  const [isGeneratingLineArt, setIsGeneratingLineArt] = useState<boolean>(false);
  const [isOffsetMode, setIsOffsetMode] = useState<boolean>(false);
  const [offsetColorUrl, setOffsetColorUrl] = useState<string | null>(null);
  const [offsetLineArtUrl, setOffsetLineArtUrl] = useState<string | null>(null);
  const [showSeamGuides, setShowSeamGuides] = useState<boolean>(true);
  const [isSeamRepairOpen, setIsSeamRepairOpen] = useState<boolean>(false);
  const [isStorageLoaded, setIsStorageLoaded] = useState<boolean>(false);
  const [hasRestoredSession, setHasRestoredSession] = useState<boolean>(false);
  const [isPromptCopied, setIsPromptCopied] = useState<boolean>(false);
  const [copiedPlanId, setCopiedPlanId] = useState<string | null>(null);
  const [copiedPlanJsonId, setCopiedPlanJsonId] = useState<string | null>(null);
  const [isAllPromptsCopied, setIsAllPromptsCopied] = useState<boolean>(false);
  const [isPromptExportOpen, setIsPromptExportOpen] = useState<boolean>(false);
  const [isSeamlessModalOpen, setIsSeamlessModalOpen] = useState<boolean>(false);
  const [seamlessInitialPattern, setSeamlessInitialPattern] = useState<FabricPattern | null>(null);
  const [isCopiedPatternJson, setIsCopiedPatternJson] = useState<boolean>(false);
  const [devSettings, setDevSettings] = useState<DevModeSettings>(() => devModeService.getSettings());
  const [interceptTicket, setInterceptTicket] = useState<InterceptTicket | null>(null);
  const [activeGeneration, setActiveGeneration] = useState<ActiveGenerationStatus | null>(() => devModeService.getActiveGeneration());
  const [isInterceptorModalVisible, setIsInterceptorModalVisible] = useState<boolean>(true);
  const [isDevConsoleOpen, setIsDevConsoleOpen] = useState<boolean>(false);
  const [isMotifPromptModalOpen, setIsMotifPromptModalOpen] = useState<boolean>(false);
  const [motifPromptSelection, setMotifPromptSelection] = useState<{ type: 'motif' | 'pattern'; id: string } | null>(null);
  const [creditExhausted, setCreditExhausted] = useState<boolean>(false);
  const [layoutMode, setLayoutMode] = useState<'studio' | 'classic'>(() => {
    return (localStorage.getItem('quiltflow_layout_mode') as 'studio' | 'classic') || 'studio';
  });
  const [activeStage, setActiveStage] = useState<'generation' | 'studio' | 'seam-repair' | 'seamless-quality' | 'prompt-studio'>('generation');
  const [config, setConfig] = useState<CollectionConfig>({
    packSize: 6,
    scaleRange: 'balanced',
    resolution: '1K',
    customInstructions: '',
    blueprintType: 'balanced',
    includeElements: true,
    onlyElements: false,
    theme: 'none',
    customTheme: '',
    outputType: 'pattern',
    patternFormat: 'tile',
    includeCharacters: true
  });

  const fileInputRef = useRef<HTMLInputElement>(null);

  const getCurrentPaletteHexes = useCallback(() => {
    if (!context) return [];
    if (activePaletteView === 'soft') return context.palette.softVersion;
    if (activePaletteView === 'bold') return context.palette.boldVersion;
    
    return [
      ...context.palette.mainColors.map(c => c.hex),
      ...context.palette.supportingColors.map(c => c.hex),
      context.palette.accentColor?.hex
    ].filter(Boolean) as string[];
  }, [context, activePaletteView]);

  useEffect(() => {
    const unsubSettings = devModeService.subscribeSettings(setDevSettings);
    const unsubIntercept = devModeService.subscribeIntercept(setInterceptTicket);
    const unsubGen = devModeService.subscribeActiveGeneration((status) => {
      setActiveGeneration(status);
      if (status) {
        setIsInterceptorModalVisible(true);
      }
    });
    const handleCreditExhausted = () => {
      setCreditExhausted(true);
    };
    window.addEventListener('aistudio:credit_exhausted', handleCreditExhausted);
    return () => {
      unsubSettings();
      unsubIntercept();
      unsubGen();
      window.removeEventListener('aistudio:credit_exhausted', handleCreditExhausted);
    };
  }, []);

  // Initialize storage and auto-restore previous session
  useEffect(() => {
    const initStorage = async () => {
      try {
        const collections = await loadGalleryCollections();
        if (collections && collections.length > 0) {
          setSavedCollections(collections);
        }

        const savedSession = await loadActiveSession();
        if (savedSession) {
          if (savedSession.patterns && savedSession.patterns.length > 0) setPatterns(savedSession.patterns);
          if (savedSession.context) setContext(savedSession.context);
          if (savedSession.referenceImage) setReferenceImage(savedSession.referenceImage);
          if (savedSession.config) setConfig(savedSession.config);
          if (savedSession.plannedPlans && savedSession.plannedPlans.length > 0) setPlannedPlans(savedSession.plannedPlans);
          if (savedSession.trendResearch) setTrendResearch(savedSession.trendResearch);

          if (savedSession.patterns?.length > 0 || savedSession.context || savedSession.referenceImage) {
            setHasRestoredSession(true);
          }
        }
      } catch (err) {
        console.error("Failed to restore session from IndexedDB:", err);
      } finally {
        setIsStorageLoaded(true);
      }
    };
    initStorage();
  }, []);

  // Auto-save active session to IndexedDB whenever session state updates
  useEffect(() => {
    if (!isStorageLoaded) return;
    const timeout = setTimeout(() => {
      if (patterns.length > 0 || context !== null || referenceImage !== null) {
        saveActiveSession({
          patterns,
          context,
          referenceImage,
          config,
          plannedPlans,
          trendResearch
        });
      } else {
        clearActiveSession();
      }
    }, 400);

    return () => clearTimeout(timeout);
  }, [patterns, context, referenceImage, config, plannedPlans, trendResearch, isStorageLoaded]);

  // Auto-save gallery collections whenever savedCollections updates
  useEffect(() => {
    if (!isStorageLoaded) return;
    saveGalleryCollections(savedCollections);
  }, [savedCollections, isStorageLoaded]);

  useEffect(() => {
    const updatePlans = async () => {
      if (context) {
        setIsAnalyzing(true);
        try {
          const plans = await generatePlannedPrompts(context, config);
          setPlannedPlans(plans);

          // Synchronize existing patterns' categories with newly generated plans only if pattern category is not yet set
          setPatterns(prev => {
            if (prev.length === 0) return prev;
            return prev.map((pat, idx) => {
              const matchingPlan = plans[idx];
              if (matchingPlan && !pat.category) {
                return { ...pat, category: matchingPlan.category };
              }
              return pat;
            });
          });
        } catch (err: any) {
          console.error("Failed to update plans:", err);
          if (isCreditExhaustedError(err)) {
            setCreditExhausted(true);
          }
        } finally {
          setIsAnalyzing(false);
        }
      }
    };
    updatePlans();
  }, [context, config.packSize, config.blueprintType, config.includeElements, config.onlyElements, config.theme, config.customTheme, config.selectedStyle, config.outputType, config.patternFormat, config.includeCharacters]);

  useEffect(() => {
    const fetchResearch = async () => {
      if (context) {
        setIsResearching(true);
        setTrendResearch(null);
        try {
          const research = await searchTrendInspiration(context.theme, context.style);
          setTrendResearch(research);
        } catch (err: any) {
          console.error("Failed to fetch trend research:", err);
          if (isCreditExhaustedError(err)) {
            setCreditExhausted(true);
          }
        } finally {
          setIsResearching(false);
        }
      } else {
        setTrendResearch(null);
      }
    };
    fetchResearch();
  }, [context]);

  useEffect(() => {
    const checkKey = async () => {
      if (window.aistudio) {
        const selected = await window.aistudio.hasSelectedApiKey();
        setHasKey(selected);
      }
    };
    checkKey();
  }, []);

  // Compute offset images when selected or active pattern changes
  useEffect(() => {
    const targetPattern = selectedPattern || patterns[0] || null;
    if (!targetPattern) {
      setOffsetColorUrl(null);
      setOffsetLineArtUrl(null);
      setIsOffsetMode(false);
      return;
    }
    let isMounted = true;
    generateOffsetImage(targetPattern.url).then(url => {
      if (isMounted) setOffsetColorUrl(url);
    });
    if (targetPattern.lineArtUrl) {
      generateOffsetImage(targetPattern.lineArtUrl).then(url => {
        if (isMounted) setOffsetLineArtUrl(url);
      });
    } else {
      setOffsetLineArtUrl(null);
    }
    return () => {
      isMounted = false;
    };
  }, [selectedPattern?.id, selectedPattern?.url, selectedPattern?.lineArtUrl, patterns[0]?.id, patterns[0]?.url]);

  const handleToggleLayoutMode = (mode: 'studio' | 'classic') => {
    setLayoutMode(mode);
    localStorage.setItem('quiltflow_layout_mode', mode);
  };

  const handleOpenSeamRepair = (patternToRepair?: FabricPattern) => {
    const target = patternToRepair || selectedPattern || patterns[0] || null;
    if (target) {
      setSelectedPattern(target);
    }
    setActiveStage('seam-repair');
  };

  const handleDeletePattern = (id: string) => {
    setPatterns(prev => prev.filter(p => p.id !== id));
    if (selectedPattern?.id === id) {
      setSelectedPattern(null);
    }
  };

  const handleBulkDeletePatterns = (ids: string[]) => {
    const idSet = new Set(ids);
    setPatterns(prev => prev.filter(p => !idSet.has(p.id)));
    if (selectedPattern && idSet.has(selectedPattern.id)) {
      setSelectedPattern(null);
    }
  };

  const handleBulkDownload = async (patternsToDownload: FabricPattern[]) => {
    if (patternsToDownload.length === 0) return;
    setIsExporting(true);
    try {
      const zip = new JSZip();
      for (const pattern of patternsToDownload) {
        const response = await fetch(pattern.url);
        const blob = await response.blob();
        zip.file(`${pattern.name.toLowerCase().replace(/\s+/g, '-')}-${pattern.id.slice(0, 6)}.png`, blob);
      }
      const content = await zip.generateAsync({ type: 'blob' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(content);
      link.download = `selected-patterns-${Date.now()}.zip`;
      link.click();
      URL.revokeObjectURL(link.href);
    } catch (e) {
      console.error("Bulk download failed:", e);
    } finally {
      setIsExporting(false);
    }
  };

  const handleImportCustomPattern = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e.target?.result as string;
      if (!dataUrl) return;
      const newPattern: FabricPattern = {
        id: `imported-${Date.now()}`,
        name: file.name.replace(/\.[^/.]+$/, "").replace(/[-_]/g, " "),
        category: FabricCategory.HERO,
        scale: 'medium',
        locked: false,
        url: dataUrl,
        prompt: `Imported fabric pattern: ${file.name}`,
        status: 'ready',
        resolution: '1024x1024',
        patternFormat: 'tile'
      };
      setPatterns(prev => [newPattern, ...prev]);
      setSelectedPattern(newPattern);
    };
    reader.readAsDataURL(file);
  };

  const handleOpenSeamlessModal = (pattern?: FabricPattern) => {
    const target = pattern || selectedPattern || patterns[0] || null;
    if (target) {
      setSelectedPattern(target);
    }
    setActiveStage('seamless-quality');
  };

  const handleApplySeamlessTile = (patternId: string, newUrl: string, result: SeamlessAnalysisResult) => {
    setPatterns(prev => prev.map(p => {
      if (p.id === patternId) {
        return {
          ...p,
          url: newUrl,
          patternFormat: 'tile',
          seamlessResult: result
        };
      }
      return p;
    }));

    setSelectedPattern(prev => {
      if (prev && prev.id === patternId) {
        return {
          ...prev,
          url: newUrl,
          patternFormat: 'tile',
          seamlessResult: result
        };
      }
      return prev;
    });
  };

  const handleAddSeamlessAsNew = (newPattern: FabricPattern) => {
    setPatterns(prev => [newPattern, ...prev]);
  };

  const handleCopyPatternJson = (pattern: FabricPattern) => {
    const patIdx = patterns.findIndex(p => p.id === pattern.id);
    const resolvedCategory = pattern.category || plannedPlans[patIdx]?.category || FabricCategory.HERO;
    const singlePromptData = {
      id: pattern.id,
      index: (patIdx !== -1 ? patIdx : 0) + 1,
      category: resolvedCategory,
      categorySlug: getCategorySlug(resolvedCategory),
      motif: plannedPlans[patIdx]?.suggestedMotif || `${resolvedCategory} Print`,
      prompt: pattern.prompt,
      negative_prompt: "blurry, low quality, distorted, watermark, signature, text, out of frame, bad anatomy, artifacts, visible seams",
      aspect_ratio: "1:1",
      target_resolution: config.resolution || '2K',
      patternFormat: pattern.patternFormat || config.patternFormat || 'tile',
      outputType: pattern.outputType || config.outputType || 'pattern',
      theme: context?.theme || config.theme || "Fabric Collection",
      style: context?.style || config.selectedStyle || "Textile Print",
      seamlessTileable: pattern.outputType !== 'illustration',
      scale: pattern.scale,
      seamlessResult: pattern.seamlessResult ? {
        seamless_flag: pattern.seamlessResult.seamless_flag,
        is_seamless: pattern.seamlessResult.is_seamless,
        seamless_percent: pattern.seamlessResult.seamless_percent,
        period_x: pattern.seamlessResult.period_x,
        period_y: pattern.seamlessResult.period_y,
        selected_size: pattern.seamlessResult.selected_size,
        selected_origin: pattern.seamlessResult.selected_origin
      } : undefined
    };
    navigator.clipboard.writeText(JSON.stringify(singlePromptData, null, 2));
    setIsCopiedPatternJson(true);
    setTimeout(() => setIsCopiedPatternJson(false), 2000);
  };

  const handleCopyPrompt = (textToCopy: string) => {
    navigator.clipboard.writeText(textToCopy);
    setIsPromptCopied(true);
    setTimeout(() => setIsPromptCopied(false), 2000);
  };

  const handleCopyBlueprintPrompt = (plan: PatternPlan) => {
    navigator.clipboard.writeText(plan.description);
    setCopiedPlanId(plan.id);
    setTimeout(() => {
      setCopiedPlanId(prev => (prev === plan.id ? null : prev));
    }, 2000);
  };

  const handleCopyBlueprintPromptJson = (plan: PatternPlan, idx: number) => {
    const singlePromptData = {
      index: idx + 1,
      category: plan.category,
      categorySlug: getCategorySlug(plan.category),
      motif: plan.suggestedMotif,
      prompt: plan.description,
      negative_prompt: "blurry, low quality, distorted, watermark, signature, text, out of frame, bad anatomy, artifacts, visible seams",
      aspect_ratio: "1:1",
      target_resolution: config.resolution || '2K',
      patternFormat: config.patternFormat || 'tile',
      outputType: config.outputType || 'pattern',
      theme: context?.theme || config.theme || "Fabric Collection",
      style: context?.style || config.selectedStyle || "Textile Print"
    };
    navigator.clipboard.writeText(JSON.stringify(singlePromptData, null, 2));
    setCopiedPlanJsonId(plan.id);
    setTimeout(() => {
      setCopiedPlanJsonId(prev => (prev === plan.id ? null : prev));
    }, 2000);
  };

  const handleUpdatePlanCategory = (planId: string, newCategory: FabricCategory) => {
    setPlannedPlans(prev => prev.map(p => p.id === planId ? { ...p, category: newCategory } : p));
    const planIndex = plannedPlans.findIndex(p => p.id === planId);
    if (planIndex !== -1) {
      setPatterns(prev => prev.map((pat, idx) => idx === planIndex ? { ...pat, category: newCategory } : pat));
    }
  };

  const handleUpdatePatternCategory = (patternId: string, newCategory: FabricCategory) => {
    setPatterns(prev => prev.map(p => p.id === patternId ? { ...p, category: newCategory } : p));
    setSelectedPattern(prev => prev ? { ...prev, category: newCategory } : null);
    const patIndex = patterns.findIndex(p => p.id === patternId);
    if (patIndex !== -1 && patIndex < plannedPlans.length) {
      setPlannedPlans(prev => prev.map((pl, idx) => idx === patIndex ? { ...pl, category: newCategory } : pl));
    }
  };

  const handleCopyAllBlueprintPrompts = () => {
    const allText = plannedPlans
      .map((p, idx) => `${idx + 1}. [${p.category}] ${p.suggestedMotif}:\n${p.description}`)
      .join('\n\n');
    navigator.clipboard.writeText(allText);
    setIsAllPromptsCopied(true);
    setTimeout(() => setIsAllPromptsCopied(false), 2000);
  };

  const handleOpenMotifPromptModal = (type?: 'motif' | 'pattern', id?: string) => {
    if (type && id) {
      setMotifPromptSelection({ type, id });
    } else if (id) {
      const isPlan = plannedPlans.some(p => p.id === id);
      setMotifPromptSelection({ type: isPlan ? 'motif' : 'pattern', id });
    } else {
      setMotifPromptSelection(null);
    }
    setActiveStage('prompt-studio');
  };

  const handleGenerateSingleFromPromptStudio = (id: string, customInstruction?: string) => {
    const plan = plannedPlans.find(p => p.id === id);
    if (plan) {
      const promptToUse = customInstruction || plan.customCompiledPrompt || plan.description;
      handleGenerateSingleFromModal({
        type: 'motif',
        id: plan.id,
        prompt: promptToUse,
        category: plan.category,
        motif: plan.suggestedMotif || plan.category
      });
    } else {
      const pat = patterns.find(p => p.id === id);
      if (pat) {
        const promptToUse = customInstruction || pat.customCompiledPrompt || pat.prompt;
        regenerateSingle(pat.id, promptToUse);
      }
    }
  };

  const handleUpdateFullPlan = (updatedPlan: PatternPlan) => {
    setPlannedPlans(prev => prev.map(p => p.id === updatedPlan.id ? updatedPlan : p));
  };

  const handleUpdateFullPattern = (updatedPattern: FabricPattern) => {
    setPatterns(prev => prev.map(p => p.id === updatedPattern.id ? updatedPattern : p));
    if (selectedPattern?.id === updatedPattern.id) {
      setSelectedPattern(updatedPattern);
    }
  };

  const handleGenerateSingleFromModal = async (item: {
    type: 'motif' | 'pattern';
    id: string;
    prompt: string;
    category: FabricCategory;
    motif: string;
    model?: string;
    resolution?: OutputResolution;
    skipIntercept?: boolean;
  }) => {
    let activeCtx = context;
    if (!activeCtx) {
      activeCtx = generateFallbackContext(config);
      setContext(activeCtx);
    }
    try {
      const paletteHexes = getCurrentPaletteHexes().length > 0 
        ? getCurrentPaletteHexes() 
        : [
            ...activeCtx.palette.mainColors.map(c => c.hex),
            ...activeCtx.palette.supportingColors.map(c => c.hex),
            activeCtx.palette.accentColor?.hex
          ].filter(Boolean) as string[];

      const targetResolution = item.resolution || config.resolution;
      const targetFormat = config.patternFormat || 'tile';

      const url = await generatePattern(
        activeCtx,
        item.category,
        item.motif,
        targetResolution,
        paletteHexes,
        item.prompt,
        config.outputType || 'pattern',
        config.includeCharacters !== false,
        targetFormat,
        true,
        item.model,
        Boolean(item.skipIntercept)
      );

      if (!url) return;

      if (item.type === 'pattern') {
        setPatterns(prev => prev.map(p => p.id === item.id ? {
          ...p,
          url,
          prompt: item.prompt,
          category: item.category,
          customCompiledPrompt: item.prompt
        } : p));
        if (selectedPattern?.id === item.id) {
          setSelectedPattern(prev => prev ? {
            ...prev,
            url,
            prompt: item.prompt,
            category: item.category,
            customCompiledPrompt: item.prompt
          } : null);
        }
      } else {
        // It was a planned motif: add as generated pattern or update existing
        const newPattern: FabricPattern = {
          id: item.id || Math.random().toString(36).substr(2, 9),
          name: item.motif,
          category: item.category,
          prompt: item.prompt,
          customCompiledPrompt: item.prompt,
          url,
          scale: 'medium',
          locked: false,
          outputType: config.outputType || 'pattern',
          patternFormat: targetFormat
        };
        setPatterns(prev => {
          const existingIdx = prev.findIndex(p => p.id === item.id);
          if (existingIdx >= 0) {
            const copy = [...prev];
            copy[existingIdx] = newPattern;
            return copy;
          }
          return [...prev, newPattern];
        });
        setSelectedPattern(newPattern);
      }
      return url;
    } catch (err: any) {
      if (
        err?.name === 'DevModeSkipError' ||
        err?.name === 'DevModeCancelledError' ||
        err?.message?.includes('cancelled by user') ||
        err?.message?.includes('skipped by user')
      ) {
        // Intentional skip/cancel by user in Developer Mode
        return;
      }
      throw err;
    }
  };

  const handleSelectKey = async () => {
    try {
      if (window.aistudio) {
        await window.aistudio.openSelectKey();
        setHasKey(true);
      }
    } catch (err) {
      console.error("Failed to open key selector:", err);
    }
  };

  const createSolidPatternUrl = (color: string, resolution: OutputResolution): string => {
    const canvas = document.createElement('canvas');
    const size = resolution === '4K' ? 4096 : (resolution === '2K' ? 2048 : 1024);
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, size, size);
    }
    return canvas.toDataURL('image/png');
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (e) => {
      const base64 = e.target?.result as string;
      setReferenceImage(base64);
      setIsAnalyzing(true);
      setAnalysisError(null);
      try {
        const analyzedContext = await analyzeReferenceImage(base64, config.selectedStyle, config.theme, config.customTheme);
        setContext(analyzedContext);
      } catch (err: any) {
        console.error("Analysis failed:", err);
        const errStr = JSON.stringify(err);
        if (errStr.includes("Requested entity was not found")) {
          setHasKey(false);
        } else if (errStr.includes("429") || errStr.includes("quota")) {
          setAnalysisError("API Rate limit hit. Please wait a moment and try again.");
        } else {
          setAnalysisError(err.message || "Failed to analyze image. Please try again with a different sample.");
        }
      } finally {
        setIsAnalyzing(false);
      }
    };
    reader.readAsDataURL(file);
    event.target.value = '';
  };

  const handleStartFromText = async () => {
    setIsAnalyzing(true);
    setAnalysisError(null);
    setReferenceImage(null);
    try {
      const analyzedContext = await createContextFromText(config);
      setContext(analyzedContext);
    } catch (err: any) {
      console.error("Context creation failed:", err);
      const errStr = JSON.stringify(err);
      if (errStr.includes("429") || errStr.includes("quota")) {
        setAnalysisError("API Rate limit hit. Please wait a moment and try again.");
      } else {
        setAnalysisError(err.message || "Failed to create context. Please check your settings.");
      }
    } finally {
      setIsAnalyzing(false);
    }
  };

  const regenerateSingle = async (id: string, customInstruction?: string) => {
    if (!context) return;
    const p = patterns.find(p => p.id === id);
    if (!p || p.locked) return;

    try {
      let url: string;
      const paletteHexes = getCurrentPaletteHexes();
      
      const themeHint = config.theme && config.theme !== 'none'
        ? `Collection Theme: ${config.theme === 'custom' ? (config.customTheme || 'custom theme') : config.theme}. `
        : '';
      
      const effectiveInstruction = customInstruction && customInstruction !== p.prompt
        ? `${themeHint}${config.customInstructions}. Change request: ${customInstruction}`
        : `${themeHint}${config.customInstructions || p.prompt}`;

      // Use the provided instruction as the primary prompt if it's different from the original
      const generationPrompt = customInstruction || p.prompt;
      const targetFormat = p.patternFormat || config.patternFormat || 'tile';

      url = await generatePattern(
        context, 
        p.category, 
        "", 
        config.resolution, 
        paletteHexes, 
        effectiveInstruction,
        p.outputType || config.outputType || 'pattern',
        config.includeCharacters !== false,
        targetFormat
      );
      
      setPatterns(prev => prev.map(item => item.id === id ? { ...item, url, prompt: generationPrompt, lineArtUrl: undefined, patternFormat: targetFormat } : item));
      if (selectedPattern?.id === id) {
        setSelectedPattern(prev => prev ? { ...prev, url, prompt: generationPrompt, lineArtUrl: undefined, patternFormat: targetFormat } : null);
        setActivePreviewType('color');
      }
    } catch (err: any) {
      if (err?.name === 'DevModeSkipError' || err?.name === 'DevModeCancelledError') {
        return;
      }
      console.error("Regeneration failed", err);
      const errStr = JSON.stringify(err);
      if (errStr.includes("Requested entity was not found")) {
        setHasKey(false);
      } else if (errStr.includes("429") || errStr.includes("quota")) {
        alert("API Quota exceeded. Please wait a minute before regenerating.");
      }
    }
  };

  const extractElements = async (pattern: FabricPattern) => {
    if (!context) return;
    setIsExtracting(true);
    try {
      const paletteHexes = getCurrentPaletteHexes();
      const url = await generatePattern(
        context,
        FabricCategory.ELEMENTS,
        "", 
        config.resolution,
        paletteHexes,
        `Based on this pattern: ${pattern.prompt}. Extract the core motifs as isolated high-quality elements on a solid clean background.`
      );

      const newPattern: FabricPattern = {
        id: Math.random().toString(36).substr(2, 9),
        url,
        category: FabricCategory.ELEMENTS,
        prompt: `Isolated elements extracted from: ${pattern.prompt}`,
        scale: 'medium',
        locked: false
      };

      setPatterns(prev => [...prev, newPattern]);
      closePatternModal();
    } catch (err: any) {
      if (err?.name === 'DevModeSkipError' || err?.name === 'DevModeCancelledError') {
        return;
      }
      console.error("Extraction failed:", err);
      alert("Failed to extract elements. Please try again.");
    } finally {
      setIsExtracting(false);
    }
  };

  const toggleLock = (id: string) => {
    setPatterns(prev => prev.map(p => p.id === id ? { ...p, locked: !p.locked } : p));
  };

  const downloadPattern = (pattern: FabricPattern, useLineArt: boolean = false) => {
    const urlToDownload = useLineArt && pattern.lineArtUrl ? pattern.lineArtUrl : pattern.url;
    const isLineArt = useLineArt && !!pattern.lineArtUrl;
    const link = document.createElement('a');
    link.href = urlToDownload;
    const suffix = isLineArt ? '-lineart' : '';
    const prefix = pattern.patternFormat === 'sheet' ? 'quiltflow-sheet-' : 'quiltflow-tile-';
    const fileName = `${prefix}${pattern.category.toLowerCase().replace(/\s+/g, '-')}-${pattern.id}${suffix}.png`;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const downloadOffsetPattern = async (pattern: FabricPattern, useLineArt: boolean = false) => {
    const isLineArt = useLineArt && !!pattern.lineArtUrl;
    const rawUrl = isLineArt ? pattern.lineArtUrl! : pattern.url;
    const cachedOffset = isLineArt ? offsetLineArtUrl : offsetColorUrl;
    const urlToDownload = cachedOffset || await generateOffsetImage(rawUrl);
    
    const link = document.createElement('a');
    link.href = urlToDownload;
    const suffix = isLineArt ? '-lineart-offset' : '-offset';
    const fileName = `quiltflow-tile-${pattern.category.toLowerCase().replace(/\s+/g, '-')}-${pattern.id}${suffix}.png`;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const downloadTiledPreview = (pattern: FabricPattern, scale: number, useLineArt: boolean = false, useOffset: boolean = false) => {
    let urlToDownload = useLineArt && pattern.lineArtUrl ? pattern.lineArtUrl : pattern.url;
    if (useOffset) {
      const cached = useLineArt ? offsetLineArtUrl : offsetColorUrl;
      if (cached) urlToDownload = cached;
    }
    const isLineArt = useLineArt && !!pattern.lineArtUrl;
    const canvas = document.createElement('canvas');
    const exportSize = 2048; 
    canvas.width = exportSize;
    canvas.height = exportSize;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const tileSize = exportSize * (scale / 100);
      for (let y = 0; y < exportSize; y += tileSize) {
        for (let x = 0; x < exportSize; x += tileSize) {
          ctx.drawImage(img, x, y, tileSize, tileSize);
        }
      }
      const link = document.createElement('a');
      const suffix = (isLineArt ? '-lineart' : '') + (useOffset ? '-offset' : '');
      link.download = `quiltflow-seamless-${pattern.category.toLowerCase().replace(/\s+/g, '-')}-${pattern.id}${suffix}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    };
    img.src = urlToDownload;
  };

  const generateFullCollection = async () => {
    if (!context || plannedPlans.length === 0) return;
    setIsGenerating(true);
    setGenProgress(0);
    setAnalysisError(null);
    
    const locked = patterns.filter(p => p.locked);
    // Align planned plans with what we already have or need
    const currentPatterns: FabricPattern[] = [...locked];
    const paletteHexes = getCurrentPaletteHexes();

    for (let i = 0; i < plannedPlans.length; i++) {
      // Skip if we already have a locked pattern in this slot (simple logic for now)
      if (i < locked.length) continue;

      try {
        const plan = plannedPlans[i];
        let url: string;
        let promptText: string;

        const themeHint = config.theme && config.theme !== 'none'
          ? `Collection Theme: ${config.theme === 'custom' ? (config.customTheme || 'custom theme') : config.theme}. `
          : '';

        const isCustomPrompt = !!plan.customCompiledPrompt;
        const effectiveInstruction = plan.customCompiledPrompt || 
          `${themeHint}${config.customInstructions ? config.customInstructions + '. ' : ''}${plan.description}`;

        url = await generatePattern(
          context, 
          plan.category, 
          plan.suggestedMotif, 
          plan.resolution || config.resolution, 
          paletteHexes, 
          effectiveInstruction,
          config.outputType || 'pattern',
          config.includeCharacters !== false,
          config.patternFormat || 'tile',
          isCustomPrompt,
          plan.targetModel
        );
        promptText = plan.customCompiledPrompt || plan.description;
        // Artificial delay between image generations
        await new Promise(resolve => setTimeout(resolve, 2000));
        
        const p: FabricPattern = {
          id: Math.random().toString(36).substr(2, 9),
          url,
          category: plan.category,
          prompt: promptText,
          customCompiledPrompt: plan.customCompiledPrompt,
          scale: 'medium',
          locked: false,
          outputType: config.outputType || 'pattern',
          patternFormat: config.patternFormat || 'tile'
        };
        currentPatterns.push(p);
        setPatterns([...currentPatterns]);
        setGenProgress(((i + 1) / plannedPlans.length) * 100);
      } catch (err: any) {
        if (err?.name === 'DevModeSkipError') {
          console.log(`Pattern ${i + 1} skipped by user in Developer Mode`);
          continue;
        }
        if (err?.name === 'DevModeCancelledError') {
          console.log("Collection generation cancelled by user in Developer Mode");
          setIsGenerating(false);
          return;
        }
        console.error("Collection Generation failed", err);
        const errStr = JSON.stringify(err);
        if (errStr.includes("Requested entity was not found")) {
          setHasKey(false);
          setIsGenerating(false);
          return;
        } else if (errStr.includes("429") || errStr.includes("quota")) {
          setAnalysisError("Collection generation paused: API Quota exhausted. Try again in a minute.");
          setIsGenerating(false);
          return;
        }
      }
    }
    setIsGenerating(false);
    
    // Auto-save to gallery after successful generation
    if (currentPatterns.length > 0) {
      if (layoutMode === 'studio') {
        setActiveStage('studio');
        if (currentPatterns[0]) {
          setSelectedPattern(currentPatterns[0]);
        }
      }
      const newCollection: SavedCollection = {
        id: Math.random().toString(36).substr(2, 9),
        name: context.theme || "New Collection",
        timestamp: new Date().toLocaleDateString() + ' ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        patterns: [...currentPatterns],
        context: { ...context }
      };
      setSavedCollections(prev => [newCollection, ...prev]);
    }
  };

  const saveCollection = () => {
    if (patterns.length === 0 || !context) return;
    
    const newCollection: SavedCollection = {
      id: Math.random().toString(36).substr(2, 9),
      name: context.theme || "Untitled Collection",
      timestamp: new Date().toLocaleDateString() + ' ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      patterns: [...patterns],
      context: { ...context }
    };
    
    setSavedCollections(prev => [newCollection, ...prev]);
    alert("Collection saved to Gallery!");
  };

  const loadCollection = (collection: SavedCollection) => {
    setPatterns(collection.patterns);
    setContext(collection.context);
    setIsGalleryOpen(false);
  };

  const deleteSavedCollection = (id: string) => {
    setSavedCollections(prev => prev.filter(c => c.id !== id));
  };

  const exportCollection = async () => {
    if (patterns.length === 0) return;
    setIsExporting(true);
    try {
      const zip = new JSZip();
      const tilesFolder = zip.folder("tiles");
      const metadata = {
        theme: context?.theme || config.theme,
        style: context?.style || "Unknown",
        palette: context?.palette,
        activeVariant: activePaletteView,
        generatedAt: new Date().toISOString(),
        patterns: patterns.map(p => ({
          id: p.id,
          category: p.category,
          prompt: p.prompt
        }))
      };

      patterns.forEach((p, index) => {
        const base64Data = p.url.split(',')[1];
        const fileName = `${index + 1}-${p.category.toLowerCase().replace(/\s+/g, '-')}-${p.id}.png`;
        tilesFolder?.file(fileName, base64Data, { base64: true });

        if (p.lineArtUrl) {
          const lineArtsFolder = zip.folder("lineart");
          const lineArtBase64 = p.lineArtUrl.split(',')[1];
          const lineArtFileName = `${index + 1}-${p.category.toLowerCase().replace(/\s+/g, '-')}-${p.id}-lineart.png`;
          lineArtsFolder?.file(lineArtFileName, lineArtBase64, { base64: true });
        }
      });

      zip.file("collection.json", JSON.stringify(metadata, null, 2));

      const promptsData = buildPromptsExportData(context, plannedPlans, patterns, config, !!referenceImage);
      zip.file("prompts.json", JSON.stringify(promptsData, null, 2));

      const content = await zip.generateAsync({ type: "blob" });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(content);
      link.download = `quiltflow-collection-${(context?.theme || config.theme).toLowerCase().replace(/\s+/g, '-')}.zip`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      console.error("Export failed:", err);
      alert("Failed to export collection. Please try again.");
    } finally {
      setIsExporting(false);
    }
  };

  const renderColorInfo = (color: any) => (
    <div key={color.hex} className="group relative flex items-center gap-3 p-2 hover:bg-stone-50 rounded-lg transition-colors">
      <div 
        className="w-10 h-10 rounded-full border border-stone-200 shadow-sm flex-shrink-0" 
        style={{ backgroundColor: color.hex }} 
      />
      <div>
        <p className="text-xs font-bold text-stone-800">{color.name}</p>
        <p className="text-[10px] text-stone-400 font-mono uppercase">{color.hex}</p>
      </div>
      <div className="absolute left-14 -top-8 bg-stone-800 text-white text-[10px] px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity z-20 pointer-events-none whitespace-nowrap shadow-xl">
        {color.description}
      </div>
    </div>
  );

  const closePatternModal = () => {
    setSelectedPattern(null);
    setRegenComment('');
    setActivePreviewType('color');
    setIsOffsetMode(false);
  };

  const handleResetWorkspace = async () => {
    setPatterns([]);
    setPlannedPlans([]);
    setReferenceImage(null);
    setContext(null);
    setAnalysisError(null);
    setTrendResearch(null);
    setHasRestoredSession(false);
    await clearActiveSession();
  };

  const handleGenerateLineArt = async (pattern: FabricPattern) => {
    if (!context) return;
    setIsGeneratingLineArt(true);
    try {
      const lineArtUrl = await generateLineArtPattern(
        context,
        pattern.prompt,
        pattern.category,
        config.resolution,
        config.customInstructions,
        pattern.outputType || config.outputType || 'pattern',
        config.includeCharacters !== false,
        pattern.patternFormat || config.patternFormat || 'tile'
      );

      const offsetArtUrl = await generateOffsetImage(lineArtUrl);
      setOffsetLineArtUrl(offsetArtUrl);

      setPatterns(prev => prev.map(p => p.id === pattern.id ? { ...p, lineArtUrl } : p));
      setSelectedPattern(prev => prev && prev.id === pattern.id ? { ...prev, lineArtUrl } : prev);
      setActivePreviewType('lineArt');
    } catch (err: any) {
      if (err?.name === 'DevModeSkipError' || err?.name === 'DevModeCancelledError') {
        return;
      }
      console.error("Line Art generation failed:", err);
      alert("Failed to generate line art: " + (err.message || err));
    } finally {
      setIsGeneratingLineArt(false);
    }
  };

  const handleApplyRepairedPattern = async (patternId: string, newUrl: string, isOffsetSource: boolean) => {
    // Regenerate offset view of the newly updated pattern
    const updatedOffsetUrl = await generateOffsetImage(newUrl);
    setOffsetColorUrl(updatedOffsetUrl);

    setPatterns(prev => prev.map(p => p.id === patternId ? { ...p, url: newUrl } : p));
    setSelectedPattern(prev => prev && prev.id === patternId ? { ...prev, url: newUrl } : prev);
    setIsOffsetMode(false);
  };

  if ((config.resolution === '2K' || config.resolution === '4K') && hasKey === false) {
    return (
      <div className="min-h-screen bg-stone-900 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-3xl p-10 shadow-2xl text-center">
          <div className="w-20 h-20 bg-amber-100 text-amber-600 rounded-full flex items-center justify-center mx-auto mb-8">
            <Key size={40} />
          </div>
          <h1 className="text-3xl font-serif font-bold text-stone-900 mb-4">Gemini Pro Image Mode</h1>
          <p className="text-stone-600 mb-6">To generate high-resolution ({config.resolution}) fabric patterns with Gemini 3 Pro Image, select a paid API key.</p>
          <div className="space-y-4">
            <button onClick={handleSelectKey} className="w-full bg-amber-600 hover:bg-amber-700 text-white font-bold py-4 rounded-xl shadow-lg transition-all">Select Paid API Key</button>
            <button onClick={() => setConfig(prev => ({ ...prev, resolution: '1K' }))} className="w-full py-4 text-stone-500 font-bold">Back to 1K (Standard)</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-stone-50 overflow-hidden">
      {(layoutMode === 'classic' || activeStage === 'generation') && (
        <ConfigPanel 
          config={config} 
          onChange={setConfig} 
          onGenerate={generateFullCollection} 
          isGenerating={isGenerating} 
          progress={genProgress} 
          hasPlans={plannedPlans.length > 0}
        />
      )}

      <main className="flex-1 flex flex-col h-full relative overflow-hidden">
        <header className="h-16 border-b border-stone-200 bg-white px-6 flex items-center justify-between z-10 gap-4 flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-amber-600 rounded-xl flex items-center justify-center text-white shadow-inner flex-shrink-0">
              <Scissors size={20} />
            </div>
            <div className="hidden sm:block">
              <h1 className="text-lg font-serif font-bold text-stone-800 tracking-tight flex items-center gap-2">
                QuiltFlow AI
                {(patterns.length > 0 || context) && (
                  <span 
                    title="All generated images and settings are automatically saved in local session" 
                    className="inline-flex items-center gap-1 text-[9px] font-sans font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-full"
                  >
                    <Check size={11} className="text-emerald-600" />
                    Auto-Saved
                  </span>
                )}
              </h1>
              <p className="text-[9px] text-stone-400 font-mono uppercase tracking-widest leading-none">
                {layoutMode === 'studio' ? 'Studio Mode • Multi-Stage Workflow' : 'Classic Mode'}
              </p>
            </div>
          </div>

          {/* Center: Stage Switcher (In Studio Mode) */}
          {layoutMode === 'studio' && (
            <div className="flex items-center bg-stone-100 p-1 rounded-2xl border border-stone-200 shadow-inner gap-0.5 overflow-x-auto">
              <button
                type="button"
                onClick={() => setActiveStage('generation')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  activeStage === 'generation'
                    ? 'bg-white text-stone-900 shadow-xs border border-stone-200'
                    : 'text-stone-500 hover:text-stone-800'
                }`}
              >
                <Sparkles size={13} className={activeStage === 'generation' ? 'text-amber-600' : 'text-stone-400'} />
                <span>1. Generation</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveStage('studio');
                  if (!selectedPattern && patterns.length > 0) {
                    setSelectedPattern(patterns[0]);
                  }
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  activeStage === 'studio'
                    ? 'bg-white text-stone-900 shadow-xs border border-stone-200'
                    : 'text-stone-500 hover:text-stone-800'
                }`}
              >
                <Layers size={13} className={activeStage === 'studio' ? 'text-amber-600' : 'text-stone-400'} />
                <span>2. Pattern Studio</span>
                {patterns.length > 0 && (
                  <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                    activeStage === 'studio' ? 'bg-amber-100 text-amber-900' : 'bg-stone-200 text-stone-600'
                  }`}>
                    {patterns.length}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveStage('seam-repair');
                  if (!selectedPattern && patterns.length > 0) {
                    setSelectedPattern(patterns[0]);
                  }
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  activeStage === 'seam-repair'
                    ? 'bg-white text-stone-900 shadow-xs border border-stone-200'
                    : 'text-stone-500 hover:text-stone-800'
                }`}
              >
                <Scissors size={13} className={activeStage === 'seam-repair' ? 'text-amber-600' : 'text-stone-400'} />
                <span>3. Seam Eraser</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveStage('seamless-quality');
                  if (!selectedPattern && patterns.length > 0) {
                    setSelectedPattern(patterns[0]);
                  }
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  activeStage === 'seamless-quality'
                    ? 'bg-white text-stone-900 shadow-xs border border-stone-200'
                    : 'text-stone-500 hover:text-stone-800'
                }`}
              >
                <Grid size={13} className={activeStage === 'seamless-quality' ? 'text-amber-600' : 'text-stone-400'} />
                <span>4. Seamless FFT</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveStage('prompt-studio')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  activeStage === 'prompt-studio'
                    ? 'bg-white text-stone-900 shadow-xs border border-stone-200'
                    : 'text-stone-500 hover:text-stone-800'
                }`}
              >
                <Wand2 size={13} className={activeStage === 'prompt-studio' ? 'text-amber-600' : 'text-stone-400'} />
                <span>5. AI Prompts</span>
              </button>
            </div>
          )}

          {/* Right Toolbar: Rollback Switcher & Actions */}
          <div className="flex items-center gap-2">
            {/* Instant Rollback / Mode Toggle */}
            <div className="flex items-center bg-stone-100 border border-stone-200 p-0.5 rounded-xl mr-1">
              <button
                type="button"
                onClick={() => handleToggleLayoutMode('studio')}
                className={`px-2.5 py-1 text-[11px] font-bold rounded-lg transition-all cursor-pointer ${
                  layoutMode === 'studio'
                    ? 'bg-amber-600 text-white shadow-2xs'
                    : 'text-stone-600 hover:bg-stone-200/60'
                }`}
                title="Studio Mode: Multi-stage pattern creation workspace"
              >
                ⚡ Studio 2.0
              </button>
              <button
                type="button"
                onClick={() => handleToggleLayoutMode('classic')}
                className={`px-2.5 py-1 text-[11px] font-bold rounded-lg transition-all cursor-pointer ${
                  layoutMode === 'classic'
                    ? 'bg-stone-800 text-white shadow-2xs'
                    : 'text-stone-600 hover:bg-stone-200/60'
                }`}
                title="Classic Mode (all sections on a single page)"
              >
                📜 Classic
              </button>
            </div>

            {/* Developer Mode Quick Toggle & Console */}
            <div className="flex items-center gap-1 bg-stone-100/90 p-0.5 rounded-xl border border-stone-200 shadow-2xs">
              <button 
                type="button"
                onClick={() => {
                  const nextState = !devSettings.isEnabled;
                  devModeService.updateSettings({ isEnabled: nextState, interceptRequests: nextState });
                }}
                className={`px-2.5 py-1 text-[11px] font-bold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                  devSettings.isEnabled
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'text-stone-600 hover:text-stone-900 hover:bg-stone-200/60'
                }`}
                title={devSettings.isEnabled ? "Click to DISABLE Developer Mode" : "Click to ENABLE Developer Mode"}
              >
                <Terminal size={13} />
                <span>Dev Mode:</span>
                <span className={`px-1.5 py-0.2 rounded text-[10px] font-mono font-bold uppercase ${
                  devSettings.isEnabled ? 'bg-amber-700 text-amber-100' : 'bg-stone-200 text-stone-700'
                }`}>
                  {devSettings.isEnabled ? 'ON' : 'OFF'}
                </span>
              </button>

              <button 
                type="button"
                onClick={() => setIsDevConsoleOpen(true)}
                className="px-2 py-1 text-[11px] font-medium text-stone-500 hover:text-stone-800 hover:bg-stone-200/60 rounded-lg transition-colors cursor-pointer"
                title="Open Developer Console"
              >
                Console
              </button>
            </div>

            {/* Quick Motif & Pattern Prompts Button in Developer Mode */}
            {devSettings.isEnabled && (
              <button 
                type="button"
                onClick={() => handleOpenMotifPromptModal()}
                className="px-2.5 py-1 text-[11px] font-bold rounded-xl transition-all flex items-center gap-1.5 cursor-pointer border bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100 shadow-2xs"
                title="Open AI Motifs & Prompts Studio"
              >
                <Sparkles size={13} className="text-amber-600" />
                <span className="hidden lg:inline">AI Prompts</span>
                <span className="px-1.5 py-0.2 bg-amber-200/80 text-amber-900 rounded-full text-[10px] font-mono">
                  {plannedPlans.length || patterns.length}
                </span>
              </button>
            )}

            <button 
              className="text-xs font-semibold text-stone-600 hover:text-stone-900 px-2.5 py-1.5 rounded-lg hover:bg-stone-100 transition-colors hidden lg:block cursor-pointer" 
              onClick={() => setIsGalleryOpen(true)}
            >
              Gallery ({savedCollections.length})
            </button>
            
            <button 
              className="text-xs font-semibold text-stone-500 hover:text-red-600 px-2 py-1.5 rounded-lg hover:bg-red-50 transition-colors cursor-pointer" 
              onClick={handleResetWorkspace} 
              title="Reset session"
            >
              Reset
            </button>
            
            <button 
              className="bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-2xs disabled:opacity-40" 
              onClick={saveCollection} 
              disabled={patterns.length === 0}
            >
              <Box size={14} />
              <span className="hidden sm:inline">Save Collection</span>
            </button>

            <button 
              className="bg-white hover:bg-stone-50 text-stone-700 hover:text-stone-900 border border-stone-200 hover:border-amber-300 px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-2xs disabled:opacity-40 cursor-pointer hidden sm:flex" 
              onClick={() => setIsPromptExportOpen(true)}
              disabled={!context && plannedPlans.length === 0 && patterns.length === 0}
              title="Export prompts to JSON"
            >
              <FileJson size={14} className="text-amber-600" />
              <span>JSON</span>
            </button>

            <button 
              className="bg-stone-900 text-white hover:bg-stone-800 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-xs cursor-pointer disabled:opacity-40" 
              onClick={exportCollection} 
              disabled={patterns.length === 0 || isExporting}
            >
              {isExporting ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
              <span>{isExporting ? 'Exporting...' : 'ZIP Pack'}</span>
            </button>
          </div>
        </header>

        {/* AI Studio Prepayment Credit Notice Banner */}
        {creditExhausted && (
          <div className="bg-amber-500/10 border-b border-amber-300 px-4 py-2.5 text-xs flex flex-wrap items-center justify-between gap-3 text-amber-950 bg-amber-50/90 shadow-2xs backdrop-blur-xs">
            <div className="flex items-center gap-2.5">
              <span className="flex h-2 w-2 relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500"></span>
              </span>
              <div>
                <strong className="font-bold text-amber-900">Prepaid Google AI Studio credits exhausted (402 RESOURCE_EXHAUSTED).</strong>
                <span className="text-stone-700 ml-1.5">
                  Collection plans and trend research were created offline. To generate AI images, add credits or switch project in AI Studio.
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleSelectKey}
                className="px-3 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded-lg font-bold text-xs transition-colors cursor-pointer shadow-2xs"
              >
                Change Key / Project
              </button>
              <button
                type="button"
                onClick={() => setCreditExhausted(false)}
                className="px-2 py-1 text-stone-500 hover:text-stone-800 hover:bg-amber-200/50 rounded-lg text-xs cursor-pointer transition-colors"
                title="Dismiss notice"
              >
                ✕ Dismiss
              </button>
            </div>
          </div>
        )}

        {/* View Router */}
        {layoutMode === 'classic' ? (
          <ClassicView
            referenceImage={referenceImage}
            context={context}
            patterns={patterns}
            selectedPattern={selectedPattern}
            isAnalyzing={isAnalyzing}
            analysisError={analysisError}
            isGenerating={isGenerating}
            isExporting={isExporting}
            genProgress={genProgress}
            plannedPlans={plannedPlans}
            activePaletteView={activePaletteView}
            previewScale={previewScale}
            regenComment={regenComment}
            isExtracting={isExtracting}
            activeAnalysisTab={activeAnalysisTab}
            trendResearch={trendResearch}
            isResearching={isResearching}
            activePreviewType={activePreviewType}
            isGeneratingLineArt={isGeneratingLineArt}
            isOffsetMode={isOffsetMode}
            offsetColorUrl={offsetColorUrl}
            offsetLineArtUrl={offsetLineArtUrl}
            showSeamGuides={showSeamGuides}
            isPromptCopied={isPromptCopied}
            copiedPlanId={copiedPlanId}
            copiedPlanJsonId={copiedPlanJsonId}
            isAllPromptsCopied={isAllPromptsCopied}
            isCopiedPatternJson={isCopiedPatternJson}
            config={config}
            setConfig={setConfig}
            setActivePaletteView={setActivePaletteView}
            setActiveAnalysisTab={setActiveAnalysisTab}
            setPreviewScale={setPreviewScale}
            setRegenComment={setRegenComment}
            setActivePreviewType={setActivePreviewType}
            setIsOffsetMode={setIsOffsetMode}
            setShowSeamGuides={setShowSeamGuides}
            onFileUpload={handleFileUpload}
            onStartFromText={handleStartFromText}
            onClearReference={() => { setReferenceImage(null); setContext(null); }}
            onSelectPattern={setSelectedPattern}
            onClosePatternModal={closePatternModal}
            onRegenerateSingle={(pattern, prompt) => regenerateSingle(pattern.id, prompt)}
            onToggleLock={toggleLock}
            onDownloadPattern={downloadPattern}
            onDownloadOffsetPattern={downloadOffsetPattern}
            onDownloadTiledPreview={downloadTiledPreview}
            onGenerateFullCollection={generateFullCollection}
            onGenerateLineArt={handleGenerateLineArt}
            onExtractElements={extractElements}
            onCopyPrompt={handleCopyPrompt}
            onCopyPatternJson={handleCopyPatternJson}
            onCopyBlueprintPrompt={handleCopyBlueprintPrompt}
            onCopyBlueprintPromptJson={handleCopyBlueprintPromptJson}
            onCopyAllBlueprintPrompts={handleCopyAllBlueprintPrompts}
            onUpdatePlanCategory={handleUpdatePlanCategory}
            onUpdatePatternCategory={handleUpdatePatternCategory}
            onOpenPromptExport={() => setIsPromptExportOpen(true)}
            onOpenSeamlessModal={handleOpenSeamlessModal}
            onOpenSeamRepair={() => handleOpenSeamRepair()}
            onOpenMotifPromptModal={(id?: string) => handleOpenMotifPromptModal('motif', id)}
            fileInputRef={fileInputRef}
          />
        ) : activeStage === 'generation' ? (
          <GenerationView
            referenceImage={referenceImage}
            context={context}
            patterns={patterns}
            isAnalyzing={isAnalyzing}
            analysisError={analysisError}
            isGenerating={isGenerating}
            genProgress={genProgress}
            plannedPlans={plannedPlans}
            activePaletteView={activePaletteView}
            activeAnalysisTab={activeAnalysisTab}
            trendResearch={trendResearch}
            isResearching={isResearching}
            copiedPlanId={copiedPlanId}
            copiedPlanJsonId={copiedPlanJsonId}
            isAllPromptsCopied={isAllPromptsCopied}
            config={config}
            setConfig={setConfig}
            setActivePaletteView={setActivePaletteView}
            setActiveAnalysisTab={setActiveAnalysisTab}
            onFileUpload={handleFileUpload}
            onStartFromText={handleStartFromText}
            onClearReference={() => { setReferenceImage(null); setContext(null); }}
            onGenerateFullCollection={generateFullCollection}
            onCopyBlueprintPrompt={handleCopyBlueprintPrompt}
            onCopyBlueprintPromptJson={handleCopyBlueprintPromptJson}
            onCopyAllBlueprintPrompts={handleCopyAllBlueprintPrompts}
            onUpdatePlanCategory={handleUpdatePlanCategory}
            onOpenPromptExport={() => setIsPromptExportOpen(true)}
            onOpenMotifPromptModal={(id?: string) => handleOpenMotifPromptModal('motif', id)}
            onSwitchToStudio={() => {
              setActiveStage('studio');
              if (!selectedPattern && patterns.length > 0) {
                setSelectedPattern(patterns[0]);
              }
            }}
            fileInputRef={fileInputRef}
          />
        ) : activeStage === 'seam-repair' ? (
          <SeamRepairWorkspace
            patterns={patterns}
            selectedPattern={selectedPattern || patterns[0] || null}
            context={context || generateFallbackContext(config || {})}
            onSelectPattern={setSelectedPattern}
            onApplyRepairedPattern={handleApplyRepairedPattern}
            onBackToStudio={() => setActiveStage('studio')}
            onOpenQualityDetector={(pat) => {
              setSelectedPattern(pat);
              setActiveStage('seamless-quality');
            }}
          />
        ) : activeStage === 'seamless-quality' ? (
          <SeamlessQualityWorkspace
            patterns={patterns}
            selectedPattern={selectedPattern || patterns[0] || null}
            onSelectPattern={setSelectedPattern}
            onApplyTileToPattern={handleApplySeamlessTile}
            onOpenSeamRepair={(pat) => {
              setSelectedPattern(pat);
              setActiveStage('seam-repair');
            }}
            onBackToStudio={() => setActiveStage('studio')}
          />
        ) : activeStage === 'prompt-studio' ? (
          <PromptStudioWorkspace
            patterns={patterns}
            plannedPlans={plannedPlans}
            selectedPattern={selectedPattern || patterns[0] || null}
            context={context}
            config={config}
            onSelectPattern={setSelectedPattern}
            onUpdatePlan={handleUpdateFullPlan}
            onUpdatePattern={handleUpdateFullPattern}
            onGenerateSingle={handleGenerateSingleFromPromptStudio}
            onBackToStudio={() => setActiveStage('studio')}
          />
        ) : (
          <PatternStudioView
            patterns={patterns}
            selectedPattern={selectedPattern || patterns[0] || null}
            context={context}
            onSelectPattern={setSelectedPattern}
            onRegenerateSingle={(pattern, prompt) => regenerateSingle(pattern.id, prompt)}
            onToggleLock={toggleLock}
            onDeletePattern={handleDeletePattern}
            onBulkDeletePatterns={handleBulkDeletePatterns}
            onDownloadPattern={downloadPattern}
            onDownloadOffsetPattern={downloadOffsetPattern}
            onDownloadTiledPreview={downloadTiledPreview}
            onBulkDownload={handleBulkDownload}
            onGenerateLineArt={handleGenerateLineArt}
            onExtractElements={extractElements}
            onUpdatePatternCategory={handleUpdatePatternCategory}
            onOpenSeamlessModal={handleOpenSeamlessModal}
            onOpenSeamRepair={handleOpenSeamRepair}
            onOpenMotifPromptModal={(id?: string) => handleOpenMotifPromptModal('pattern', id)}
            onCopyPrompt={handleCopyPrompt}
            onCopyPatternJson={handleCopyPatternJson}
            onImportCustomPattern={handleImportCustomPattern}
            isGeneratingLineArt={isGeneratingLineArt}
            isExtracting={isExtracting}
            isGenerating={isGenerating}
            isOffsetMode={isOffsetMode}
            setIsOffsetMode={setIsOffsetMode}
            showSeamGuides={showSeamGuides}
            setShowSeamGuides={setShowSeamGuides}
            activePreviewType={activePreviewType}
            setActivePreviewType={setActivePreviewType}
            offsetColorUrl={offsetColorUrl}
            offsetLineArtUrl={offsetLineArtUrl}
            previewScale={previewScale}
            setPreviewScale={setPreviewScale}
            regenComment={regenComment}
            setRegenComment={setRegenComment}
            isPromptCopied={isPromptCopied}
            isCopiedPatternJson={isCopiedPatternJson}
            onSwitchToGeneration={() => setActiveStage('generation')}
          />
        )}
      </main>

      {isGalleryOpen && (
        <GalleryOverlay 
          collections={savedCollections}
          onClose={() => setIsGalleryOpen(false)}
          onLoad={loadCollection}
          onDelete={deleteSavedCollection}
        />
      )}

      {isSeamRepairOpen && (selectedPattern || patterns[0]) && (
        <SeamRepairModal
          pattern={selectedPattern || patterns[0]}
          context={context || generateFallbackContext(config || {})}
          isOpen={isSeamRepairOpen}
          onClose={() => setIsSeamRepairOpen(false)}
          onApplyRepairedPattern={handleApplyRepairedPattern}
        />
      )}

      <PromptExportModal
        isOpen={isPromptExportOpen}
        onClose={() => setIsPromptExportOpen(false)}
        context={context}
        plannedPlans={plannedPlans}
        patterns={patterns}
        config={config}
        hasReferenceImage={!!referenceImage}
        onUpdatePatternCategory={handleUpdatePatternCategory}
        onUpdatePlanCategory={handleUpdatePlanCategory}
      />

      <SeamlessDetectorModal
        isOpen={isSeamlessModalOpen}
        onClose={() => setIsSeamlessModalOpen(false)}
        patterns={patterns}
        initialPattern={seamlessInitialPattern}
        onApplyTileToPattern={handleApplySeamlessTile}
        onAddAsNewPattern={handleAddSeamlessAsNew}
      />

      {/* Developer Mode Interceptor, Console & Motif/Pattern Prompt Inspector */}
      {activeGeneration && isInterceptorModalVisible && (
        <AiRequestInterceptorModal 
          ticket={interceptTicket}
          activeGeneration={activeGeneration}
          onClose={() => {
            setIsInterceptorModalVisible(false);
            devModeService.dismissActiveGeneration();
          }}
          onMinimize={() => setIsInterceptorModalVisible(false)}
          onSwitchToStudio={() => {
            setIsInterceptorModalVisible(false);
            devModeService.dismissActiveGeneration();
            setActiveStage('studio');
            setLayoutMode('studio');
          }}
        />
      )}
      {/* Floating Generation Status Pill (when minimized or background generating) */}
      {activeGeneration && !isInterceptorModalVisible && (
        <div className="fixed bottom-16 right-4 z-50 animate-in slide-in-from-bottom duration-300">
          {activeGeneration.status === 'intercepting' && (
            <div 
              onClick={() => setIsInterceptorModalVisible(true)}
              className="bg-stone-900/95 border-2 border-amber-500 shadow-2xl rounded-2xl p-3 flex items-center gap-3 cursor-pointer hover:bg-stone-850 hover:border-amber-400 transition-all backdrop-blur-md max-w-sm"
              title="Click to open request inspector and launch in AI"
            >
              <div className="w-8 h-8 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0 font-bold">
                ⏸️
              </div>
              <div className="flex-1 min-w-0 pr-1">
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] font-black uppercase text-amber-400 tracking-wider">Awaiting Confirmation</span>
                  <span className="text-[10px] text-stone-400 font-mono">• {activeGeneration.model}</span>
                </div>
                <p className="text-xs font-bold text-stone-100 truncate">
                  {activeGeneration.title}
                </p>
                <p className="text-[10px] text-amber-300 font-semibold">
                  Click to approve and launch in AI
                </p>
              </div>
            </div>
          )}

          {activeGeneration.status === 'generating' && (
            <div 
              onClick={() => setIsInterceptorModalVisible(true)}
              className="bg-stone-900/95 border border-amber-500/60 shadow-2xl rounded-2xl p-3 flex items-center gap-3 cursor-pointer hover:bg-stone-850 hover:border-amber-400 transition-all backdrop-blur-md max-w-sm"
              title="Click to expand request inspector"
            >
              <div className="w-8 h-8 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0">
                <Loader2 size={16} className="animate-spin text-amber-400" />
              </div>
              <div className="flex-1 min-w-0 pr-1">
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] font-black uppercase text-amber-400 tracking-wider">Gemini AI</span>
                  <span className="text-[10px] text-stone-400 font-mono">• {activeGeneration.model}</span>
                </div>
                <p className="text-xs font-bold text-stone-100 truncate">
                  {activeGeneration.title}
                </p>
                <p className="text-[10px] text-amber-200/70">
                  Generating image... Click to inspect
                </p>
              </div>
            </div>
          )}

          {activeGeneration.status === 'success' && activeGeneration.resultImageUrl && (
            <div 
              className="bg-stone-900/95 border border-emerald-500/60 shadow-2xl rounded-2xl p-3 flex items-center gap-3 backdrop-blur-md max-w-md animate-in fade-in"
            >
              <img 
                src={activeGeneration.resultImageUrl} 
                alt="" 
                className="w-12 h-12 rounded-xl object-cover border-2 border-emerald-500/60 shadow-md shrink-0 cursor-pointer hover:scale-105 transition-transform"
                onClick={() => setIsInterceptorModalVisible(true)}
              />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1">
                  <Check size={12} className="text-emerald-400" />
                  <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-wider">Successfully Created!</span>
                </div>
                <p className="text-xs font-bold text-stone-100 truncate">
                  {activeGeneration.title}
                </p>
                <div className="flex items-center gap-2 mt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveStage('studio');
                      setLayoutMode('studio');
                      devModeService.dismissActiveGeneration();
                    }}
                    className="text-[11px] font-bold text-amber-400 hover:text-amber-300 underline cursor-pointer"
                  >
                    To Studio →
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsInterceptorModalVisible(true)}
                    className="text-[11px] text-stone-400 hover:text-stone-200 underline cursor-pointer"
                  >
                    Inspector
                  </button>
                </div>
              </div>
              <button
                type="button"
                onClick={() => devModeService.dismissActiveGeneration()}
                className="p-1 text-stone-400 hover:text-stone-200 rounded-lg cursor-pointer"
                title="Dismiss notice"
              >
                <X size={15} />
              </button>
            </div>
          )}
        </div>
      )}
      {isDevConsoleOpen && (
        <DevConsoleModal 
          isOpen={isDevConsoleOpen} 
          onClose={() => setIsDevConsoleOpen(false)}
          onOpenMotifPromptModal={(type, id) => {
            setIsDevConsoleOpen(false);
            handleOpenMotifPromptModal(type, id);
          }}
          plannedPlans={plannedPlans}
          patterns={patterns}
          context={context}
          config={config}
          onUpdatePlan={handleUpdateFullPlan}
          onUpdatePattern={handleUpdateFullPattern}
          onGenerateSingleFromModal={handleGenerateSingleFromModal}
          onSelectPattern={setSelectedPattern}
          onSwitchToStudio={() => {
            setActiveStage('studio');
            setLayoutMode('studio');
          }}
        />
      )}
      {isMotifPromptModalOpen && (
        <MotifPatternPromptModal
          isOpen={isMotifPromptModalOpen}
          onClose={() => setIsMotifPromptModalOpen(false)}
          plannedPlans={plannedPlans}
          patterns={patterns}
          context={context}
          config={config}
          initialSelection={motifPromptSelection}
          onUpdatePlan={handleUpdateFullPlan}
          onUpdatePattern={handleUpdateFullPattern}
          onGenerateSingleFromModal={handleGenerateSingleFromModal}
          onGenerateFullCollection={generateFullCollection}
          onSelectPattern={setSelectedPattern}
          onSwitchToStudio={() => {
            setActiveStage('studio');
            setLayoutMode('studio');
          }}
        />
      )}

      {/* Floating Developer Mode Status Badge */}
      {devSettings.isEnabled && (
        <div className="fixed bottom-4 right-4 z-40 bg-stone-950/95 text-amber-300 border border-amber-500/50 px-3 py-1.5 rounded-xl shadow-2xl backdrop-blur-md flex items-center gap-2 text-xs font-mono">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
          <span className="font-bold text-amber-400">DEV MODE (ON)</span>
          <span className="text-stone-400 text-[11px] hidden md:inline">
            ({devSettings.interceptRequests ? 'Inspector ON' : 'Logging'})
          </span>

          <div className="flex items-center gap-1.5 ml-1 font-sans">
            <button
              type="button"
              onClick={() => {
                devModeService.updateSettings({ isEnabled: false, interceptRequests: false });
                devModeService.dismissActiveGeneration();
              }}
              className="px-2 py-0.5 bg-red-500/20 hover:bg-red-500/35 text-red-300 hover:text-red-100 border border-red-500/40 rounded text-[11px] font-bold cursor-pointer transition-colors flex items-center gap-1"
              title="Disable Developer Mode completely"
            >
              <X size={11} />
              <span>Turn Off</span>
            </button>

            <button
              type="button"
              onClick={() => setIsDevConsoleOpen(true)}
              className="px-2 py-0.5 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 rounded text-[11px] font-bold cursor-pointer transition-colors"
              title="Open Developer Console"
            >
              Console
            </button>

            <button
              type="button"
              onClick={() => handleOpenMotifPromptModal('motif')}
              className="px-2 py-0.5 bg-stone-900 hover:bg-stone-800 text-stone-200 border border-stone-700 hover:border-amber-400 rounded text-[11px] font-bold cursor-pointer transition-colors"
              title="Open motif prompts"
            >
              Motifs ({plannedPlans.length})
            </button>

            {patterns.length > 0 && (
              <button
                type="button"
                onClick={() => handleOpenMotifPromptModal('pattern')}
                className="px-2 py-0.5 bg-stone-900 hover:bg-stone-800 text-stone-200 border border-stone-700 hover:border-amber-400 rounded text-[11px] font-bold cursor-pointer transition-colors"
                title="Open pattern prompts"
              >
                Patterns ({patterns.length})
              </button>
            )}
          </div>
        </div>
      )}

      <input type="file" ref={fileInputRef} onChange={handleFileUpload} accept="image/*" className="hidden" />
    </div>
  );
};

export default App;
