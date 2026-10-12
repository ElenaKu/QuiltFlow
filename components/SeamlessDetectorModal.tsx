import React, { useState, useEffect } from 'react';
import { 
  X, 
  Sparkles, 
  CheckCircle2, 
  AlertTriangle, 
  XCircle, 
  Loader2, 
  Download, 
  Check, 
  Grid3X3, 
  Maximize2, 
  RefreshCw, 
  Sliders, 
  Layers, 
  ArrowRight, 
  FileCode,
  Eye,
  Square,
  Filter
} from 'lucide-react';
import { FabricPattern, SeamlessAnalysisResult } from '../types';
import { analyzePatternSeamlessness, analyzeBatchSeamlessness } from '../services/seamlessService';

interface SeamlessDetectorModalProps {
  isOpen: boolean;
  onClose: () => void;
  patterns: FabricPattern[];
  initialPattern?: FabricPattern | null;
  onApplyTileToPattern: (patternId: string, newUrl: string, result: SeamlessAnalysisResult) => void;
  onAddAsNewPattern?: (newPattern: FabricPattern) => void;
}

export const SeamlessDetectorModal: React.FC<SeamlessDetectorModalProps> = ({
  isOpen,
  onClose,
  patterns,
  initialPattern,
  onApplyTileToPattern,
  onAddAsNewPattern,
}) => {
  const [selectedPatternId, setSelectedPatternId] = useState<string>(
    initialPattern ? initialPattern.id : (patterns[0]?.id || '')
  );
  const [viewMode, setViewMode] = useState<'single' | 'batch'>('single');
  const [interactiveScale, setInteractiveScale] = useState<number>(40);
  const [previewTab, setPreviewTab] = useState<'tile' | 'grid3x3' | 'interactive' | 'sideBySide'>('grid3x3');

  // Single pattern state
  const [isAnalyzingSingle, setIsAnalyzingSingle] = useState<boolean>(false);
  const [singleResults, setSingleResults] = useState<{ [id: string]: SeamlessAnalysisResult }>({});
  const [singleError, setSingleError] = useState<string | null>(null);

  // Batch state
  const [isAnalyzingBatch, setIsAnalyzingBatch] = useState<boolean>(false);
  const [batchResults, setBatchResults] = useState<{ [id: string]: SeamlessAnalysisResult }>({});
  const [batchError, setBatchError] = useState<string | null>(null);
  const [appliedPatternIds, setAppliedPatternIds] = useState<{ [id: string]: boolean }>({});
  const [batchProgress, setBatchProgress] = useState<{
    current: number;
    total: number;
    percent: number;
    currentPatternName?: string;
  } | null>(null);
  const [batchAbortController, setBatchAbortController] = useState<AbortController | null>(null);
  const [batchFilter, setBatchFilter] = useState<'all' | 'pass' | 'attention' | 'pending'>('all');

  const currentPattern = patterns.find(p => p.id === selectedPatternId) || patterns[0];
  const currentResult = singleResults[selectedPatternId] || batchResults[selectedPatternId] || currentPattern?.seamlessResult;

  useEffect(() => {
    if (initialPattern) {
      setSelectedPatternId(initialPattern.id);
    } else if (patterns.length > 0 && !selectedPatternId) {
      setSelectedPatternId(patterns[0].id);
    }
  }, [initialPattern, patterns]);

  // If opening for a specific pattern without results yet, trigger analysis
  useEffect(() => {
    if (isOpen && currentPattern && !currentResult && !isAnalyzingSingle && viewMode === 'single') {
      handleAnalyzeSingle(currentPattern);
    }
  }, [isOpen, selectedPatternId, viewMode]);

  // Clean up abort controller on unmount or close
  useEffect(() => {
    return () => {
      if (batchAbortController) {
        batchAbortController.abort();
      }
    };
  }, [batchAbortController]);

  const handleAnalyzeSingle = async (pattern: FabricPattern) => {
    if (!pattern) return;
    setIsAnalyzingSingle(true);
    setSingleError(null);

    try {
      const result = await analyzePatternSeamlessness(pattern);
      setSingleResults(prev => ({ ...prev, [pattern.id]: result }));
    } catch (err: any) {
      setSingleError(err.message || 'Ошибка обработки скриптом');
    } finally {
      setIsAnalyzingSingle(false);
    }
  };

  const handleAnalyzeBatch = async (onlyPending = false) => {
    if (patterns.length === 0) return;

    const targetPatterns = onlyPending
      ? patterns.filter(p => !batchResults[p.id] && !singleResults[p.id])
      : patterns;

    if (targetPatterns.length === 0) return;

    const controller = new AbortController();
    setBatchAbortController(controller);
    setIsAnalyzingBatch(true);
    setBatchError(null);
    setBatchProgress({
      current: 0,
      total: targetPatterns.length,
      percent: 0,
      currentPatternName: targetPatterns[0]?.category || 'Запуск...',
    });

    try {
      await analyzeBatchSeamlessness(
        targetPatterns,
        (info) => {
          setBatchProgress({
            current: info.current,
            total: info.total,
            percent: info.percent,
            currentPatternName: info.pattern.category || `#${info.current}`,
          });

          if (info.result) {
            setBatchResults(prev => ({
              ...prev,
              [info.pattern.id]: info.result!,
            }));
          }
        },
        { signal: controller.signal }
      );
    } catch (err: any) {
      if (!controller.signal.aborted) {
        setBatchError(err.message || 'Ошибка пакетной обработки');
      }
    } finally {
      setIsAnalyzingBatch(false);
      setBatchAbortController(null);
      setBatchProgress(null);
    }
  };

  const handleStopBatch = () => {
    if (batchAbortController) {
      batchAbortController.abort();
      setIsAnalyzingBatch(false);
      setBatchAbortController(null);
      setBatchProgress(null);
    }
  };

  const handleApply = (patternId: string, result: SeamlessAnalysisResult) => {
    const tileUrl = result.base64_tile;
    if (!tileUrl) return;
    onApplyTileToPattern(patternId, tileUrl, result);
    setAppliedPatternIds(prev => ({ ...prev, [patternId]: true }));
  };

  const handleApplyAllPass = () => {
    patterns.forEach(p => {
      const res = batchResults[p.id] || singleResults[p.id];
      if (res && res.base64_tile && (res.seamless_flag === 'PASS' || res.is_seamless)) {
        onApplyTileToPattern(p.id, res.base64_tile, res);
        setAppliedPatternIds(prev => ({ ...prev, [p.id]: true }));
      }
    });
  };

  const passCount = patterns.filter(p => {
    const res = batchResults[p.id] || singleResults[p.id];
    return res && (res.seamless_flag === 'PASS' || res.is_seamless);
  }).length;

  const attentionCount = patterns.filter(p => {
    const res = batchResults[p.id] || singleResults[p.id];
    return res && (res.seamless_flag === 'REVIEW' || res.seamless_flag === 'FAIL' || res.seamless_flag === 'ERROR');
  }).length;

  const pendingCount = patterns.filter(p => {
    const res = batchResults[p.id] || singleResults[p.id];
    return !res;
  }).length;

  const filteredPatterns = patterns.filter(p => {
    const res = batchResults[p.id] || singleResults[p.id];
    if (batchFilter === 'pass') return res && (res.seamless_flag === 'PASS' || res.is_seamless);
    if (batchFilter === 'attention') return res && (res.seamless_flag === 'REVIEW' || res.seamless_flag === 'FAIL' || res.seamless_flag === 'ERROR');
    if (batchFilter === 'pending') return !res;
    return true;
  });

  const handleDownloadTile = (result: SeamlessAnalysisResult, patternName: string) => {
    if (!result.base64_tile) return;
    const a = document.createElement('a');
    a.href = result.base64_tile;
    a.download = result.output_file || `seamless_${patternName.replace(/\s+/g, '_')}_300dpi.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  if (!isOpen) return null;

  const getFlagBadge = (flag?: string) => {
    switch (flag) {
      case 'PASS':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
            <CheckCircle2 size={12} className="text-emerald-600" /> PASS (Seamless)
          </span>
        );
      case 'REVIEW':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-300">
            <AlertTriangle size={12} className="text-amber-600" /> REVIEW (Needs Attention)
          </span>
        );
      case 'FAIL':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold bg-rose-100 text-rose-800 border border-rose-300">
            <XCircle size={12} className="text-rose-600" /> FAIL (Visible Seam)
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-stone-100 text-stone-600 border border-stone-200">
            Pending
          </span>
        );
    }
  };

  return (
    <div 
      className="fixed inset-0 z-50 bg-stone-900/75 backdrop-blur-sm flex items-center justify-center p-3 md:p-6 overflow-y-auto"
      onClick={onClose}
    >
      <div 
        className="bg-white border border-stone-200 rounded-2xl w-full max-w-5xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-4 md:p-5 border-b border-stone-200 bg-stone-50 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-600 text-white flex items-center justify-center shadow-sm">
              <Sparkles size={20} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg md:text-xl font-serif font-bold text-stone-800">
                  Seamlessness Analyzer (2D FFT Script)
                </h2>
                <span className="text-[10px] font-mono font-bold bg-stone-200 text-stone-700 px-2 py-0.5 rounded">
                  v1.0 SciPy/PIL
                </span>
              </div>
              <p className="text-xs text-stone-500">
                2D Fast Fourier Transform (FFT) autocorrelation, repeat period search, crop origin optimization, and seam testing
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex bg-stone-200 p-0.5 rounded-lg text-xs font-medium text-stone-700">
              <button
                onClick={() => setViewMode('single')}
                className={`px-3 py-1.5 rounded-md transition-all ${
                  viewMode === 'single' ? 'bg-white shadow-sm font-semibold text-stone-900' : 'hover:text-stone-900'
                }`}
              >
                Один паттерн
              </button>
              <button
                onClick={() => {
                  setViewMode('batch');
                  if (Object.keys(batchResults).length === 0 && !isAnalyzingBatch) {
                    handleAnalyzeBatch();
                  }
                }}
                className={`px-3 py-1.5 rounded-md transition-all ${
                  viewMode === 'batch' ? 'bg-white shadow-sm font-semibold text-stone-900' : 'hover:text-stone-900'
                }`}
              >
                Вся коллекция ({patterns.length})
              </button>
            </div>

            <button
              onClick={onClose}
              className="p-2 text-stone-400 hover:text-stone-700 hover:bg-stone-200 rounded-full transition-colors"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-6">
          {viewMode === 'single' ? (
            /* Single Pattern View */
            <div className="space-y-6">
              {/* Pattern Selector Bar */}
              <div className="flex items-center justify-between flex-wrap gap-3 pb-2 border-b border-stone-200">
                <div className="flex items-center gap-2 overflow-x-auto py-1 max-w-full">
                  {patterns.map((p, idx) => {
                    const isSelected = p.id === selectedPatternId;
                    const res = singleResults[p.id] || batchResults[p.id];
                    return (
                      <button
                        key={p.id}
                        onClick={() => setSelectedPatternId(p.id)}
                        className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-medium transition-all flex-shrink-0 ${
                          isSelected
                            ? 'bg-amber-50 border-amber-400 text-amber-900 shadow-sm ring-2 ring-amber-400/20'
                            : 'bg-white border-stone-200 hover:border-stone-300 text-stone-700'
                        }`}
                      >
                        <img 
                          src={p.url} 
                          alt="" 
                          className="w-5 h-5 rounded object-cover border border-stone-200" 
                          referrerPolicy="no-referrer"
                        />
                        <span>#{idx + 1} {p.category}</span>
                        {res && (
                          <span className={`w-2 h-2 rounded-full ${
                            res.seamless_flag === 'PASS' ? 'bg-emerald-500' : res.seamless_flag === 'REVIEW' ? 'bg-amber-500' : 'bg-rose-500'
                          }`} />
                        )}
                      </button>
                    );
                  })}
                </div>

                <button
                  onClick={() => currentPattern && handleAnalyzeSingle(currentPattern)}
                  disabled={isAnalyzingSingle}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-stone-800 hover:bg-stone-900 text-white rounded-lg text-xs font-bold transition-all disabled:opacity-50"
                >
                  <RefreshCw size={13} className={isAnalyzingSingle ? 'animate-spin' : ''} />
                  {isAnalyzingSingle ? 'Выполняется расчёт...' : 'Перезапустить скрипт'}
                </button>
              </div>

              {/* Status / Loading / Error Banner */}
              {isAnalyzingSingle && (
                <div className="p-4 bg-amber-50/80 border border-amber-200 rounded-xl flex items-center gap-3 text-amber-900 animate-pulse">
                  <Loader2 size={20} className="animate-spin text-amber-600 flex-shrink-0" />
                  <div className="text-xs">
                    <p className="font-semibold">Выполняется анализ в Python-скрипте...</p>
                    <p className="text-amber-700 text-[11px]">
                      2D FFT автокорреляция &bull; оценка периодов X/Y &bull; поиск границ среза (Origin search) &bull; проверка швов
                    </p>
                  </div>
                </div>
              )}

              {singleError && (
                <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl flex items-center gap-3 text-rose-800">
                  <XCircle size={20} className="text-rose-500 flex-shrink-0" />
                  <div className="text-xs">
                    <p className="font-bold">Ошибка выполнения скрипта</p>
                    <p className="text-rose-600 font-mono text-[11px]">{singleError}</p>
                  </div>
                </div>
              )}

              {/* Main Results Grid */}
              {currentResult && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  {/* Left Column: Visual Previews (7 cols) */}
                  <div className="lg:col-span-7 space-y-4">
                    {/* View mode toggle */}
                    <div className="flex items-center justify-between bg-stone-100 p-1 rounded-xl">
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => setPreviewTab('grid3x3')}
                          className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all flex items-center gap-1.5 ${
                            previewTab === 'grid3x3' ? 'bg-white text-stone-900 shadow-sm font-semibold' : 'text-stone-600 hover:text-stone-900'
                          }`}
                        >
                          <Grid3X3 size={14} /> Сетка 3×3 (Скрипт)
                        </button>
                        <button
                          onClick={() => setPreviewTab('tile')}
                          className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all flex items-center gap-1.5 ${
                            previewTab === 'tile' ? 'bg-white text-stone-900 shadow-sm font-semibold' : 'text-stone-600 hover:text-stone-900'
                          }`}
                        >
                          <Layers size={14} /> Извлечённый Тайл
                        </button>
                        <button
                          onClick={() => setPreviewTab('interactive')}
                          className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all flex items-center gap-1.5 ${
                            previewTab === 'interactive' ? 'bg-white text-stone-900 shadow-sm font-semibold' : 'text-stone-600 hover:text-stone-900'
                          }`}
                        >
                          <Sliders size={14} /> Повтор в реальном времени
                        </button>
                        <button
                          onClick={() => setPreviewTab('sideBySide')}
                          className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all flex items-center gap-1.5 ${
                            previewTab === 'sideBySide' ? 'bg-white text-stone-900 shadow-sm font-semibold' : 'text-stone-600 hover:text-stone-900'
                          }`}
                        >
                          <Eye size={14} /> До / После
                        </button>
                      </div>
                    </div>

                    {/* Preview Box */}
                    <div className="bg-stone-100 border border-stone-200 rounded-xl overflow-hidden aspect-square relative flex items-center justify-center">
                      {previewTab === 'grid3x3' && (
                        currentResult.base64_preview_grid ? (
                          <img
                            src={currentResult.base64_preview_grid}
                            alt="3x3 preview grid"
                            className="w-full h-full object-contain"
                          />
                        ) : (
                          <div
                            className="w-full h-full"
                            style={{
                              backgroundImage: `url(${currentResult.base64_tile || currentPattern?.url})`,
                              backgroundRepeat: 'repeat',
                              backgroundSize: '33.333%',
                            }}
                          />
                        )
                      )}

                      {previewTab === 'tile' && (
                        <div className="relative w-full h-full flex items-center justify-center p-4">
                          <img
                            src={currentResult.base64_tile || currentPattern?.url}
                            alt="Extracted Tile"
                            className="max-w-full max-h-full object-contain shadow-lg rounded-lg border border-white"
                          />
                          <div className="absolute bottom-6 left-6 bg-black/70 backdrop-blur-md text-white text-[11px] font-mono px-2.5 py-1 rounded-md">
                            Размер: {currentResult.selected_size[0]} × {currentResult.selected_size[1]} px
                          </div>
                        </div>
                      )}

                      {previewTab === 'interactive' && (
                        <div className="w-full h-full relative">
                          <div
                            className="w-full h-full"
                            style={{
                              backgroundImage: `url(${currentResult.base64_tile || currentPattern?.url})`,
                              backgroundRepeat: 'repeat',
                              backgroundSize: `${interactiveScale}%`,
                              imageRendering: 'auto',
                            }}
                          />
                          {/* Scale Slider */}
                          <div className="absolute bottom-4 left-4 right-4 bg-white/90 backdrop-blur-md border border-stone-200 p-2.5 rounded-xl flex items-center gap-3 shadow-lg">
                            <span className="text-xs font-bold text-stone-700 whitespace-nowrap">Масштаб: {interactiveScale}%</span>
                            <input
                              type="range"
                              min="10"
                              max="100"
                              value={interactiveScale}
                              onChange={e => setInteractiveScale(Number(e.target.value))}
                              className="flex-1 accent-amber-600"
                            />
                          </div>
                        </div>
                      )}

                      {previewTab === 'sideBySide' && (
                        <div className="grid grid-cols-2 w-full h-full divide-x divide-stone-200">
                          <div className="flex flex-col h-full bg-stone-50">
                            <div className="p-2 text-center text-[11px] font-bold text-stone-500 border-b border-stone-200">
                              Оригинал
                            </div>
                            <div className="flex-1 relative overflow-hidden flex items-center justify-center p-2">
                              <img
                                src={currentPattern?.url}
                                alt="Original"
                                className="max-w-full max-h-full object-contain rounded"
                                referrerPolicy="no-referrer"
                              />
                            </div>
                          </div>
                          <div className="flex flex-col h-full bg-stone-50">
                            <div className="p-2 text-center text-[11px] font-bold text-emerald-700 border-b border-stone-200 bg-emerald-50/50">
                              Бесшовный Тайл (Скрипт)
                            </div>
                            <div className="flex-1 relative overflow-hidden flex items-center justify-center p-2">
                              <img
                                src={currentResult.base64_tile || currentPattern?.url}
                                alt="Script Tile"
                                className="max-w-full max-h-full object-contain rounded"
                              />
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Action Bar Below Preview */}
                    <div className="flex items-center gap-2 pt-2 flex-wrap">
                      <button
                        onClick={() => currentPattern && handleApply(currentPattern.id, currentResult)}
                        className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs font-bold transition-all shadow-sm ${
                          appliedPatternIds[currentPattern.id]
                            ? 'bg-emerald-600 text-white'
                            : 'bg-amber-600 hover:bg-amber-700 text-white'
                        }`}
                      >
                        {appliedPatternIds[currentPattern.id] ? (
                          <>
                            <Check size={16} /> Применено к паттерну #{patterns.findIndex(p => p.id === currentPattern.id) + 1}
                          </>
                        ) : (
                          <>
                            <Sparkles size={16} /> Применить бесшовный тайл в коллекцию
                          </>
                        )}
                      </button>

                      <button
                        onClick={() => handleDownloadTile(currentResult, currentPattern.category)}
                        className="px-4 py-2.5 bg-stone-100 hover:bg-stone-200 text-stone-800 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 border border-stone-200"
                        title="Скачать PNG 300 DPI"
                      >
                        <Download size={14} /> Скачать PNG (300 DPI)
                      </button>
                    </div>
                  </div>

                  {/* Right Column: Detailed Metrics & Diagnostic Log (5 cols) */}
                  <div className="lg:col-span-5 space-y-4">
                    {/* Score Card */}
                    <div className="p-4 bg-stone-50 border border-stone-200 rounded-2xl space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider text-stone-500">
                          Seamlessness Score
                        </span>
                        {getFlagBadge(currentResult.seamless_flag)}
                      </div>

                      <div className="flex items-baseline gap-2">
                        <span className="text-4xl font-serif font-black text-stone-900">
                          {currentResult.seamless_percent.toFixed(1)}%
                        </span>
                        <span className="text-xs text-stone-500 font-medium">
                          / 100% (minimum score across all tests)
                        </span>
                      </div>

                      {/* Progress Bar */}
                      <div className="w-full bg-stone-200 h-2.5 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-700 ${
                            currentResult.seamless_percent >= 70
                              ? 'bg-emerald-500'
                              : currentResult.seamless_percent >= 50
                              ? 'bg-amber-500'
                              : 'bg-rose-500'
                          }`}
                          style={{ width: `${Math.max(5, Math.min(100, currentResult.seamless_percent))}%` }}
                        />
                      </div>
                    </div>

                    {/* Metrics Bento */}
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="p-3 bg-white border border-stone-200 rounded-xl">
                        <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider block mb-1">
                          Tile Size
                        </span>
                        <span className="font-mono font-bold text-stone-800 text-sm">
                          {currentResult.selected_size[0]} × {currentResult.selected_size[1]}
                        </span>
                        <span className="text-[10px] text-stone-500 block mt-0.5">
                          original or repeat multiple
                        </span>
                      </div>

                      <div className="p-3 bg-white border border-stone-200 rounded-xl">
                        <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider block mb-1">
                          Crop Origin
                        </span>
                        <span className="font-mono font-bold text-stone-800 text-sm">
                          X: {currentResult.selected_origin[0]}, Y: {currentResult.selected_origin[1]}
                        </span>
                        <span className="text-[10px] text-stone-500 block mt-0.5">
                          minimum seam delta
                        </span>
                      </div>

                      <div className="p-3 bg-white border border-stone-200 rounded-xl">
                        <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider block mb-1">
                          Period X (2D FFT)
                        </span>
                        <span className="font-mono font-bold text-stone-800 text-sm">
                          {currentResult.period_x ? `${currentResult.period_x} px` : '—'}
                        </span>
                        <span className="text-[10px] text-stone-500 block mt-0.5">
                          confidence: {currentResult.confidence_x ?? '0.00'}
                        </span>
                      </div>

                      <div className="p-3 bg-white border border-stone-200 rounded-xl">
                        <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider block mb-1">
                          Period Y (2D FFT)
                        </span>
                        <span className="font-mono font-bold text-stone-800 text-sm">
                          {currentResult.period_y ? `${currentResult.period_y} px` : '—'}
                        </span>
                        <span className="text-[10px] text-stone-500 block mt-0.5">
                          confidence: {currentResult.confidence_y ?? '0.00'}
                        </span>
                      </div>
                    </div>

                    {/* Seam Energy Breakdown */}
                    <div className="p-4 bg-white border border-stone-200 rounded-2xl space-y-2.5 text-xs">
                      <h4 className="font-bold text-stone-800 flex items-center gap-1.5">
                        <FileCode size={14} className="text-amber-600" /> Seam & Edge Diagnostics
                      </h4>

                      <div className="space-y-2 divide-y divide-stone-100 pt-1">
                        <div className="flex items-center justify-between pt-1">
                          <span className="text-stone-600">Horizontal Seam (X):</span>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[11px] text-stone-500">
                              ratio: {currentResult.x_worst_ratio ?? '—'}
                            </span>
                            {getFlagBadge(currentResult.x_flag)}
                          </div>
                        </div>

                        <div className="flex items-center justify-between pt-2">
                          <span className="text-stone-600">Vertical Seam (Y):</span>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[11px] text-stone-500">
                              ratio: {currentResult.y_worst_ratio ?? '—'}
                            </span>
                            {getFlagBadge(currentResult.y_flag)}
                          </div>
                        </div>

                        <div className="flex items-center justify-between pt-2">
                          <span className="text-stone-600">4-Corner Intersection:</span>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[11px] text-stone-500">
                              ratio: {currentResult.corner_worst_ratio ?? '—'}
                            </span>
                            {getFlagBadge(currentResult.corner_flag)}
                          </div>
                        </div>

                        <div className="flex items-center justify-between pt-2 text-[11px] text-stone-500">
                          <span>Grid Candidates Tested:</span>
                          <span className="font-mono font-bold text-stone-700">{currentResult.candidates_tested}</span>
                        </div>
                      </div>
                    </div>

                    {/* Explanatory Note */}
                    <div className="p-3 bg-amber-50/60 border border-amber-200/70 rounded-xl text-[11px] text-amber-800 leading-relaxed">
                      💡 <strong>How it works:</strong> The script computes a 2D autocorrelation spectral function, filters background fill, detects repeat periods, and uses coordinate descent to shift crop boundaries to the lowest visual seam energy.
                    </div>
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* Batch View: All patterns in collection */
            <div className="space-y-6">
              {/* Header with stats and actions */}
              <div className="flex items-center justify-between flex-wrap gap-3 pb-3 border-b border-stone-200">
                <div>
                  <h3 className="font-bold text-stone-800 text-sm flex items-center gap-2">
                    Batch Collection Analysis ({patterns.length} patterns)
                    {passCount > 0 && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                        {passCount} Seamless (PASS)
                      </span>
                    )}
                  </h3>
                  <p className="text-xs text-stone-500">
                    2D FFT autocorrelation, exact repeat detection, and seamless master tile slicing
                  </p>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  {isAnalyzingBatch ? (
                    <button
                      onClick={handleStopBatch}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg text-xs font-bold transition-all shadow-sm"
                    >
                      <Square size={13} className="text-rose-600 fill-rose-600" />
                      Stop Analysis
                    </button>
                  ) : (
                    <>
                      {pendingCount > 0 && pendingCount < patterns.length && (
                        <button
                          onClick={() => handleAnalyzeBatch(true)}
                          className="flex items-center gap-1.5 px-3 py-1.5 bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-lg text-xs font-bold transition-all"
                        >
                          <RefreshCw size={12} />
                          Test Remaining ({pendingCount})
                        </button>
                      )}

                      <button
                        onClick={() => handleAnalyzeBatch(false)}
                        disabled={isAnalyzingBatch}
                        className="flex items-center gap-1.5 px-3.5 py-1.5 bg-stone-800 hover:bg-stone-900 text-white rounded-lg text-xs font-bold transition-all shadow-sm disabled:opacity-50"
                      >
                        <RefreshCw size={13} className={isAnalyzingBatch ? 'animate-spin' : ''} />
                        Analyze All
                      </button>
                    </>
                  )}

                  <button
                    onClick={handleApplyAllPass}
                    disabled={passCount === 0}
                    className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all shadow-sm ${
                      passCount > 0
                        ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                        : 'bg-stone-100 text-stone-400 border border-stone-200 cursor-not-allowed'
                    }`}
                  >
                    <CheckCircle2 size={13} /> 
                    Apply All PASS ({passCount})
                  </button>
                </div>
              </div>

              {/* Progressive Progress Banner */}
              {isAnalyzingBatch && batchProgress && (
                <div className="p-4 bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200 rounded-2xl space-y-2.5 shadow-sm animate-pulse">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <Loader2 size={18} className="animate-spin text-amber-600 flex-shrink-0" />
                      <div>
                        <h4 className="font-bold text-amber-950 text-xs md:text-sm">
                          Analyzing Collection: {batchProgress.current} of {batchProgress.total} ({batchProgress.percent}%)
                        </h4>
                        <p className="text-[11px] text-amber-800">
                          Current Pattern: <span className="font-semibold text-amber-900">{batchProgress.currentPatternName}</span>
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={handleStopBatch}
                      className="flex items-center gap-1 px-2.5 py-1 bg-white hover:bg-stone-50 text-stone-700 border border-stone-300 rounded-lg text-xs font-semibold shadow-sm transition-all"
                    >
                      <Square size={11} className="text-rose-500 fill-rose-500" />
                      Stop
                    </button>
                  </div>

                  <div className="w-full bg-amber-200/70 rounded-full h-2.5 overflow-hidden">
                    <div 
                      className="bg-amber-600 h-full rounded-full transition-all duration-300 ease-out"
                      style={{ width: `${Math.max(5, Math.min(100, batchProgress.percent))}%` }}
                    />
                  </div>
                </div>
              )}

              {/* Batch Error Banner */}
              {batchError && (
                <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl flex items-center justify-between gap-3 text-rose-800">
                  <div className="flex items-center gap-3">
                    <XCircle size={20} className="text-rose-500 flex-shrink-0" />
                    <div className="text-xs">
                      <p className="font-bold">Batch Run Warning</p>
                      <p className="text-rose-600 font-mono text-[11px]">{batchError}</p>
                    </div>
                  </div>
                  <button
                    onClick={() => handleAnalyzeBatch(true)}
                    className="px-3 py-1.5 bg-rose-100 hover:bg-rose-200 text-rose-800 rounded-lg text-xs font-bold transition-all flex-shrink-0"
                  >
                    Retry Remaining
                  </button>
                </div>
              )}

              {/* Filter Tabs */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
                <button
                  onClick={() => setBatchFilter('all')}
                  className={`px-3 py-1.5 rounded-lg font-medium transition-all ${
                    batchFilter === 'all'
                      ? 'bg-stone-800 text-white font-semibold'
                      : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                  }`}
                >
                  All ({patterns.length})
                </button>
                <button
                  onClick={() => setBatchFilter('pass')}
                  className={`px-3 py-1.5 rounded-lg font-medium transition-all flex items-center gap-1 ${
                    batchFilter === 'pass'
                      ? 'bg-emerald-700 text-white font-semibold'
                      : 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                  }`}
                >
                  <CheckCircle2 size={12} />
                  PASS ({passCount})
                </button>
                {attentionCount > 0 && (
                  <button
                    onClick={() => setBatchFilter('attention')}
                    className={`px-3 py-1.5 rounded-lg font-medium transition-all flex items-center gap-1 ${
                      batchFilter === 'attention'
                        ? 'bg-amber-700 text-white font-semibold'
                        : 'bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100'
                    }`}
                  >
                    <AlertTriangle size={12} />
                    Needs Attention ({attentionCount})
                  </button>
                )}
                {pendingCount > 0 && (
                  <button
                    onClick={() => setBatchFilter('pending')}
                    className={`px-3 py-1.5 rounded-lg font-medium transition-all ${
                      batchFilter === 'pending'
                        ? 'bg-stone-600 text-white font-semibold'
                        : 'bg-stone-100 text-stone-500 hover:bg-stone-200'
                    }`}
                  >
                    Pending ({pendingCount})
                  </button>
                )}
              </div>

              {/* Batch Patterns Table/Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredPatterns.map((pattern) => {
                  const idx = patterns.findIndex(p => p.id === pattern.id);
                  const res = batchResults[pattern.id] || singleResults[pattern.id];
                  const isApplied = appliedPatternIds[pattern.id];
                  const hasError = res?.seamless_flag === 'ERROR' || (res?.status && res.status.startsWith('ERROR'));

                  return (
                    <div 
                      key={pattern.id}
                      className={`rounded-xl p-4 flex gap-4 border transition-all ${
                        hasError
                          ? 'bg-rose-50/60 border-rose-200 hover:border-rose-300'
                          : res?.seamless_flag === 'PASS'
                          ? 'bg-white border-emerald-200/80 shadow-sm hover:border-emerald-300'
                          : 'bg-stone-50 border-stone-200 hover:border-stone-300'
                      }`}
                    >
                      {/* Thumbnail comparison */}
                      <div className="w-28 flex flex-col gap-1.5 flex-shrink-0">
                        <div className="aspect-square bg-stone-200 rounded-lg overflow-hidden relative group shadow-inner">
                          <img 
                            src={res?.base64_tile || pattern.url} 
                            alt="" 
                            className="w-full h-full object-cover" 
                            referrerPolicy="no-referrer"
                          />
                          {res?.base64_preview_grid && (
                            <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center p-1 cursor-pointer">
                              <img 
                                src={res.base64_preview_grid} 
                                alt="3x3" 
                                className="w-full h-full object-cover rounded" 
                              />
                            </div>
                          )}
                        </div>
                        <span className="text-[10px] text-center font-mono text-stone-500 truncate block">
                          #{idx + 1} {pattern.category}
                        </span>
                      </div>

                      {/* Details & Actions */}
                      <div className="flex-1 flex flex-col justify-between py-0.5 min-w-0">
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-stone-800 text-xs truncate">
                              #{idx + 1} {pattern.category}
                            </span>
                            {res ? getFlagBadge(res.seamless_flag) : (
                              <span className="text-[10px] text-stone-400 bg-stone-100 px-2 py-0.5 rounded-full border border-stone-200">
                                Pending
                              </span>
                            )}
                          </div>

                          {hasError ? (
                            <div className="space-y-1 text-xs">
                              <p className="text-[11px] text-rose-600 font-medium">
                                {res?.status || 'Analysis error'}
                              </p>
                              <button
                                onClick={() => handleAnalyzeSingle(pattern)}
                                className="inline-flex items-center gap-1 text-[11px] text-stone-700 font-bold hover:underline mt-1"
                              >
                                <RefreshCw size={11} /> Retry Analysis
                              </button>
                            </div>
                          ) : res ? (
                            <div className="space-y-1">
                              <div className="flex items-baseline gap-1.5">
                                <span className={`text-xl font-bold font-serif ${
                                  res.seamless_flag === 'PASS' ? 'text-emerald-700' : res.seamless_flag === 'REVIEW' ? 'text-amber-700' : 'text-rose-700'
                                }`}>
                                  {res.seamless_percent.toFixed(1)}%
                                </span>
                                <span className="text-[10px] text-stone-500">
                                  seamlessness
                                </span>
                              </div>
                              <div className="text-[10px] text-stone-500 font-mono space-y-0.5">
                                <div>Tile Size: {res.selected_size[0]}×{res.selected_size[1]} px</div>
                                <div>Periods: X={res.period_x ?? '—'}, Y={res.period_y ?? '—'}</div>
                              </div>
                            </div>
                          ) : (
                            <div className="space-y-2 py-1">
                              <p className="text-[11px] text-stone-500 italic">
                                Not analyzed
                              </p>
                              <button
                                onClick={() => handleAnalyzeSingle(pattern)}
                                className="inline-flex items-center gap-1 text-[11px] text-amber-700 font-bold hover:underline"
                              >
                                <Sparkles size={11} /> Run for this
                              </button>
                            </div>
                          )}
                        </div>

                        {/* Button Row */}
                        <div className="flex items-center gap-2 mt-3 pt-2 border-t border-stone-200">
                          {res?.base64_tile && (
                            <>
                              <button
                                onClick={() => handleApply(pattern.id, res)}
                                className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1 shadow-sm ${
                                  isApplied
                                    ? 'bg-emerald-600 text-white'
                                    : 'bg-amber-600 hover:bg-amber-700 text-white'
                                }`}
                              >
                                {isApplied ? <Check size={12} /> : <Sparkles size={12} />}
                                {isApplied ? 'Applied' : 'Apply Tile'}
                              </button>

                              <button
                                onClick={() => handleDownloadTile(res, pattern.category)}
                                className="p-1.5 bg-stone-200 hover:bg-stone-300 text-stone-700 rounded-lg text-xs transition-colors"
                                title="Download PNG (300 DPI)"
                              >
                                <Download size={13} />
                              </button>
                            </>
                          )}

                          <button
                            onClick={() => {
                              setSelectedPatternId(pattern.id);
                              setViewMode('single');
                            }}
                            className="px-2 py-1.5 bg-white border border-stone-200 hover:border-stone-300 text-stone-700 rounded-lg text-xs font-medium transition-colors"
                          >
                            Details
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default SeamlessDetectorModal;
