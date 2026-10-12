import React, { useState, useRef, useEffect } from 'react';
import { FabricPattern, CollectionContext } from '../types';
import { 
  Eraser, 
  Sparkles, 
  RotateCcw, 
  Undo2, 
  Check, 
  X, 
  Loader2, 
  Crosshair, 
  Eye, 
  Layers, 
  Move, 
  Wand2, 
  Sliders, 
  Maximize2, 
  AlertCircle, 
  Info,
  RefreshCw,
  ZoomIn,
  ZoomOut,
  Search
} from 'lucide-react';
import { generateOffsetImage, unoffsetImage, createMaskExport } from '../services/imageUtils';
import { repairPatternWithInfill } from '../services/geminiService';

interface SeamRepairModalProps {
  pattern: FabricPattern;
  context: CollectionContext;
  isOpen: boolean;
  onClose: () => void;
  onApplyRepairedPattern: (patternId: string, newUrl: string, isOffsetSource: boolean) => void;
}

export const SeamRepairModal: React.FC<SeamRepairModalProps> = ({
  pattern,
  context,
  isOpen,
  onClose,
  onApplyRepairedPattern,
}) => {
  const [editMode, setEditMode] = useState<'offset' | 'standard'>('offset');
  const [brushSize, setBrushSize] = useState<number>(32);
  const [zoomScale, setZoomScale] = useState<number>(1);
  const [customPrompt, setCustomPrompt] = useState<string>('');
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [processingStep, setProcessingStep] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Images state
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

  // Keyboard listener for Escape key to close modal
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Load the initial source image based on editMode
  useEffect(() => {
    if (!isOpen || !pattern) return;
    
    let isMounted = true;
    setRepairedImageUrl(null);
    setRepairedTiledUrl(null);
    setActiveTab('editor');
    setErrorMessage(null);
    setHasDrawnMask(false);
    setZoomScale(1);
    historyRef.current = [];

    const loadImages = async () => {
      if (editMode === 'offset') {
        const offsetUrl = await generateOffsetImage(pattern.url);
        if (isMounted) setSourceImageUrl(offsetUrl);
      } else {
        if (isMounted) setSourceImageUrl(pattern.url);
      }
    };

    loadImages();

    return () => {
      isMounted = false;
    };
  }, [isOpen, pattern?.id, editMode]);

  // Initialize and resize canvas
  const initCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = 1024;
    canvas.height = 1024;
    ctx.clearRect(0, 0, 1024, 1024);
    historyRef.current = [];
    setHasDrawnMask(false);
  };

  useEffect(() => {
    if (sourceImageUrl && activeTab === 'editor') {
      initCanvas();
    }
  }, [sourceImageUrl, activeTab]);

  // Save current canvas state to history for Undo
  const saveState = () => {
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

    const prevState = historyRef.current.pop();
    if (prevState) {
      ctx.putImageData(prevState, 0, 0);
      // Check if canvas is now blank
      const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const hasPixels = imgData.data.some((channel, idx) => idx % 4 === 3 && channel > 0);
      setHasDrawnMask(hasPixels);
    }
  };

  const handleClearMask = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    saveState();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasDrawnMask(false);
  };

  // Quick auto-mask center crosshair
  const handleAutoMaskCenterCross = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    saveState();
    ctx.fillStyle = 'rgba(239, 68, 68, 0.85)'; // semi-opaque vivid red mask

    const halfW = canvas.width / 2;
    const halfH = canvas.height / 2;
    const thickness = brushSize * 1.2;

    // Horizontal bar across middle
    ctx.fillRect(0, halfH - thickness / 2, canvas.width, thickness);
    // Vertical bar across middle
    ctx.fillRect(halfW - thickness / 2, 0, thickness, canvas.height);

    setHasDrawnMask(true);
  };

  // Drawing handlers on canvas
  const getCanvasCoords = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    
    let clientX = 0;
    let clientY = 0;
    if ('touches' in e) {
      clientX = e.touches[0].clientX;
      clientY = e.touches[0].clientY;
    } else {
      clientX = e.clientX;
      clientY = e.clientY;
    }

    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY
    };
  };

  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    saveState();
    isDrawingRef.current = true;
    const coords = getCanvasCoords(e);
    lastPointRef.current = coords;

    ctx.strokeStyle = 'rgba(239, 68, 68, 0.85)';
    ctx.fillStyle = 'rgba(239, 68, 68, 0.85)';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = brushSize;

    ctx.beginPath();
    ctx.arc(coords.x, coords.y, brushSize / 2, 0, Math.PI * 2);
    ctx.fill();
    setHasDrawnMask(true);
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas || !lastPointRef.current) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const coords = getCanvasCoords(e);

    ctx.beginPath();
    ctx.moveTo(lastPointRef.current.x, lastPointRef.current.y);
    ctx.lineTo(coords.x, coords.y);
    ctx.stroke();

    lastPointRef.current = coords;
  };

  const stopDrawing = () => {
    isDrawingRef.current = false;
    lastPointRef.current = null;
  };

  // Perform AI Infill
  const handleGenerateInfill = async () => {
    const canvas = canvasRef.current;
    if (!canvas || !sourceImageUrl) return;
    
    setIsProcessing(true);
    setErrorMessage(null);
    setProcessingStep('Preparing mask and tile layers...');

    try {
      // Export mask and composite
      const { compositeDataUrl, maskDataUrl } = await createMaskExport(sourceImageUrl, canvas);

      setProcessingStep('AI inpainting seamless continuation & blending motifs...');
      
      const infillPrompt = customPrompt.trim() || 
        "Seamlessly blend all botanical, geometric, and ornamental motifs across the erased seam lines. Maintain identical style, color palette, scale, and background tone with zero seam artifacts.";

      const resultBase64 = await repairPatternWithInfill(
        compositeDataUrl,
        maskDataUrl,
        infillPrompt,
        context,
        pattern.category,
        '2K',
        editMode === 'offset'
      );

      setProcessingStep('Generating seamless preview...');
      setRepairedImageUrl(resultBase64);

      // If in offset mode, generate an un-offset preview for the final repeat
      if (editMode === 'offset') {
        const unoffset = await unoffsetImage(resultBase64);
        setRepairedTiledUrl(unoffset);
      } else {
        setRepairedTiledUrl(resultBase64);
      }

      setActiveTab('result');
    } catch (err: any) {
      if (err?.name === 'DevModeSkipError' || err?.name === 'DevModeCancelledError') {
        return;
      }
      console.error("Failed to repair pattern:", err);
      setErrorMessage(err.message || 'Error occurred while generating AI infill. Please try again.');
    } finally {
      setIsProcessing(false);
      setProcessingStep('');
    }
  };

  const handleApply = () => {
    if (!repairedImageUrl) return;
    
    // If it was edited in offset mode, the un-offset version is the true master tile
    const finalMasterTile = editMode === 'offset' && repairedTiledUrl ? repairedTiledUrl : repairedImageUrl;
    onApplyRepairedPattern(pattern.id, finalMasterTile, editMode === 'offset');
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4 md:p-6 animate-fade-in" onClick={onClose}>
      <div 
        className="bg-white rounded-3xl overflow-hidden shadow-2xl max-w-5xl w-full flex flex-col max-h-[92vh] border border-stone-200"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-stone-200 flex items-center justify-between bg-stone-50/80">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-600 text-white flex items-center justify-center shadow-sm">
              <Eraser size={20} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-lg font-serif font-bold text-stone-900">
                  Seam Eraser & AI Infill
                </h3>
                <span className="text-[10px] font-bold uppercase tracking-wider bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full border border-amber-200">
                  {pattern.category}
                </span>
              </div>
              <p className="text-xs text-stone-500">
                Erase visible seams or misaligned borders — Gemini AI seamlessly connects and restores pattern motifs.
              </p>
            </div>
          </div>

          <button 
            onClick={onClose}
            className="p-2 rounded-full bg-stone-200/90 hover:bg-stone-300 text-stone-700 hover:text-stone-950 flex items-center justify-center transition-all cursor-pointer shadow-xs hover:scale-105 active:scale-95"
            title="Close (Esc)"
            aria-label="Close"
          >
            <X size={20} />
          </button>
        </div>

        {/* Tab Switcher (Editor vs Result) */}
        <div className="px-6 pt-3 pb-2 border-b border-stone-100 bg-white flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2 bg-stone-100 p-1 rounded-xl">
            <button
              onClick={() => setActiveTab('editor')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'editor'
                  ? 'bg-white text-stone-900 shadow-sm border border-stone-200/70'
                  : 'text-stone-500 hover:text-stone-800'
              }`}
            >
              <Eraser size={14} />
              <span>1. Erase & Mark Area</span>
            </button>

            <button
              onClick={() => { if (repairedImageUrl) setActiveTab('result'); }}
              disabled={!repairedImageUrl}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                activeTab === 'result'
                  ? 'bg-white text-stone-900 shadow-sm border border-stone-200/70'
                  : 'text-stone-400 disabled:opacity-40 hover:text-stone-700 cursor-pointer'
              }`}
            >
              <Sparkles size={14} className={repairedImageUrl ? "text-amber-600" : ""} />
              <span>2. AI Infill Result</span>
              {repairedImageUrl && <span className="w-2 h-2 rounded-full bg-emerald-500" />}
            </button>
          </div>

          {/* Mode Switcher: Offset (Center Seam) vs Standard Master */}
          {activeTab === 'editor' && (
            <div className="flex items-center gap-1.5 bg-amber-50/80 border border-amber-200/80 px-2.5 py-1 rounded-xl text-xs">
              <span className="text-[11px] font-bold text-amber-900 mr-1">Tile View:</span>
              <button
                type="button"
                onClick={() => setEditMode('offset')}
                className={`px-2.5 py-1 rounded-lg font-bold text-xs transition-all cursor-pointer ${
                  editMode === 'offset'
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'text-amber-800 hover:bg-amber-100/80'
                }`}
                title="Recommended: Outer edges are wrapped to the center so repairing the center creates a 100% seamless tile"
              >
                <Move size={12} className="inline mr-1" />
                Offset 50% (Center Seam)
              </button>
              <button
                type="button"
                onClick={() => setEditMode('standard')}
                className={`px-2.5 py-1 rounded-lg font-bold text-xs transition-all cursor-pointer ${
                  editMode === 'standard'
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'text-amber-800 hover:bg-amber-100/80'
                }`}
                title="Edit standard master tile directly"
              >
                Standard Master Tile
              </button>
            </div>
          )}
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6 bg-stone-100 flex flex-col md:flex-row gap-6">
          {activeTab === 'editor' ? (
            <>
              {/* Interactive Canvas Area */}
              <div className="flex-1 flex flex-col items-center min-h-[420px] bg-stone-200/60 rounded-2xl p-3 border border-stone-200">
                {/* Canvas Viewport Toolbar (Zoom / Guides / Reset) */}
                <div className="w-full flex items-center justify-between gap-2 mb-2 px-1 flex-wrap">
                  {/* Zoom Controls */}
                  <div className="flex items-center gap-1.5 bg-white px-2 py-1 rounded-xl shadow-xs border border-stone-200">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 mr-1 flex items-center gap-1">
                      <Search size={11} className="text-amber-600" />
                      Scale:
                    </span>

                    <button
                      type="button"
                      onClick={() => setZoomScale(prev => Math.max(1, Number((prev - 0.25).toFixed(2))))}
                      disabled={zoomScale <= 1}
                      className="w-6 h-6 rounded-lg bg-stone-100 hover:bg-stone-200 disabled:opacity-30 text-stone-700 flex items-center justify-center transition-colors cursor-pointer"
                      title="Zoom Out"
                    >
                      <ZoomOut size={13} />
                    </button>

                    <div className="flex items-center gap-1">
                      {[
                        { label: '1x (Fit)', value: 1 },
                        { label: '1.5x', value: 1.5 },
                        { label: '2x', value: 2 },
                        { label: '3x', value: 3 },
                      ].map(preset => (
                        <button
                          key={preset.value}
                          type="button"
                          onClick={() => setZoomScale(preset.value)}
                          className={`px-2 py-0.5 rounded-md text-[11px] font-bold transition-all cursor-pointer ${
                            zoomScale === preset.value
                              ? 'bg-amber-600 text-white shadow-xs'
                              : 'text-stone-600 hover:bg-stone-100'
                          }`}
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => setZoomScale(prev => Math.min(3, Number((prev + 0.25).toFixed(2))))}
                      disabled={zoomScale >= 3}
                      className="w-6 h-6 rounded-lg bg-stone-100 hover:bg-stone-200 disabled:opacity-30 text-stone-700 flex items-center justify-center transition-colors cursor-pointer"
                      title="Zoom In"
                    >
                      <ZoomIn size={13} />
                    </button>

                    <span className="text-[11px] font-mono font-bold text-amber-800 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200 min-w-[42px] text-center">
                      {Math.round(zoomScale * 100)}%
                    </span>
                  </div>

                  {/* Guides Toggle */}
                  {editMode === 'offset' && (
                    <button
                      type="button"
                      onClick={() => setShowSeamGuides(prev => !prev)}
                      className={`px-2.5 py-1 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer border ${
                        showSeamGuides
                          ? 'bg-amber-100 text-amber-900 border-amber-300'
                          : 'bg-white text-stone-600 border-stone-200 hover:bg-stone-50'
                      }`}
                    >
                      <Crosshair size={13} className={showSeamGuides ? "text-amber-700" : "text-stone-400"} />
                      <span>{showSeamGuides ? 'Seam Guides: ON' : 'Seam Guides: OFF'}</span>
                    </button>
                  )}
                </div>

                {/* Scrollable Canvas Viewport Container */}
                <div 
                  ref={viewportRef}
                  className="relative w-full flex-1 max-h-[460px] overflow-auto rounded-xl border border-stone-300 bg-stone-900/10 flex items-center justify-center p-3 custom-scrollbar"
                >
                  <div 
                    className="relative aspect-square rounded-2xl overflow-hidden shadow-xl border-2 border-stone-300 bg-stone-200 select-none flex-shrink-0 transition-all duration-150"
                    style={{
                      width: `${Math.min(460 * zoomScale, 1380)}px`,
                      height: `${Math.min(460 * zoomScale, 1380)}px`,
                    }}
                  >
                    {/* Base Tile Image */}
                    {sourceImageUrl ? (
                      <img 
                        src={sourceImageUrl} 
                        alt="Source tile" 
                        className="absolute inset-0 w-full h-full object-cover pointer-events-none"
                      />
                    ) : (
                      <div className="absolute inset-0 flex items-center justify-center">
                        <Loader2 className="animate-spin text-stone-400" />
                      </div>
                    )}

                    {/* Mask Drawing Canvas */}
                    <canvas
                      ref={canvasRef}
                      onMouseDown={startDrawing}
                      onMouseMove={draw}
                      onMouseUp={stopDrawing}
                      onMouseLeave={stopDrawing}
                      onTouchStart={startDrawing}
                      onTouchMove={draw}
                      onTouchEnd={stopDrawing}
                      className="absolute inset-0 w-full h-full cursor-crosshair z-20 touch-none"
                      style={{ mixBlendMode: 'normal' }}
                    />

                    {/* Center Seam Guides */}
                    {showSeamGuides && editMode === 'offset' && (
                      <div className="absolute inset-0 pointer-events-none z-10">
                        <div className="absolute top-0 bottom-0 left-1/2 w-[1px] -translate-x-1/2 border-r border-dashed border-amber-400/90 shadow-sm" />
                        <div className="absolute left-0 right-0 top-1/2 h-[1px] -translate-y-1/2 border-b border-dashed border-amber-400/90 shadow-sm" />
                        <div className="absolute top-2 left-2 bg-black/60 backdrop-blur-xs text-white text-[9px] font-bold px-2 py-0.5 rounded-full border border-white/20">
                          Center Seams (+)
                        </div>
                      </div>
                    )}

                    {/* Red Mask Legend Badge */}
                    {hasDrawnMask && (
                      <div className="absolute bottom-2 left-2 bg-red-600/90 text-white text-[10px] font-bold px-2.5 py-1 rounded-full shadow-md z-30 flex items-center gap-1.5 backdrop-blur-xs">
                        <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
                        <span>{editMode === 'offset' ? 'Seam Marked for AI Infill' : 'Area Marked for Infill'}</span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="text-center mt-2 text-[11px] text-stone-500 font-medium flex items-center gap-1">
                  <span>
                    {zoomScale > 1 ? '🔍 Zoomed In: Scroll inside the canvas box to navigate intricate areas. ' : ''}
                    {editMode === 'offset' 
                      ? "✨ Tip: Outer edges are centered. Paint over mismatched seam lines to infill smoothly."
                      : "✨ Tip: Paint over any motifs you want the AI to replace and redraw."}
                  </span>
                </div>
              </div>

              {/* Controls Toolbar */}
              <div className="w-full md:w-80 flex flex-col justify-between space-y-4 bg-white p-5 rounded-2xl border border-stone-200 shadow-sm">
                <div className="space-y-4">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 block mb-2">
                      Brush & Masking Tools
                    </span>

                    {/* Auto-mark seam button (Special for offset mode) */}
                    {editMode === 'offset' && (
                      <button
                        type="button"
                        onClick={handleAutoMaskCenterCross}
                        className="w-full py-2.5 px-3 bg-amber-50 hover:bg-amber-100/80 border border-amber-300 text-amber-900 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 mb-3 shadow-xs cursor-pointer"
                      >
                        <Crosshair size={14} className="text-amber-600" />
                        <span>Auto-Mark Center Seam Cross</span>
                      </button>
                    )}

                    {/* Zoom / Scale Control in sidebar */}
                    <div className="space-y-1.5 bg-stone-50 p-3 rounded-xl border border-stone-200 mb-3">
                      <div className="flex items-center justify-between text-xs font-bold text-stone-700">
                        <span className="flex items-center gap-1">
                          <Search size={12} className="text-stone-400" />
                          Mark Area Scale (Zoom):
                        </span>
                        <span className="text-amber-700 font-mono">{Math.round(zoomScale * 100)}%</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <input 
                          type="range" 
                          min="1" 
                          max="3" 
                          step="0.1"
                          value={zoomScale} 
                          onChange={e => setZoomScale(parseFloat(e.target.value))}
                          className="w-full accent-amber-600 h-1.5 bg-stone-200 rounded-lg cursor-pointer"
                        />
                      </div>
                    </div>

                    {/* Brush Size Slider */}
                    <div className="space-y-1.5 bg-stone-50 p-3 rounded-xl border border-stone-200">
                      <div className="flex items-center justify-between text-xs font-bold text-stone-700">
                        <span className="flex items-center gap-1">
                          <Sliders size={12} className="text-stone-400" />
                          Brush Size:
                        </span>
                        <span className="text-amber-700 font-mono">{brushSize}px</span>
                      </div>
                      <input 
                        type="range" 
                        min="10" 
                        max="80" 
                        value={brushSize} 
                        onChange={e => setBrushSize(parseInt(e.target.value))}
                        className="w-full accent-amber-600 h-1.5 bg-stone-200 rounded-lg cursor-pointer"
                      />
                    </div>
                  </div>

                  {/* Actions: Undo, Clear, Toggle Guides */}
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={handleUndo}
                      className="py-2 px-3 bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer border border-stone-200"
                    >
                      <Undo2 size={13} />
                      <span>Undo Stroke</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleClearMask}
                      className="py-2 px-3 bg-stone-100 hover:bg-red-50 text-stone-700 hover:text-red-700 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer border border-stone-200 hover:border-red-200"
                    >
                      <RotateCcw size={13} />
                      <span>Clear All</span>
                    </button>
                  </div>

                  {/* Optional Prompt Refinement */}
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-stone-400 flex items-center gap-1">
                      <Wand2 size={12} className="text-amber-600" />
                      Infill Prompt (Optional):
                    </label>
                    <textarea
                      value={customPrompt}
                      onChange={e => setCustomPrompt(e.target.value)}
                      placeholder="e.g. Fill with delicate coordinating leaves, small flower buds and continuous background to connect motifs..."
                      className="w-full text-xs p-2.5 bg-stone-50 border border-stone-200 rounded-xl resize-none h-20 outline-none focus:bg-white focus:border-amber-500 text-stone-700"
                    />
                  </div>

                  {errorMessage && (
                    <div className="bg-red-50 border border-red-200 text-red-700 p-2.5 rounded-xl text-xs flex items-start gap-1.5">
                      <AlertCircle size={14} className="flex-shrink-0 mt-0.5" />
                      <span>{errorMessage}</span>
                    </div>
                  )}
                </div>

                {/* Generate Button */}
                <button
                  type="button"
                  onClick={handleGenerateInfill}
                  disabled={isProcessing || !hasDrawnMask}
                  className={`w-full py-3.5 rounded-xl font-bold text-white shadow-md flex items-center justify-center gap-2 transition-all cursor-pointer ${
                    hasDrawnMask && !isProcessing
                      ? 'bg-amber-600 hover:bg-amber-700 shadow-amber-600/20'
                      : 'bg-stone-300 text-stone-500 cursor-not-allowed opacity-60'
                  }`}
                >
                  {isProcessing ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      <span className="text-xs">{processingStep || 'Synthesizing AI Fill...'}</span>
                    </>
                  ) : (
                    <>
                      <Sparkles size={16} />
                      <span className="text-xs">AI Infill & Repair Seam</span>
                    </>
                  )}
                </button>
              </div>
            </>
          ) : (
            /* Result Review Tab */
            <div className="flex-1 flex flex-col md:flex-row gap-6 items-center justify-center">
              {/* Before vs After */}
              <div className="flex-1 flex flex-col items-center space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full max-w-xl">
                  {/* Before */}
                  <div className="bg-white p-3 rounded-2xl border border-stone-200 shadow-sm flex flex-col items-center">
                    <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider mb-2">
                      Original ({editMode === 'offset' ? 'Offset View' : 'Master Tile'})
                    </span>
                    <div className="w-full aspect-square rounded-xl overflow-hidden border border-stone-200 bg-stone-100">
                      <img src={sourceImageUrl} alt="Original tile" className="w-full h-full object-cover" />
                    </div>
                  </div>

                  {/* After AI Repair */}
                  <div className="bg-white p-3 rounded-2xl border-2 border-amber-500 shadow-md flex flex-col items-center ring-2 ring-amber-500/10">
                    <div className="flex items-center gap-1 text-[10px] font-bold text-amber-700 uppercase tracking-wider mb-2">
                      <Sparkles size={12} />
                      <span>AI Infilled & Repaired</span>
                    </div>
                    <div className="w-full aspect-square rounded-xl overflow-hidden border border-amber-200 bg-stone-100">
                      {repairedImageUrl && (
                        <img src={repairedImageUrl} alt="AI Infilled tile" className="w-full h-full object-cover" />
                      )}
                    </div>
                  </div>
                </div>

                {/* 3x3 Seamless Repeat Checker */}
                {repairedTiledUrl && (
                  <div className="w-full max-w-xl bg-white p-4 rounded-2xl border border-stone-200 shadow-sm space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold text-stone-700 uppercase tracking-wider flex items-center gap-1.5">
                        <Layers size={13} className="text-amber-600" />
                        Full 3x3 Seamless Repeat Verification
                      </span>
                      <span className="text-[9px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                        100% Wrapped
                      </span>
                    </div>
                    <div 
                      className="w-full h-32 rounded-xl border border-stone-200 shadow-inner"
                      style={{
                        backgroundImage: `url(${repairedTiledUrl})`,
                        backgroundSize: '33.333%',
                        backgroundRepeat: 'repeat',
                        backgroundPosition: 'center'
                      }}
                    />
                  </div>
                )}
              </div>

              {/* Action Sidebar */}
              <div className="w-full md:w-72 flex flex-col justify-between space-y-4 bg-white p-5 rounded-2xl border border-stone-200 shadow-sm">
                <div className="space-y-3">
                  <div className="bg-emerald-50 border border-emerald-200 p-3 rounded-xl text-emerald-900 text-xs">
                    <p className="font-bold flex items-center gap-1 mb-1">
                      <Check size={14} className="text-emerald-600" />
                      Seamless Infill Ready!
                    </p>
                    <p className="text-[11px] text-emerald-700 leading-relaxed">
                      {editMode === 'offset'
                        ? 'The repaired center has been mathematically shifted back to the master tile coordinate frame. Your tile is now seamless on all edges!'
                        : 'The repaired master tile is ready to replace the current design in your collection.'}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setActiveTab('editor')}
                    className="w-full py-2.5 px-3 bg-stone-100 hover:bg-stone-200 text-stone-800 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer border border-stone-200"
                  >
                    <Eraser size={13} />
                    <span>Fine-tune & Erase More</span>
                  </button>
                </div>

                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={handleApply}
                    className="w-full py-3.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 shadow-md shadow-amber-600/20 cursor-pointer"
                  >
                    <Check size={16} />
                    <span>Apply & Save to Collection</span>
                  </button>

                  <button
                    type="button"
                    onClick={onClose}
                    className="w-full py-2 bg-stone-100 hover:bg-stone-200 text-stone-600 rounded-xl text-xs font-medium transition-all cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
