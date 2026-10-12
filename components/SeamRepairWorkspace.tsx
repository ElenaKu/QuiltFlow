import React, { useState, useRef, useEffect, useCallback } from 'react';
import { FabricPattern, CollectionContext } from '../types';
import { 
  Eraser, 
  Sparkles, 
  RotateCcw, 
  Undo2, 
  Check, 
  Loader2, 
  Crosshair, 
  Eye, 
  Sliders, 
  AlertCircle, 
  ZoomIn, 
  ZoomOut,
  ArrowLeft,
  Wand2,
  Layers,
  ChevronDown
} from 'lucide-react';
import { generateOffsetImage, unoffsetImage, createMaskExport } from '../services/imageUtils';
import { repairPatternWithInfill } from '../services/geminiService';

export interface SeamRepairWorkspaceProps {
  patterns: FabricPattern[];
  selectedPattern: FabricPattern | null;
  context: CollectionContext;
  onSelectPattern: (pattern: FabricPattern) => void;
  onApplyRepairedPattern: (patternId: string, newUrl: string, isOffsetSource: boolean) => void;
  onBackToStudio: () => void;
  onOpenQualityDetector: (pattern: FabricPattern) => void;
}

export const SeamRepairWorkspace: React.FC<SeamRepairWorkspaceProps> = ({
  patterns,
  selectedPattern,
  context,
  onSelectPattern,
  onApplyRepairedPattern,
  onBackToStudio,
  onOpenQualityDetector
}) => {
  const currentPattern = selectedPattern || patterns[0];
  const [editMode, setEditMode] = useState<'offset' | 'standard'>('offset');
  const [brushSize, setBrushSize] = useState<number>(36);
  const [zoomScale, setZoomScale] = useState<number>(100);
  const [customPrompt, setCustomPrompt] = useState<string>('');
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [processingStep, setProcessingStep] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Image states
  const [sourceImageUrl, setSourceImageUrl] = useState<string>('');
  const [repairedImageUrl, setRepairedImageUrl] = useState<string | null>(null);
  const [repairedTiledUrl, setRepairedTiledUrl] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'editor' | 'result'>('editor');
  const [showSeamGuides, setShowSeamGuides] = useState<boolean>(true);
  const [hasDrawnMask, setHasDrawnMask] = useState<boolean>(false);

  // Canvas refs
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const isDrawingRef = useRef<boolean>(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const historyRef = useRef<ImageData[]>([]);

  // Load the initial source image based on editMode and pattern
  useEffect(() => {
    if (!currentPattern) return;
    
    let isMounted = true;
    setRepairedImageUrl(null);
    setRepairedTiledUrl(null);
    setActiveTab('editor');
    setErrorMessage(null);
    setHasDrawnMask(false);
    historyRef.current = [];

    const loadImages = async () => {
      if (editMode === 'offset') {
        const offsetUrl = await generateOffsetImage(currentPattern.url);
        if (isMounted) setSourceImageUrl(offsetUrl);
      } else {
        if (isMounted) setSourceImageUrl(currentPattern.url);
      }
    };

    loadImages();

    return () => {
      isMounted = false;
    };
  }, [currentPattern?.id, editMode]);

  // Initialize and resize canvas
  const initCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = 1024;
    canvas.height = 1024;
    ctx.clearRect(0, 0, 1024, 1024);
    historyRef.current = [];
    setHasDrawnMask(false);
  }, []);

  useEffect(() => {
    if (activeTab === 'editor') {
      const timer = setTimeout(() => {
        initCanvas();
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [sourceImageUrl, activeTab, initCanvas]);

  const saveHistoryState = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (historyRef.current.length >= 15) {
      historyRef.current.shift();
    }
    historyRef.current.push(ctx.getImageData(0, 0, canvas.width, canvas.height));
  };

  const handleUndo = () => {
    const canvas = canvasRef.current;
    if (!canvas || historyRef.current.length === 0) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const previousState = historyRef.current.pop();
    if (previousState) {
      ctx.putImageData(previousState, 0, 0);
      setHasDrawnMask(historyRef.current.length > 0);
    }
  };

  const handleClearMask = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    historyRef.current = [];
    setHasDrawnMask(false);
  };

  // Quick auto-mask central seam crosshair (50% X and Y lines)
  const handleAutoMaskCenterCross = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    saveHistoryState();
    ctx.save();
    ctx.fillStyle = 'rgba(239, 68, 68, 0.72)';

    const w = canvas.width;
    const h = canvas.height;
    const halfW = w / 2;
    const halfH = h / 2;
    const bandSize = Math.max(brushSize, 28);

    // Vertical line through center
    ctx.fillRect(halfW - bandSize / 2, 0, bandSize, h);
    // Horizontal line through center
    ctx.fillRect(0, halfH - bandSize / 2, w, bandSize);

    ctx.restore();
    setHasDrawnMask(true);
  };

  // Drawing event handlers
  const getCanvasCoordinates = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY
    };
  };

  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    saveHistoryState();
    isDrawingRef.current = true;
    const { x, y } = getCanvasCoordinates(e);
    lastPointRef.current = { x, y };

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.72)';
    ctx.fillStyle = 'rgba(239, 68, 68, 0.72)';
    ctx.lineWidth = brushSize;

    ctx.beginPath();
    ctx.arc(x, y, brushSize / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    setHasDrawnMask(true);
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !lastPointRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { x, y } = getCanvasCoordinates(e);

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.72)';
    ctx.lineWidth = brushSize;

    ctx.beginPath();
    ctx.moveTo(lastPointRef.current.x, lastPointRef.current.y);
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.restore();

    lastPointRef.current = { x, y };
  };

  const stopDrawing = () => {
    isDrawingRef.current = false;
    lastPointRef.current = null;
  };

  // Perform AI generative infill repair
  const handleSynthesizeRepair = async () => {
    if (!canvasRef.current || !sourceImageUrl || !currentPattern) return;

    setIsProcessing(true);
    setErrorMessage(null);
    setProcessingStep('Preparing binary seam mask & raster composite...');

    try {
      const { compositeDataUrl, maskDataUrl } = await createMaskExport(
        sourceImageUrl,
        canvasRef.current
      );

      setProcessingStep('Synthesizing seamless blend with Gemini AI...');

      const repairedDataUrl = await repairPatternWithInfill(
        compositeDataUrl,
        maskDataUrl,
        context,
        currentPattern,
        customPrompt || 'Flawlessly blend and inpaint the erased seam. Keep patterns seamless and continuous.'
      );

      setProcessingStep('Synthesized! Generating repeat preview...');

      let finalNormalizedUrl = repairedDataUrl;
      if (editMode === 'offset') {
        finalNormalizedUrl = await unoffsetImage(repairedDataUrl);
      }

      setRepairedImageUrl(finalNormalizedUrl);
      setRepairedTiledUrl(finalNormalizedUrl);
      setActiveTab('result');
    } catch (err: any) {
      console.error('Seam inpainting error:', err);
      setErrorMessage(err.message || 'AI infill generation failed. Please try again or adjust your prompt.');
    } finally {
      setIsProcessing(false);
      setProcessingStep('');
    }
  };

  // Save changes
  const handleApplyChanges = () => {
    if (!repairedImageUrl || !currentPattern) return;
    onApplyRepairedPattern(currentPattern.id, repairedImageUrl, editMode === 'offset');
    onBackToStudio();
  };

  if (!currentPattern) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 bg-stone-50">
        <div className="text-center max-w-md">
          <AlertCircle size={40} className="mx-auto text-stone-400 mb-3" />
          <h2 className="text-lg font-serif font-bold text-stone-800 mb-1">No Pattern Selected</h2>
          <p className="text-xs text-stone-500 mb-4">Please select or generate a pattern first to use Seam Eraser.</p>
          <button
            type="button"
            onClick={onBackToStudio}
            className="px-4 py-2 bg-stone-900 text-white rounded-xl text-xs font-bold hover:bg-stone-800 transition-colors"
          >
            Back to Pattern Studio
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col h-full bg-[#141416] text-stone-200 overflow-hidden select-none">
      
      {/* 1. COMPACT TOP TOOLBAR (SMALL TYPOGRAPHY, MAXIMUM WORKSPACE) */}
      <header className="h-13 bg-stone-900/95 border-b border-stone-800 px-4 flex items-center justify-between gap-3 flex-shrink-0 z-30">
        
        {/* Left: Navigation & Pattern Selector */}
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onBackToStudio}
            className="p-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 hover:text-white transition-colors cursor-pointer flex items-center gap-1 text-[11px] font-bold"
            title="Return to Pattern Studio"
          >
            <ArrowLeft size={14} />
            <span className="hidden sm:inline">Studio</span>
          </button>

          <div className="h-4 w-[1px] bg-stone-700 hidden sm:block" />

          {/* Pattern Dropdown */}
          <div className="relative group">
            <div className="flex items-center gap-2 bg-stone-850 hover:bg-stone-800 border border-stone-700/80 px-2.5 py-1 rounded-xl cursor-pointer transition-colors">
              <img 
                src={currentPattern.url} 
                alt={currentPattern.name} 
                className="w-5 h-5 rounded-md object-cover border border-stone-600"
              />
              <span className="text-xs font-bold text-stone-200 max-w-[130px] truncate">
                {currentPattern.name}
              </span>
              <span className="text-[10px] uppercase font-mono px-1.5 py-0.2 bg-amber-500/20 text-amber-300 rounded font-bold border border-amber-500/30">
                {currentPattern.category}
              </span>
              <ChevronDown size={13} className="text-stone-400" />
            </div>

            {/* Pattern Switcher Menu */}
            <div className="absolute left-0 top-full mt-1 w-64 bg-stone-900 border border-stone-700 rounded-xl shadow-2xl p-1.5 hidden group-hover:block z-50 max-h-80 overflow-y-auto">
              <div className="text-[10px] font-bold uppercase tracking-wider text-stone-400 px-2 py-1">
                Select Pattern ({patterns.length})
              </div>
              {patterns.map(p => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onSelectPattern(p)}
                  className={`w-full flex items-center gap-2 p-1.5 rounded-lg text-left transition-colors cursor-pointer ${
                    p.id === currentPattern.id ? 'bg-amber-600/30 text-amber-200 border border-amber-500/40' : 'hover:bg-stone-800 text-stone-300'
                  }`}
                >
                  <img src={p.url} alt={p.name} className="w-7 h-7 rounded object-cover border border-stone-700" />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold truncate">{p.name}</p>
                    <p className="text-[10px] text-stone-400 capitalize">{p.category}</p>
                  </div>
                  {p.id === currentPattern.id && <Check size={13} className="text-amber-400" />}
                </button>
              ))}
            </div>
          </div>

          {/* Mode Switch: Offset 50% vs Standard */}
          <div className="flex items-center bg-stone-950 p-0.5 rounded-lg border border-stone-800">
            <button
              type="button"
              onClick={() => setEditMode('offset')}
              className={`px-2 py-1 text-[11px] font-bold rounded-md transition-all cursor-pointer ${
                editMode === 'offset'
                  ? 'bg-amber-600 text-white shadow-2xs'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
              title="Offset 50% shifts outer borders to center (+) for foolproof seam fixing"
            >
              Offset 50% (Edges in Center)
            </button>
            <button
              type="button"
              onClick={() => setEditMode('standard')}
              className={`px-2 py-1 text-[11px] font-bold rounded-md transition-all cursor-pointer ${
                editMode === 'standard'
                  ? 'bg-amber-600 text-white shadow-2xs'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
              title="Standard tile alignment"
            >
              Standard Tile
            </button>
          </div>
        </div>

        {/* Center: Infill Instructions (Compact Input) */}
        <div className="hidden lg:flex items-center gap-2 flex-1 max-w-md mx-2">
          <input
            type="text"
            value={customPrompt}
            onChange={(e) => setCustomPrompt(e.target.value)}
            placeholder="Infill prompt: e.g. Seamless floral blend, continue leafy vines..."
            className="w-full bg-stone-950 border border-stone-700/80 rounded-lg px-2.5 py-1 text-xs text-stone-200 placeholder:text-stone-500 focus:outline-none focus:border-amber-500"
          />
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-2">
          {activeTab === 'editor' ? (
            <button
              type="button"
              onClick={handleSynthesizeRepair}
              disabled={isProcessing}
              className="bg-gradient-to-r from-amber-600 to-amber-500 hover:from-amber-500 hover:to-amber-400 text-white px-3.5 py-1.5 rounded-xl font-bold text-xs shadow-md transition-all cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
            >
              {isProcessing ? (
                <>
                  <Loader2 size={13} className="animate-spin" />
                  <span>Synthesizing...</span>
                </>
              ) : (
                <>
                  <Sparkles size={13} />
                  <span>Synthesize Infill</span>
                </>
              )}
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveTab('editor')}
                className="px-3 py-1.5 bg-stone-800 hover:bg-stone-700 text-stone-200 rounded-xl text-xs font-bold transition-colors cursor-pointer"
              >
                Back to Erase
              </button>
              <button
                type="button"
                onClick={handleApplyChanges}
                className="bg-emerald-600 hover:bg-emerald-500 text-white px-3.5 py-1.5 rounded-xl font-bold text-xs shadow-md transition-all cursor-pointer flex items-center gap-1.5"
              >
                <Check size={14} />
                <span>Apply Repaired Tile</span>
              </button>
            </div>
          )}
        </div>
      </header>

      {/* 2. SUB-TOOLBAR FOR BRUSH CONTROLS & GUIDES (COMPACT, 38px) */}
      <div className="h-10 bg-stone-900/60 border-b border-stone-800/80 px-4 flex items-center justify-between gap-4 text-xs font-medium z-20">
        <div className="flex items-center gap-3">
          {/* Tool: Eraser Brush */}
          <div className="flex items-center gap-1 text-amber-400 font-bold text-[11px]">
            <Eraser size={13} />
            <span>Brush Size:</span>
            <span className="font-mono text-stone-300 w-8">{brushSize}px</span>
          </div>

          <input 
            type="range" 
            min="10" 
            max="90" 
            value={brushSize} 
            onChange={(e) => setBrushSize(Number(e.target.value))}
            className="w-24 accent-amber-500 cursor-pointer h-1.5 bg-stone-700 rounded-lg"
          />

          <div className="h-3.5 w-[1px] bg-stone-800" />

          {/* Quick Auto Seam Cross */}
          <button
            type="button"
            onClick={handleAutoMaskCenterCross}
            className="px-2.5 py-1 bg-stone-800 hover:bg-stone-750 text-stone-200 border border-stone-700 rounded-lg text-[11px] font-bold transition-all flex items-center gap-1 cursor-pointer"
            title="Auto-select the center seam crosshair (+) in 1 click"
          >
            <Crosshair size={12} className="text-amber-400" />
            <span>Select Seam Cross</span>
          </button>

          {/* Clear & Undo */}
          <button
            type="button"
            onClick={handleUndo}
            disabled={historyRef.current.length === 0}
            className="p-1 text-stone-400 hover:text-white disabled:opacity-30 cursor-pointer rounded transition-colors"
            title="Undo stroke"
          >
            <Undo2 size={13} />
          </button>

          <button
            type="button"
            onClick={handleClearMask}
            disabled={!hasDrawnMask}
            className="px-2 py-0.5 text-stone-400 hover:text-red-400 disabled:opacity-30 text-[11px] cursor-pointer rounded transition-colors"
          >
            Clear Mask
          </button>

          <div className="h-3.5 w-[1px] bg-stone-800" />

          {/* Seam Guides Toggle */}
          <button
            type="button"
            onClick={() => setShowSeamGuides(!showSeamGuides)}
            className={`px-2 py-0.5 rounded text-[11px] font-bold transition-colors cursor-pointer ${
              showSeamGuides ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30' : 'text-stone-400 hover:text-stone-200'
            }`}
          >
            Guidelines: {showSeamGuides ? 'ON' : 'OFF'}
          </button>
        </div>

        {/* Right side: Zoom controls & Quality link */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1 bg-stone-950 px-1.5 py-0.5 rounded-lg border border-stone-800 text-[11px]">
            <button 
              type="button"
              onClick={() => setZoomScale(prev => Math.max(50, prev - 15))}
              className="p-1 text-stone-400 hover:text-white cursor-pointer"
            >
              <ZoomOut size={12} />
            </button>
            <span className="font-mono text-stone-300 w-10 text-center">{zoomScale}%</span>
            <button 
              type="button"
              onClick={() => setZoomScale(prev => Math.min(200, prev + 15))}
              className="p-1 text-stone-400 hover:text-white cursor-pointer"
            >
              <ZoomIn size={12} />
            </button>
            <button 
              type="button"
              onClick={() => setZoomScale(100)}
              className="text-[10px] text-stone-500 hover:text-stone-300 px-1 cursor-pointer"
            >
              Reset
            </button>
          </div>

          <button
            type="button"
            onClick={() => onOpenQualityDetector(currentPattern)}
            className="text-[11px] text-amber-400 hover:text-amber-300 underline underline-offset-2 cursor-pointer"
          >
            Quality FFT Check →
          </button>
        </div>
      </div>

      {/* 3. MAIN WORKSPACE: PATTERN TAKES UP 85-90% OF SCREEN */}
      <div 
        ref={viewportRef}
        className="flex-1 relative overflow-auto flex items-center justify-center p-4 bg-[#0d0d0f]"
        style={{
          backgroundImage: 'radial-gradient(circle, #1a1a1f 1px, transparent 1px)',
          backgroundSize: '24px 24px'
        }}
      >
        {isProcessing && (
          <div className="absolute inset-0 z-50 bg-stone-950/85 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center">
            <div className="w-16 h-16 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center mb-4">
              <Loader2 size={32} className="animate-spin text-amber-400" />
            </div>
            <h3 className="text-base font-serif font-bold text-white mb-1">
              AI Generative Seam Infill Active
            </h3>
            <p className="text-xs text-stone-400 max-w-md font-mono mb-3">
              {processingStep || 'Synthesizing seamless blend...'}
            </p>
            <span className="text-[11px] text-stone-500">
              Gemini model is calculating seamless boundary continuity
            </span>
          </div>
        )}

        {errorMessage && (
          <div className="absolute top-4 z-40 bg-red-950/90 border border-red-500/50 text-red-200 px-4 py-2 rounded-xl text-xs flex items-center gap-2 shadow-xl">
            <AlertCircle size={14} className="text-red-400 flex-shrink-0" />
            <span>{errorMessage}</span>
            <button 
              type="button" 
              onClick={() => setErrorMessage(null)} 
              className="ml-2 text-stone-400 hover:text-white"
            >
              ✕
            </button>
          </div>
        )}

        {/* EDITOR TAB: INTERACTIVE ERASER CANVAS */}
        {activeTab === 'editor' && (
          <div 
            className="relative shadow-2xl rounded-2xl overflow-hidden border-2 border-stone-700 bg-black flex-shrink-0 transition-transform duration-150"
            style={{
              width: `${Math.min(680 * (zoomScale / 100), 1600)}px`,
              height: `${Math.min(680 * (zoomScale / 100), 1600)}px`,
              maxWidth: '92vw',
              maxHeight: '82vh',
              aspectRatio: '1/1'
            }}
          >
            {/* Background Image (Standard or Offset) */}
            {sourceImageUrl ? (
              <img 
                src={sourceImageUrl} 
                alt="Source Pattern" 
                className="w-full h-full object-cover block pointer-events-none select-none"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-xs text-stone-500">
                Loading pattern...
              </div>
            )}

            {/* Drawing Canvas Overlay */}
            <canvas 
              ref={canvasRef}
              onMouseDown={startDrawing}
              onMouseMove={draw}
              onMouseUp={stopDrawing}
              onMouseLeave={stopDrawing}
              className="absolute inset-0 w-full h-full cursor-crosshair z-20"
              style={{ touchAction: 'none' }}
            />

            {/* Guidelines */}
            {showSeamGuides && (
              <div className="absolute inset-0 pointer-events-none z-10">
                {/* Vertical Center Line */}
                <div className="absolute top-0 bottom-0 left-1/2 w-[1px] -translate-x-1/2 border-r border-dashed border-amber-400/80" />
                {/* Horizontal Center Line */}
                <div className="absolute left-0 right-0 top-1/2 h-[1px] -translate-y-1/2 border-b border-dashed border-amber-400/80" />
                
                {editMode === 'offset' && (
                  <div className="absolute top-3 left-3 bg-stone-900/85 backdrop-blur-xs text-amber-300 text-[10px] font-mono px-2 py-0.5 rounded border border-amber-500/30">
                    50% Seams at Center Cross (+)
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* RESULT TAB: INSPECT REPAIRED TILE & SEAMLESS REPEAT */}
        {activeTab === 'result' && repairedImageUrl && (
          <div className="w-full h-full flex flex-col md:flex-row items-center justify-center gap-6 p-4 max-w-6xl">
            {/* 1. Single Repaired Tile */}
            <div className="flex-1 flex flex-col items-center">
              <span className="text-xs font-bold text-stone-300 mb-2 font-mono">
                Repaired Seamless Tile (1:1)
              </span>
              <div className="w-full max-w-[420px] aspect-square rounded-2xl overflow-hidden border-2 border-emerald-500 shadow-2xl bg-black">
                <img 
                  src={repairedImageUrl} 
                  alt="Repaired Tile" 
                  className="w-full h-full object-cover"
                />
              </div>
            </div>

            {/* 2. 3x3 Continuous Wallpaper Repeat */}
            <div className="flex-1 flex flex-col items-center">
              <span className="text-xs font-bold text-stone-300 mb-2 font-mono">
                Continuous Repeat Preview (3x3)
              </span>
              <div 
                className="w-full max-w-[420px] aspect-square rounded-2xl overflow-hidden border-2 border-amber-500/80 shadow-2xl bg-stone-900"
                style={{
                  backgroundImage: `url(${repairedImageUrl})`,
                  backgroundSize: '33.33%',
                  backgroundRepeat: 'repeat'
                }}
              />
            </div>
          </div>
        )}
      </div>

      {/* 4. FOOTER STATUS BAR (COMPACT, 28px) */}
      <footer className="h-7 bg-stone-950 border-t border-stone-800/80 px-4 flex items-center justify-between text-[10px] text-stone-500 font-mono flex-shrink-0">
        <span>
          Pattern: <strong className="text-stone-300">{currentPattern.name}</strong> • Mode: <strong className="text-amber-400">{editMode.toUpperCase()}</strong>
        </span>
        <span>
          {hasDrawnMask ? 'Mask painted (ready to infill)' : 'Click & drag over seam flaws to erase'}
        </span>
      </footer>

    </div>
  );
};
export default SeamRepairWorkspace;
