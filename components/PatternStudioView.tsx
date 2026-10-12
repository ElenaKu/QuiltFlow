import React, { useState, useMemo, useRef, useEffect } from 'react';
import { 
  Sparkles, 
  Download, 
  Trash2, 
  Lock, 
  Unlock, 
  RefreshCw, 
  Grid, 
  Box, 
  Layers, 
  Maximize, 
  Eye, 
  ZoomIn, 
  ZoomOut, 
  Move, 
  Crosshair, 
  Check, 
  Copy, 
  FileJson, 
  Plus, 
  Sliders, 
  Eraser, 
  ExternalLink,
  ChevronDown,
  ChevronRight,
  AlertTriangle,
  PackageCheck,
  Terminal,
  PanelLeftClose,
  PanelLeft,
  X,
  Share2
} from 'lucide-react';
import { 
  FabricPattern, 
  FabricCategory, 
  CollectionConfig, 
  CollectionContext 
} from '../types';
import { generateOffsetImage } from '../services/imageUtils';

export interface PatternStudioViewProps {
  patterns: FabricPattern[];
  selectedPattern: FabricPattern | null;
  context: CollectionContext | null;
  onSelectPattern: (pattern: FabricPattern | null) => void;
  onRegenerateSingle: (pattern: FabricPattern, comment?: string) => void;
  onToggleLock: (id: string) => void;
  onDeletePattern: (id: string) => void;
  onBulkDeletePatterns: (ids: string[]) => void;
  onDownloadPattern: (pattern: FabricPattern, isLineArt?: boolean) => void;
  onDownloadOffsetPattern: (pattern: FabricPattern, isLineArt?: boolean) => void;
  onDownloadTiledPreview: (pattern: FabricPattern, scale: number, isLineArt?: boolean, isOffset?: boolean) => void;
  onBulkDownload: (patterns: FabricPattern[]) => void;
  onGenerateLineArt: (pattern: FabricPattern) => void;
  onExtractElements: (pattern: FabricPattern) => void;
  onUpdatePatternCategory: (patternId: string, category: FabricCategory) => void;
  onOpenSeamlessModal: (pattern?: FabricPattern) => void;
  onOpenSeamRepair: () => void;
  onCopyPrompt: (text: string) => void;
  onCopyPatternJson: (pattern: FabricPattern) => void;
  onImportCustomPattern: (file: File) => void;
  isGeneratingLineArt: boolean;
  isExtracting: boolean;
  isGenerating: boolean;
  isOffsetMode: boolean;
  setIsOffsetMode: React.Dispatch<React.SetStateAction<boolean>>;
  showSeamGuides: boolean;
  setShowSeamGuides: React.Dispatch<React.SetStateAction<boolean>>;
  activePreviewType: 'color' | 'lineArt';
  setActivePreviewType: (type: 'color' | 'lineArt') => void;
  offsetColorUrl: string | null;
  offsetLineArtUrl: string | null;
  previewScale: number;
  setPreviewScale: (scale: number) => void;
  regenComment: string;
  setRegenComment: (comment: string) => void;
  isPromptCopied: boolean;
  isCopiedPatternJson: boolean;
  onOpenMotifPromptModal?: (id?: string) => void;
  onSwitchToGeneration: () => void;
}

export const PatternStudioView: React.FC<PatternStudioViewProps> = ({
  patterns,
  selectedPattern,
  context,
  onSelectPattern,
  onRegenerateSingle,
  onToggleLock,
  onDeletePattern,
  onBulkDeletePatterns,
  onDownloadPattern,
  onDownloadOffsetPattern,
  onDownloadTiledPreview,
  onBulkDownload,
  onGenerateLineArt,
  onExtractElements,
  onUpdatePatternCategory,
  onOpenSeamlessModal,
  onOpenSeamRepair,
  onOpenMotifPromptModal,
  onCopyPrompt,
  onCopyPatternJson,
  onImportCustomPattern,
  isGeneratingLineArt,
  isExtracting,
  isGenerating,
  isOffsetMode,
  setIsOffsetMode,
  showSeamGuides,
  setShowSeamGuides,
  activePreviewType,
  setActivePreviewType,
  offsetColorUrl,
  offsetLineArtUrl,
  previewScale,
  setPreviewScale,
  regenComment,
  setRegenComment,
  isPromptCopied,
  isCopiedPatternJson,
  onSwitchToGeneration,
}) => {
  const [activeCategoryFilter, setActiveCategoryFilter] = useState<string>('ALL');
  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(false);
  const [isInspectorOpen, setIsInspectorOpen] = useState<boolean>(false);
  const [canvasViewMode, setCanvasViewMode] = useState<'repeat' | 'single' | 'offset' | 'mockup'>('repeat');
  const [singleZoom, setSingleZoom] = useState<number>(100);
  const [localOffsetUrl, setLocalOffsetUrl] = useState<string | null>(null);
  const [offsetSubMode, setOffsetSubMode] = useState<'tile' | 'grid'>('tile');
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Active current pattern
  const activePattern = selectedPattern || patterns[0] || null;

  // Filtered patterns
  const filteredPatterns = useMemo(() => {
    if (activeCategoryFilter === 'ALL') return patterns;
    return patterns.filter(p => (p.category || FabricCategory.HERO) === activeCategoryFilter);
  }, [patterns, activeCategoryFilter]);

  // Handle file import
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onImportCustomPattern(file);
      e.target.value = '';
    }
  };

  const isLineArtActive = activePreviewType === 'lineArt' && !!activePattern?.lineArtUrl;
  const rawUrl = activePattern ? (isLineArtActive ? activePattern.lineArtUrl! : activePattern.url) : '';

  // Local reliable offset calculation
  useEffect(() => {
    if (!rawUrl) {
      setLocalOffsetUrl(null);
      return;
    }
    let isMounted = true;
    generateOffsetImage(rawUrl).then(url => {
      if (isMounted) setLocalOffsetUrl(url);
    }).catch(err => {
      console.warn("Offset generation failed, using raw url:", err);
      if (isMounted) setLocalOffsetUrl(rawUrl);
    });
    return () => {
      isMounted = false;
    };
  }, [rawUrl]);

  const offsetUrl = activePattern ? (localOffsetUrl || (isLineArtActive ? offsetLineArtUrl : offsetColorUrl) || rawUrl) : '';
  const displayUrl = (canvasViewMode === 'offset' || isOffsetMode) ? offsetUrl : rawUrl;

  // Seamless badge color helper
  const renderSeamlessBadge = (p: FabricPattern) => {
    const res = p.seamlessResult;
    if (res?.is_seamless || res?.seamless_flag === 'PASS') {
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-300 bg-emerald-950/80 border border-emerald-600 px-2 py-0.5 rounded-full" title="Seamless Repeat Verified">
          <Check size={11} />
          <span>PASS ({res.seamless_percent || 100}%)</span>
        </span>
      );
    }
    if (res?.status === 'ATTENTION_SEAM_DETECTED' || res?.seamless_flag === 'FAIL') {
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-300 bg-amber-950/80 border border-amber-600 px-2 py-0.5 rounded-full" title="Seam Discontinuity Detected">
          <AlertTriangle size={11} />
          <span>SEAM CHECK</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 text-[10px] font-medium text-stone-400 bg-stone-850 px-2 py-0.5 rounded-full">
        <span>UNTESTED</span>
      </span>
    );
  };

  // If no patterns exist yet
  if (patterns.length === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 bg-[#121316] text-stone-200">
        <div className="w-16 h-16 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-500 mb-4">
          <Layers size={28} />
        </div>
        <h2 className="text-xl font-serif font-bold text-stone-100 mb-2">No Patterns in Studio Yet</h2>
        <p className="text-stone-400 max-w-md text-xs mb-6 text-center leading-relaxed">
          Switch to Collection Generator to create cohesive patterns from a moodboard or import your custom fabric file.
        </p>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onSwitchToGeneration}
            className="bg-amber-600 hover:bg-amber-500 text-white px-5 py-2.5 rounded-xl font-bold text-xs shadow-md transition-all cursor-pointer flex items-center gap-2"
          >
            <Sparkles size={14} />
            <span>Generate Collection</span>
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="bg-stone-800 hover:bg-stone-700 text-stone-200 border border-stone-700 px-4 py-2.5 rounded-xl font-bold text-xs transition-all cursor-pointer flex items-center gap-2"
          >
            <Plus size={14} />
            <span>Import Pattern File</span>
          </button>
          <input 
            type="file" 
            ref={fileInputRef} 
            onChange={handleFileChange} 
            accept="image/*" 
            className="hidden" 
          />
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col h-full bg-[#111214] text-stone-200 overflow-hidden select-none">
      
      {/* 1. COMPACT TOP TOOLBAR (ALL SETTINGS ON TOP WITH SMALL TYPOGRAPHY) */}
      <header className="h-13 bg-stone-900/95 border-b border-stone-800 px-4 flex items-center justify-between gap-3 flex-shrink-0 z-30">
        
        {/* Left: Filmstrip Toggle & Pattern Dropdown */}
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setIsSidebarOpen(!isSidebarOpen)}
            className={`p-1.5 rounded-lg border transition-colors cursor-pointer flex items-center gap-1 text-[11px] font-bold ${
              isSidebarOpen 
                ? 'bg-amber-500/20 text-amber-300 border-amber-500/40' 
                : 'bg-stone-800 hover:bg-stone-750 text-stone-300 border-stone-700'
            }`}
            title="Toggle Pattern Catalog Strip"
          >
            {isSidebarOpen ? <PanelLeftClose size={14} /> : <PanelLeft size={14} />}
            <span className="hidden sm:inline font-mono">({patterns.length})</span>
          </button>

          {/* Quick Pattern Switcher */}
          {activePattern && (
            <div className="relative group">
              <div className="flex items-center gap-2 bg-stone-850 hover:bg-stone-800 border border-stone-750 px-2.5 py-1 rounded-xl cursor-pointer transition-colors">
                <img 
                  src={activePattern.url} 
                  alt={activePattern.name} 
                  className="w-5 h-5 rounded-md object-cover border border-stone-700" 
                />
                <span className="text-xs font-bold text-stone-200 max-w-[140px] truncate">
                  {activePattern.name}
                </span>
                <span className="text-[10px] uppercase font-mono px-1.5 py-0.2 bg-amber-500/20 text-amber-300 rounded font-bold border border-amber-500/30">
                  {activePattern.category}
                </span>
                <ChevronDown size={13} className="text-stone-400" />
              </div>

              {/* Dropdown Menu */}
              <div className="absolute left-0 top-full mt-1 w-64 bg-stone-900 border border-stone-700 rounded-xl shadow-2xl p-1.5 hidden group-hover:block z-50 max-h-80 overflow-y-auto">
                {patterns.map(p => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onSelectPattern(p)}
                    className={`w-full flex items-center gap-2 p-1.5 rounded-lg text-left transition-colors cursor-pointer ${
                      p.id === activePattern.id ? 'bg-amber-600/30 text-amber-200 border border-amber-500/40' : 'hover:bg-stone-800 text-stone-300'
                    }`}
                  >
                    <img src={p.url} alt={p.name} className="w-7 h-7 rounded object-cover border border-stone-700" />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold truncate">{p.name}</p>
                      <p className="text-[10px] text-stone-400 capitalize">{p.category}</p>
                    </div>
                    {p.id === activePattern.id && <Check size={13} className="text-amber-400" />}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* View Modes Switcher (Compact, text-[11px]) */}
          <div className="flex items-center bg-stone-950 p-0.5 rounded-lg border border-stone-800 text-[11px] font-bold">
            <button
              type="button"
              onClick={() => { setCanvasViewMode('repeat'); setIsOffsetMode(false); }}
              className={`px-2.5 py-1 rounded-md transition-all cursor-pointer ${
                canvasViewMode === 'repeat' && !isOffsetMode
                  ? 'bg-amber-600 text-white shadow-2xs'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              Wallpaper Repeat
            </button>
            <button
              type="button"
              onClick={() => { setCanvasViewMode('single'); setIsOffsetMode(false); }}
              className={`px-2.5 py-1 rounded-md transition-all cursor-pointer ${
                canvasViewMode === 'single'
                  ? 'bg-amber-600 text-white shadow-2xs'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              1:1 Tile
            </button>
            <button
              type="button"
              onClick={() => { setCanvasViewMode('offset'); setIsOffsetMode(true); }}
              className={`px-2.5 py-1 rounded-md transition-all cursor-pointer ${
                canvasViewMode === 'offset' || isOffsetMode
                  ? 'bg-amber-600 text-white shadow-2xs'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
              title="Shift 50% horizontally & vertically to inspect outer seams at center"
            >
              Offset 50% Seams
            </button>
            <button
              type="button"
              onClick={() => { setCanvasViewMode('mockup'); setIsOffsetMode(false); }}
              className={`px-2.5 py-1 rounded-md transition-all cursor-pointer ${
                canvasViewMode === 'mockup'
                  ? 'bg-amber-600 text-white shadow-2xs'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              Quilt Mockup
            </button>
          </div>
        </div>

        {/* Center: Outline / Color Toggle & Seamless Badge */}
        <div className="hidden lg:flex items-center gap-3">
          <div className="flex items-center bg-stone-950 p-0.5 rounded-lg border border-stone-800 text-[11px] font-bold">
            <button
              type="button"
              onClick={() => setActivePreviewType('color')}
              className={`px-2 py-0.5 rounded-md transition-all cursor-pointer ${
                activePreviewType === 'color' ? 'bg-stone-800 text-white' : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              Color Print
            </button>
            <button
              type="button"
              onClick={() => {
                if (!activePattern?.lineArtUrl) {
                  onGenerateLineArt(activePattern!);
                } else {
                  setActivePreviewType('lineArt');
                }
              }}
              className={`px-2 py-0.5 rounded-md transition-all cursor-pointer flex items-center gap-1 ${
                activePreviewType === 'lineArt' ? 'bg-stone-800 text-white' : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              {isGeneratingLineArt ? <RefreshCw size={11} className="animate-spin text-amber-400" /> : null}
              <span>Line Art Outline</span>
            </button>
          </div>

          {activePattern && renderSeamlessBadge(activePattern)}
        </div>

        {/* Right: Quick Action Workspace Links & Export */}
        <div className="flex items-center gap-2">
          {/* Seam Eraser Button */}
          <button
            type="button"
            onClick={onOpenSeamRepair}
            className="bg-amber-600 hover:bg-amber-500 text-white px-3 py-1.5 rounded-xl font-bold text-xs shadow-md transition-all cursor-pointer flex items-center gap-1.5"
            title="Open Seam Eraser to fix seam lines with AI infill"
          >
            <Eraser size={13} />
            <span>Seam Eraser</span>
          </button>

          {/* Quality 2D-FFT Check Button */}
          <button
            type="button"
            onClick={() => onOpenSeamlessModal(activePattern!)}
            className="bg-stone-800 hover:bg-stone-750 text-stone-200 border border-stone-700 px-3 py-1.5 rounded-xl font-bold text-xs transition-all cursor-pointer flex items-center gap-1.5"
            title="Inspect 2D-FFT seamless quality"
          >
            <Sparkles size={13} className="text-amber-400" />
            <span className="hidden sm:inline">Quality Check</span>
          </button>

          {/* Prompt Studio Button */}
          {onOpenMotifPromptModal && (
            <button
              type="button"
              onClick={() => onOpenMotifPromptModal(activePattern?.id)}
              className="bg-stone-800 hover:bg-stone-750 text-stone-200 border border-stone-700 px-2.5 py-1.5 rounded-xl font-bold text-xs transition-all cursor-pointer flex items-center gap-1"
              title="Tune prompt and motifs"
            >
              <Terminal size={13} className="text-amber-400" />
              <span className="hidden md:inline">Prompts</span>
            </button>
          )}

          {/* Inspector Panel Toggle */}
          <button
            type="button"
            onClick={() => setIsInspectorOpen(!isInspectorOpen)}
            className={`p-1.5 rounded-lg border text-xs font-bold transition-colors cursor-pointer ${
              isInspectorOpen ? 'bg-amber-500/20 text-amber-300 border-amber-500/40' : 'bg-stone-800 text-stone-400 border-stone-700 hover:text-white'
            }`}
            title="Pattern Details & Specification Panel"
          >
            <Sliders size={14} />
          </button>
        </div>
      </header>

      {/* 2. SUB-TOOLBAR FOR VIEW CONTROLS & DENSITY (COMPACT, 38px) */}
      <div className="h-9.5 bg-stone-900/60 border-b border-stone-800/80 px-4 flex items-center justify-between text-xs text-stone-400 z-20">
        
        {/* Left: Repeat Density / Zoom */}
        <div className="flex items-center gap-4">
          {canvasViewMode === 'repeat' && (
            <div className="flex items-center gap-2 text-[11px]">
              <span className="font-bold text-stone-300">Repeat Density:</span>
              <div className="flex items-center gap-1">
                {[
                  { scale: 50, label: '2×2' },
                  { scale: 33, label: '3×3' },
                  { scale: 25, label: '4×4' },
                  { scale: 15, label: '6×6' }
                ].map(preset => (
                  <button
                    key={preset.scale}
                    type="button"
                    onClick={() => setPreviewScale(preset.scale)}
                    className={`px-2 py-0.5 rounded text-[10px] font-bold transition-all cursor-pointer ${
                      previewScale === preset.scale
                        ? 'bg-amber-600 text-white'
                        : 'bg-stone-800 text-stone-400 hover:bg-stone-750 hover:text-white'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
              <input 
                type="range" 
                min="8" 
                max="80" 
                value={previewScale} 
                onChange={(e) => setPreviewScale(Number(e.target.value))}
                className="w-24 accent-amber-500 cursor-pointer h-1 bg-stone-700 rounded-lg ml-2"
              />
              <span className="font-mono text-stone-300 w-8">{previewScale}%</span>
            </div>
          )}

          {canvasViewMode === 'offset' && (
            <div className="flex items-center gap-3 text-[11px]">
              <button
                type="button"
                onClick={() => setOffsetSubMode(offsetSubMode === 'tile' ? 'grid' : 'tile')}
                className="px-2 py-0.5 bg-stone-800 hover:bg-stone-750 text-stone-200 rounded font-bold transition-colors cursor-pointer"
              >
                {offsetSubMode === 'tile' ? 'Switch to 2x2 Grid' : 'Switch to 1:1 Tile'}
              </button>
              <button
                type="button"
                onClick={() => setShowSeamGuides(!showSeamGuides)}
                className={`px-2 py-0.5 rounded font-bold cursor-pointer ${
                  showSeamGuides ? 'bg-amber-500/20 text-amber-300' : 'text-stone-500 hover:text-stone-300'
                }`}
              >
                Seam Crosshair: {showSeamGuides ? 'ON' : 'OFF'}
              </button>
            </div>
          )}

          {canvasViewMode === 'single' && (
            <div className="flex items-center gap-2 text-[11px]">
              <span className="font-bold text-stone-300">Tile Zoom:</span>
              <button type="button" onClick={() => setSingleZoom(prev => Math.max(50, prev - 25))} className="p-1 hover:text-white cursor-pointer"><ZoomOut size={12} /></button>
              <span className="font-mono text-stone-300 w-8 text-center">{singleZoom}%</span>
              <button type="button" onClick={() => setSingleZoom(prev => Math.min(250, prev + 25))} className="p-1 hover:text-white cursor-pointer"><ZoomIn size={12} /></button>
              <button type="button" onClick={() => setSingleZoom(100)} className="text-[10px] text-stone-500 hover:text-stone-300 px-1 cursor-pointer">100%</button>
            </div>
          )}
        </div>

        {/* Right: Quick Download Actions */}
        {activePattern && (
          <div className="flex items-center gap-2 text-[11px]">
            <button
              type="button"
              onClick={() => onDownloadPattern(activePattern, isLineArtActive)}
              className="text-stone-300 hover:text-white flex items-center gap-1 cursor-pointer px-2 py-0.5 rounded hover:bg-stone-800 transition-colors"
              title="Download standard 1:1 tile"
            >
              <Download size={12} />
              <span>Download Tile (1:1)</span>
            </button>

            <button
              type="button"
              onClick={() => onDownloadOffsetPattern(activePattern, isLineArtActive)}
              className="text-amber-400 hover:text-amber-300 flex items-center gap-1 cursor-pointer px-2 py-0.5 rounded hover:bg-stone-800 transition-colors"
              title="Download 50% offset tile for Photoshop seam checking"
            >
              <Move size={12} />
              <span>Offset 50%</span>
            </button>

            <button
              type="button"
              onClick={() => onDownloadTiledPreview(activePattern, previewScale, isLineArtActive, isOffsetMode)}
              className="bg-stone-800 hover:bg-stone-700 text-stone-200 px-2.5 py-0.5 rounded font-bold flex items-center gap-1 cursor-pointer transition-colors"
              title="Download 2048px textile sheet preview"
            >
              <Maximize size={12} />
              <span>Full Yardage Sheet</span>
            </button>
          </div>
        )}
      </div>

      {/* 3. MAIN WORKSPACE: PATTERN OCCUPIES 85-90% OF SCREEN */}
      <div className="flex-1 flex overflow-hidden relative">
        
        {/* COLLAPSIBLE LEFT CATALOG (DRAWER OR COMPACT FILMSTRIP) */}
        {isSidebarOpen && (
          <div className="w-64 border-r border-stone-800 bg-stone-900/95 flex flex-col flex-shrink-0 z-20 h-full overflow-hidden">
            <div className="p-3 border-b border-stone-800 flex items-center justify-between">
              <span className="text-xs font-bold font-serif text-stone-200">Catalog ({patterns.length})</span>
              <button 
                type="button" 
                onClick={() => setIsSidebarOpen(false)}
                className="p-1 text-stone-400 hover:text-white rounded cursor-pointer"
              >
                <X size={14} />
              </button>
            </div>

            {/* Category Filter */}
            <div className="p-2 border-b border-stone-800 flex items-center gap-1 overflow-x-auto no-scrollbar text-[10px]">
              {['ALL', FabricCategory.HERO, FabricCategory.SECONDARY, FabricCategory.GEOMETRIC, FabricCategory.NOVELTY].map(cat => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveCategoryFilter(cat)}
                  className={`px-2 py-0.5 rounded font-bold whitespace-nowrap cursor-pointer ${
                    activeCategoryFilter === cat ? 'bg-amber-600 text-white' : 'bg-stone-800 text-stone-400 hover:text-white'
                  }`}
                >
                  {cat === 'ALL' ? 'All' : cat}
                </button>
              ))}
            </div>

            {/* List */}
            <div className="flex-1 p-2 space-y-1.5 overflow-y-auto">
              {filteredPatterns.map(p => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onSelectPattern(p)}
                  className={`w-full flex items-center gap-2 p-2 rounded-xl text-left transition-all cursor-pointer border ${
                    p.id === activePattern?.id 
                      ? 'bg-amber-600/20 border-amber-500/50 text-white shadow-2xs' 
                      : 'bg-stone-850 border-stone-800 text-stone-400 hover:bg-stone-800'
                  }`}
                >
                  <img src={p.url} alt={p.name} className="w-10 h-10 rounded-lg object-cover border border-stone-700" />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold truncate">{p.name}</p>
                    <p className="text-[10px] text-stone-500 capitalize">{p.category}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* PRIMARY CANVAS VIEW (MAXIMUM IMMERSIVE VIEWPORT) */}
        <div className="flex-1 relative overflow-hidden flex items-center justify-center p-3 bg-[#0d0e10]">
          
          {/* REPEAT WALLPAPER VIEW */}
          {canvasViewMode === 'repeat' && !isOffsetMode && (
            <div className="w-full h-full rounded-2xl overflow-hidden shadow-2xl border border-stone-850 relative bg-stone-950">
              <div 
                className="w-full h-full transition-all"
                style={{
                  backgroundImage: `url(${displayUrl})`,
                  backgroundSize: `${previewScale}%`,
                  backgroundPosition: 'center',
                  backgroundRepeat: 'repeat'
                }}
              />
            </div>
          )}

          {/* 50% OFFSET SEAM INSPECTOR VIEW */}
          {(canvasViewMode === 'offset' || isOffsetMode) && (
            <div className="w-full h-full flex flex-col items-center justify-center p-2 overflow-hidden relative">
              {offsetSubMode === 'tile' ? (
                /* 1:1 Single Offset Tile */
                <div className="flex-1 w-full flex items-center justify-center overflow-auto p-4">
                  <div 
                    className="rounded-2xl overflow-hidden shadow-2xl border-4 border-amber-500/90 bg-white relative transition-transform duration-200 select-none flex-shrink-0"
                    style={{
                      width: `${Math.min(540 * (singleZoom / 100), 1400)}px`,
                      height: `${Math.min(540 * (singleZoom / 100), 1400)}px`,
                      maxWidth: '90vw',
                      maxHeight: '78vh',
                      aspectRatio: '1/1'
                    }}
                  >
                    <img 
                      src={displayUrl} 
                      alt={activePattern?.name} 
                      className="w-full h-full object-cover block pointer-events-none" 
                    />

                    {/* Precise Center Seam Guides */}
                    {showSeamGuides && (
                      <div className="absolute inset-0 pointer-events-none z-10">
                        <div className="absolute top-0 bottom-0 left-1/2 w-[2px] -translate-x-1/2 border-r-2 border-dashed border-amber-400" />
                        <div className="absolute left-0 right-0 top-1/2 h-[2px] -translate-y-1/2 border-b-2 border-dashed border-amber-400" />
                        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-amber-600/95 text-white text-[10px] font-bold px-3 py-1 rounded-full shadow-lg border border-white/80">
                          Seam Intersection (+)
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                /* 2x2 Offset Grid */
                <div className="flex-1 w-full rounded-2xl overflow-hidden shadow-inner border border-stone-800 relative bg-stone-950">
                  <div 
                    className="w-full h-full transition-all"
                    style={{
                      backgroundImage: `url(${displayUrl})`,
                      backgroundSize: `${previewScale}%`,
                      backgroundPosition: 'center',
                      backgroundRepeat: 'repeat'
                    }}
                  />
                </div>
              )}
            </div>
          )}

          {/* 1:1 SINGLE TILE VIEW */}
          {canvasViewMode === 'single' && (
            <div className="w-full h-full flex flex-col items-center justify-center p-4 overflow-auto">
              <div 
                className="rounded-2xl overflow-hidden shadow-2xl border-2 border-stone-700 bg-black transition-transform duration-200 max-w-[85vw] max-h-[80vh] aspect-square"
                style={{
                  transform: `scale(${singleZoom / 100})`
                }}
              >
                <img 
                  src={displayUrl} 
                  alt={activePattern?.name} 
                  className="w-full h-full object-contain block" 
                />
              </div>
            </div>
          )}

          {/* MOCKUP QUILT BLOCK VIEW */}
          {canvasViewMode === 'mockup' && (
            <div className="w-full h-full flex flex-col items-center justify-center p-6">
              <div className="bg-stone-900 p-6 rounded-3xl shadow-2xl border border-stone-800 max-w-md w-full flex flex-col items-center gap-5">
                <div className="w-full text-center">
                  <h4 className="font-serif font-bold text-stone-100 text-sm">Four-Patch Quilt Block Mockup</h4>
                  <p className="text-[11px] text-stone-400">Testing coordination with solid fabric quilt centers</p>
                </div>

                <div className="w-64 h-64 border-4 border-stone-700 rounded-2xl overflow-hidden shadow-md grid grid-cols-2 grid-rows-2">
                  <div className="w-full h-full" style={{ backgroundImage: `url(${displayUrl})`, backgroundSize: 'cover' }} />
                  <div className="w-full h-full bg-stone-200 border-l border-b border-stone-400 flex items-center justify-center">
                    <span className="text-[10px] font-mono font-bold text-stone-700">CREAM SOLID</span>
                  </div>
                  <div className="w-full h-full bg-amber-200 border-r border-t border-stone-400 flex items-center justify-center">
                    <span className="text-[10px] font-mono font-bold text-amber-900">GOLD ACCENT</span>
                  </div>
                  <div className="w-full h-full" style={{ backgroundImage: `url(${displayUrl})`, backgroundSize: 'cover' }} />
                </div>
              </div>
            </div>
          )}

        </div>

        {/* COLLAPSIBLE RIGHT INSPECTOR DRAWER */}
        {isInspectorOpen && activePattern && (
          <div className="w-80 border-l border-stone-800 bg-stone-900/95 p-4 flex flex-col flex-shrink-0 z-20 h-full overflow-y-auto space-y-4">
            <div className="flex items-center justify-between border-b border-stone-800 pb-2">
              <h3 className="font-serif font-bold text-stone-200 text-sm">Pattern Specifications</h3>
              <button 
                type="button" 
                onClick={() => setIsInspectorOpen(false)}
                className="p-1 text-stone-400 hover:text-white rounded cursor-pointer"
              >
                <X size={14} />
              </button>
            </div>

            {/* Category */}
            <div>
              <label className="text-[10px] font-bold text-stone-400 uppercase tracking-widest block mb-1">
                Category
              </label>
              <select
                value={activePattern.category || FabricCategory.HERO}
                onChange={(e) => onUpdatePatternCategory(activePattern.id, e.target.value as FabricCategory)}
                className="w-full text-xs font-bold text-amber-300 bg-stone-950 border border-stone-700 rounded-lg p-2 outline-none cursor-pointer"
              >
                <option value={FabricCategory.HERO}>Hero Focal Print</option>
                <option value={FabricCategory.SECONDARY}>Secondary Floral</option>
                <option value={FabricCategory.GEOMETRIC}>Geometric Blender</option>
                <option value={FabricCategory.NOVELTY}>Novelty Accent</option>
                <option value={FabricCategory.ELEMENTS}>Isolated Elements</option>
              </select>
            </div>

            {/* Prompt */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[10px] font-bold text-stone-400 uppercase tracking-widest block">
                  Textile Prompt
                </label>
                <button
                  type="button"
                  onClick={() => onCopyPrompt(activePattern.prompt)}
                  className="text-[10px] text-amber-400 hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <Copy size={11} />
                  <span>{isPromptCopied ? 'Copied!' : 'Copy'}</span>
                </button>
              </div>
              <textarea
                value={activePattern.prompt}
                onChange={(e) => onRegenerateSingle(activePattern, e.target.value)}
                rows={4}
                className="w-full text-xs font-mono text-stone-300 p-2.5 bg-stone-950 border border-stone-800 rounded-xl leading-relaxed focus:border-amber-500 outline-none resize-none"
              />
            </div>

            {/* Re-prompt / Variation */}
            <div>
              <label className="text-[10px] font-bold text-stone-400 uppercase tracking-widest block mb-1">
                Variation Instruction
              </label>
              <div className="flex gap-2">
                <input 
                  type="text" 
                  placeholder="e.g. Lighter background, add golden foil..." 
                  value={regenComment}
                  onChange={(e) => setRegenComment(e.target.value)}
                  className="flex-1 text-xs px-2.5 py-1.5 bg-stone-950 border border-stone-800 rounded-xl text-stone-200 placeholder:text-stone-500 focus:outline-none focus:border-amber-500"
                />
                <button 
                  type="button"
                  onClick={() => onRegenerateSingle(activePattern, regenComment)}
                  disabled={isGenerating}
                  className="bg-amber-600 hover:bg-amber-500 text-white px-3 py-1.5 rounded-xl text-xs font-bold disabled:opacity-50 transition-colors flex items-center gap-1 cursor-pointer"
                >
                  {isGenerating ? <RefreshCw size={12} className="animate-spin" /> : null}
                  <span>Remix</span>
                </button>
              </div>
            </div>

            {/* Lock / Extract */}
            <div className="grid grid-cols-2 gap-2 pt-2">
              <button 
                type="button"
                onClick={() => onToggleLock(activePattern.id)}
                className={`flex items-center justify-center gap-1.5 p-2 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                  activePattern.locked ? 'bg-amber-500/20 border-amber-500/40 text-amber-300' : 'bg-stone-950 border-stone-800 text-stone-400 hover:text-white'
                }`}
              >
                {activePattern.locked ? <Lock size={12} /> : <Unlock size={12} />}
                <span>{activePattern.locked ? 'Locked' : 'Lock'}</span>
              </button>

              <button 
                type="button"
                onClick={() => onExtractElements(activePattern)}
                disabled={isExtracting}
                className="flex items-center justify-center gap-1.5 p-2 rounded-xl border border-stone-800 bg-stone-950 text-stone-300 hover:text-white text-xs font-bold transition-all disabled:opacity-50 cursor-pointer"
              >
                {isExtracting ? <RefreshCw size={12} className="animate-spin text-amber-400" /> : <Box size={12} />}
                <span>Extract Spot</span>
              </button>
            </div>

            {/* Delete button */}
            <div className="pt-3 border-t border-stone-800">
              <button
                type="button"
                onClick={() => onDeletePattern(activePattern.id)}
                className="w-full py-1.5 text-xs font-bold text-red-400 hover:bg-red-950/40 rounded-lg transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Trash2 size={13} />
                <span>Delete Pattern</span>
              </button>
            </div>
          </div>
        )}

      </div>

      {/* 4. FOOTER STATUS BAR (COMPACT, 26px) */}
      <footer className="h-6.5 bg-stone-950 border-t border-stone-850 px-4 flex items-center justify-between text-[10px] text-stone-500 font-mono flex-shrink-0">
        <span>
          Selected: <strong className="text-stone-300">{activePattern?.name}</strong> • Mode: <strong className="text-amber-400">{canvasViewMode.toUpperCase()}</strong>
        </span>
        <span>
          Resolution: <strong className="text-stone-400">{activePattern?.resolution || '1024x1024'}</strong> • Scale: <strong className="text-stone-400">{activePattern?.scale || 'Medium'}</strong>
        </span>
      </footer>

    </div>
  );
};
export default PatternStudioView;
