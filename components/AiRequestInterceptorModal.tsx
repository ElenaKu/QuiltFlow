import React, { useState, useEffect, useMemo } from 'react';
import { 
  Play, 
  X, 
  SkipForward, 
  RotateCcw, 
  Copy, 
  Check, 
  Code, 
  FileText, 
  Info, 
  Sparkles, 
  Sliders, 
  Cpu, 
  AlertCircle,
  Zap,
  CheckCircle2,
  Loader2,
  Grid,
  Maximize2,
  Download,
  ArrowRight,
  ExternalLink
} from 'lucide-react';
import { AiImageRequestPayload, OutputResolution } from '../types';
import { ActiveGenerationStatus, InterceptTicket, devModeService } from '../services/devModeService';

interface Props {
  ticket?: InterceptTicket | null;
  activeGeneration?: ActiveGenerationStatus | null;
  onClose?: () => void;
  onMinimize?: () => void;
  onSwitchToStudio?: () => void;
}

const AVAILABLE_MODELS = [
  { id: 'gemini-nano-banana-2.1', name: 'Gemini Nano Banana 2.1 (Default - Flagship Seamless)' },
  { id: 'gemini-3-pro-image', name: 'Gemini 3 Pro Image (High Quality)' },
  { id: 'gemini-3.1-flash-image', name: 'Gemini 3.1 Flash Image (Fast & Crisp)' },
  { id: 'gemini-3.1-flash-lite-image', name: 'Gemini 3.1 Flash Lite Image (Lightweight)' },
  { id: 'custom', name: 'Custom Model Name...' }
];

export const AiRequestInterceptorModal: React.FC<Props> = ({ 
  ticket, 
  activeGeneration,
  onClose,
  onMinimize,
  onSwitchToStudio
}) => {
  // If no ticket and no activeGeneration, nothing to render
  if (!ticket && !activeGeneration) return null;

  return (
    <AiRequestInterceptorContent 
      ticket={ticket || null} 
      activeGeneration={activeGeneration || null} 
      onClose={onClose}
      onMinimize={onMinimize}
      onSwitchToStudio={onSwitchToStudio}
    />
  );
};

const AiRequestInterceptorContent: React.FC<{ 
  ticket: InterceptTicket | null; 
  activeGeneration: ActiveGenerationStatus | null;
  onClose?: () => void;
  onMinimize?: () => void;
  onSwitchToStudio?: () => void;
}> = ({ ticket, activeGeneration, onClose, onMinimize, onSwitchToStudio }) => {
  const currentGen = activeGeneration || (ticket ? {
    id: ticket.id,
    title: ticket.request.title || ticket.request.prompt?.slice(0, 50) || 'Image Generation',
    model: ticket.request.model,
    prompt: ticket.request.prompt,
    resolution: ticket.request.imageConfig?.imageSize,
    status: 'intercepting' as const,
    request: ticket.request,
    startTime: Date.now()
  } : null);

  const originalRequest = ticket?.request || currentGen?.request || {
    id: 'req',
    title: 'Fabric Pattern',
    model: 'gemini-3-pro-image',
    prompt: '',
    imageConfig: { aspectRatio: '1:1', imageSize: '2K' as OutputResolution },
    contents: { parts: [{ text: '' }] },
    type: 'pattern' as const
  };

  // Form states initialized from original request
  const [modelChoice, setModelChoice] = useState<string>(() => {
    const isStandard = ['gemini-3-pro-image', 'gemini-3.1-flash-image', 'gemini-3.1-flash-lite-image'].includes(originalRequest.model);
    return isStandard ? originalRequest.model : 'custom';
  });
  const [customModelName, setCustomModelName] = useState<string>(() => {
    const isStandard = ['gemini-3-pro-image', 'gemini-3.1-flash-image', 'gemini-3.1-flash-lite-image'].includes(originalRequest.model);
    return isStandard ? '' : originalRequest.model;
  });
  const [resolution, setResolution] = useState<OutputResolution>(() => {
    return originalRequest.imageConfig?.imageSize || '2K';
  });
  const [aspectRatio, setAspectRatio] = useState<string>(() => {
    return originalRequest.imageConfig?.aspectRatio || '1:1';
  });
  const [promptText, setPromptText] = useState<string>(() => originalRequest.prompt);
  
  const [activeTab, setActiveTab] = useState<'editor' | 'json' | 'context'>('editor');
  const [autoApproveRemaining, setAutoApproveRemaining] = useState<boolean>(false);
  const [copiedJson, setCopiedJson] = useState<boolean>(false);
  const [copiedPrompt, setCopiedPrompt] = useState<boolean>(false);
  
  // JSON view state
  const [rawJsonText, setRawJsonText] = useState<string>('');
  const [jsonError, setJsonError] = useState<string | null>(null);

  // Result display states
  const [previewTilingMode, setPreviewTilingMode] = useState<boolean>(false);
  const [fullscreenImageUrl, setFullscreenImageUrl] = useState<string | null>(null);

  // Live timer for generating state
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);

  useEffect(() => {
    if (currentGen?.status === 'generating') {
      const start = currentGen.startTime || Date.now();
      const interval = setInterval(() => {
        setElapsedSeconds(Math.max(0, Math.floor((Date.now() - start) / 100) / 10));
      }, 100);
      return () => clearInterval(interval);
    } else {
      setElapsedSeconds(0);
    }
  }, [currentGen?.status, currentGen?.startTime]);

  // Compute active target model
  const effectiveModel = modelChoice === 'custom' ? (customModelName.trim() || 'gemini-3-pro-image') : modelChoice;

  // Sync JSON representation when form inputs change
  useEffect(() => {
    const currentPayload: any = {
      model: effectiveModel,
      contents: {
        parts: originalRequest.contents?.parts?.map(part => {
          if (part.text) {
            return { text: promptText };
          }
          return {
            inlineData: {
              mimeType: part.inlineData?.mimeType || 'image/png',
              data: '[BASE64_IMAGE_DATA_ATTACHED]'
            }
          };
        }) || [{ text: promptText }]
      },
      config: {
        imageConfig: {
          aspectRatio,
          imageSize: resolution
        }
      },
      metadata: {
        type: originalRequest.type,
        title: originalRequest.title,
        ...originalRequest.meta
      }
    };
    setRawJsonText(JSON.stringify(currentPayload, null, 2));
    setJsonError(null);
  }, [effectiveModel, resolution, aspectRatio, promptText, originalRequest]);

  // Handle manual JSON edits
  const handleJsonChange = (newText: string) => {
    setRawJsonText(newText);
    try {
      const parsed = JSON.parse(newText);
      setJsonError(null);
      // Synchronize back to form if valid
      if (parsed.model) {
        if (['gemini-3-pro-image', 'gemini-3.1-flash-image', 'gemini-3.1-flash-lite-image'].includes(parsed.model)) {
          setModelChoice(parsed.model);
        } else {
          setModelChoice('custom');
          setCustomModelName(parsed.model);
        }
      }
      if (parsed.config?.imageConfig?.imageSize) {
        setResolution(parsed.config.imageConfig.imageSize);
      }
      if (parsed.config?.imageConfig?.aspectRatio) {
        setAspectRatio(parsed.config.imageConfig.aspectRatio);
      }
      const textPart = parsed.contents?.parts?.find((p: any) => typeof p.text === 'string');
      if (textPart && typeof textPart.text === 'string') {
        setPromptText(textPart.text);
      }
    } catch (err: any) {
      setJsonError(err.message || 'Invalid JSON syntax');
    }
  };

  const handleResetToOriginal = () => {
    setPromptText(originalRequest.prompt);
    setModelChoice(['gemini-3-pro-image', 'gemini-3.1-flash-image', 'gemini-3.1-flash-lite-image'].includes(originalRequest.model) ? originalRequest.model : 'custom');
    setCustomModelName(['gemini-3-pro-image', 'gemini-3.1-flash-image', 'gemini-3.1-flash-lite-image'].includes(originalRequest.model) ? '' : originalRequest.model);
    setResolution(originalRequest.imageConfig?.imageSize || '2K');
    setAspectRatio(originalRequest.imageConfig?.aspectRatio || '1:1');
  };

  const handleAppendSnippet = (snippet: string) => {
    setPromptText(prev => `${prev.trim()}\n- ${snippet}`);
  };

  const handleCopyPrompt = () => {
    navigator.clipboard.writeText(promptText);
    setCopiedPrompt(true);
    setTimeout(() => setCopiedPrompt(false), 2000);
  };

  const handleCopyJson = () => {
    navigator.clipboard.writeText(rawJsonText);
    setCopiedJson(true);
    setTimeout(() => setCopiedJson(false), 2000);
  };

  // Submit approved request
  const handleSendToAi = () => {
    const modifiedPayload: AiImageRequestPayload = {
      ...originalRequest,
      model: effectiveModel,
      prompt: promptText,
      imageConfig: {
        aspectRatio,
        imageSize: resolution
      },
      contents: {
        parts: originalRequest.contents?.parts?.map(part => {
          if (part.text) {
            return { text: promptText };
          }
          return part;
        }) || [{ text: promptText }]
      }
    };

    devModeService.resolveActiveTicket(modifiedPayload, autoApproveRemaining);
  };

  const handleSkip = () => {
    devModeService.skipActiveTicket();
    if (onClose) onClose();
  };

  const handleCancel = () => {
    devModeService.cancelActiveTicket();
    if (onClose) onClose();
  };

  const handleDismiss = () => {
    devModeService.dismissActiveGeneration();
    if (onClose) onClose();
  };

  // Keyboard shortcut: Ctrl+Enter to send, Esc to cancel/close
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        if (currentGen?.status === 'intercepting') {
          e.preventDefault();
          handleSendToAi();
        }
      } else if (e.key === 'Escape') {
        e.preventDefault();
        if (currentGen?.status === 'intercepting') {
          handleCancel();
        } else {
          handleDismiss();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [promptText, effectiveModel, resolution, aspectRatio, autoApproveRemaining, currentGen?.status]);

  // Safety cleanup: if unmounted while ticket is still pending, cancel it cleanly
  useEffect(() => {
    return () => {
      if (devModeService.getActiveTicket()?.id === originalRequest.id) {
        devModeService.cancelActiveTicket();
      }
    };
  }, [originalRequest.id]);

  const wordCount = useMemo(() => {
    return promptText.trim().split(/\s+/).filter(Boolean).length;
  }, [promptText]);

  const charCount = promptText.length;
  const tokenEstimate = Math.ceil(charCount / 4);

  const status = currentGen?.status || 'intercepting';
  const isGenerating = status === 'generating';
  const isSuccess = status === 'success' && Boolean(currentGen?.resultImageUrl);
  const isError = status === 'error';
  const isIntercepting = status === 'intercepting';

  return (
    <div className="fixed inset-0 z-70 bg-stone-950/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overflow-y-auto animate-in fade-in duration-200">
      <div className="bg-stone-900 border border-amber-500/50 rounded-2xl w-full max-w-4xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden text-stone-100">
        
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-stone-900 via-stone-850 to-amber-950/40 border-b border-stone-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className={`p-2 rounded-xl ${
              isSuccess 
                ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40' 
                : isGenerating 
                  ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40 animate-pulse'
                  : 'bg-amber-500/15 border border-amber-500/30 text-amber-400'
            }`}>
              {isSuccess ? <CheckCircle2 size={20} /> : isGenerating ? <Loader2 size={20} className="animate-spin" /> : <Code size={20} />}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 bg-amber-500/20 text-amber-300 border border-amber-500/40 rounded-md text-[10px] font-black tracking-wider uppercase">
                  Developer Mode
                </span>
                <span className="text-xs text-stone-400 font-mono">
                  {originalRequest.type?.toUpperCase() || 'PATTERN'}
                </span>
                {isGenerating && (
                  <span className="px-2 py-0.5 bg-amber-500/20 text-amber-300 border border-amber-500/40 rounded-full text-[10px] font-bold animate-pulse flex items-center gap-1">
                    <Loader2 size={10} className="animate-spin" />
                    Generating ({elapsedSeconds.toFixed(1)}s)
                  </span>
                )}
                {isSuccess && (
                  <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 rounded-full text-[10px] font-bold flex items-center gap-1">
                    <CheckCircle2 size={10} />
                    Complete ({currentGen?.durationMs ? (currentGen.durationMs / 1000).toFixed(1) : elapsedSeconds.toFixed(1)}s)
                  </span>
                )}
              </div>
              <h2 className="text-base font-bold text-stone-100 flex items-center gap-2 mt-0.5">
                <span>
                  {isSuccess 
                    ? 'Image Generation Result' 
                    : isGenerating 
                      ? 'Image Generation in Progress' 
                      : 'Gemini AI Request Interceptor'}
                </span>
                <span className="text-xs font-normal text-stone-400 font-mono truncate max-w-xs">
                  ({originalRequest.title || currentGen?.title})
                </span>
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isIntercepting && (
              <button
                type="button"
                onClick={() => {
                  devModeService.updateSettings({ isEnabled: false, interceptRequests: false });
                  handleSendToAi();
                }}
                className="px-2.5 py-1 bg-red-500/15 hover:bg-red-500/25 text-red-300 border border-red-500/30 rounded-lg text-xs font-bold transition-colors cursor-pointer flex items-center gap-1"
                title="Disable Dev Mode and proceed with generation directly"
              >
                <span>Disable Dev Mode</span>
              </button>
            )}

            {onMinimize && (
              <button
                type="button"
                onClick={onMinimize}
                className="px-2.5 py-1 text-stone-400 hover:text-stone-200 hover:bg-stone-800 rounded-lg text-xs font-bold transition-colors cursor-pointer"
                title="Minimize window (generation continues in background)"
              >
                Minimize
              </button>
            )}

            <button
              type="button"
              onClick={isIntercepting ? handleCancel : handleDismiss}
              className="p-1.5 text-stone-400 hover:text-stone-200 hover:bg-stone-800 rounded-lg transition-colors cursor-pointer"
              title="Close (Esc)"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* ===================== VIEW 1: GENERATING STATE ===================== */}
        {isGenerating && (
          <div className="p-8 flex flex-col items-center justify-center text-center space-y-6 overflow-y-auto flex-1">
            <div className="relative">
              <div className="w-24 h-24 rounded-3xl bg-amber-500/10 border-2 border-amber-500/40 flex items-center justify-center text-amber-400 shadow-xl shadow-amber-500/10">
                <Loader2 size={44} className="animate-spin text-amber-400" />
              </div>
              <div className="absolute -bottom-2 -right-2 px-2.5 py-1 bg-stone-900 border border-amber-500/50 rounded-full text-xs font-mono font-bold text-amber-300 shadow-md">
                {elapsedSeconds.toFixed(1)}s
              </div>
            </div>

            <div className="space-y-2 max-w-lg">
              <h3 className="text-lg font-bold text-stone-100">
                Gemini AI is rendering fabric pattern...
              </h3>
              <p className="text-xs text-stone-400 leading-relaxed">
                Request dispatched to model <strong className="text-amber-300 font-mono">{currentGen?.model || effectiveModel}</strong> with resolution <strong className="text-stone-200">{currentGen?.resolution || resolution}</strong>. Applying color palette and seamless wrap rules.
              </p>
            </div>

            {/* Prompt preview box while generating */}
            <div className="w-full max-w-xl bg-stone-950/80 border border-stone-800 rounded-xl p-3.5 text-left space-y-1">
              <div className="flex items-center justify-between text-[11px] font-mono text-stone-500">
                <span>SENT PROMPT</span>
                <span>{effectiveModel}</span>
              </div>
              <p className="font-mono text-xs text-stone-300 line-clamp-3 leading-relaxed">
                {currentGen?.prompt || promptText}
              </p>
            </div>

            <div className="flex items-center gap-3 pt-2">
              {onMinimize && (
                <button
                  type="button"
                  onClick={onMinimize}
                  className="px-4 py-2 bg-stone-800 hover:bg-stone-700 text-stone-200 rounded-xl text-xs font-bold transition-colors cursor-pointer border border-stone-700"
                >
                  Minimize Window (Run in Background)
                </button>
              )}
              <button
                type="button"
                onClick={handleDismiss}
                className="px-4 py-2 bg-stone-900 hover:bg-stone-850 text-stone-400 hover:text-stone-200 rounded-xl text-xs font-bold transition-colors cursor-pointer"
              >
                Close Inspector
              </button>
            </div>
          </div>
        )}

        {/* ===================== VIEW 2: SUCCESS RESULT STATE ===================== */}
        {isSuccess && currentGen?.resultImageUrl && (
          <div className="p-6 space-y-5 overflow-y-auto flex-1">
            <div className="p-3.5 bg-emerald-950/40 border border-emerald-500/50 rounded-xl flex items-center justify-between gap-3 text-emerald-200">
              <div className="flex items-center gap-2">
                <CheckCircle2 size={18} className="text-emerald-400 shrink-0" />
                <div>
                  <p className="text-xs font-bold">
                    🎉 Image successfully generated and saved to collection!
                  </p>
                  <p className="text-[11px] text-emerald-300/80">
                    Execution time: {currentGen.durationMs ? (currentGen.durationMs / 1000).toFixed(1) : elapsedSeconds.toFixed(1)}s • Model: {currentGen.model}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPreviewTilingMode(prev => !prev)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all border flex items-center gap-1.5 cursor-pointer ${
                    previewTilingMode
                      ? 'bg-amber-500 text-stone-950 border-amber-400 shadow-sm'
                      : 'bg-stone-900 text-stone-300 border-stone-700 hover:border-stone-600'
                  }`}
                  title="Test 3x3 repeating tile grid"
                >
                  <Grid size={13} />
                  <span>{previewTilingMode ? '3x3 Grid (ON)' : '3x3 Seamless Test'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setFullscreenImageUrl(currentGen.resultImageUrl || null)}
                  className="px-3 py-1.5 bg-stone-900 hover:bg-stone-800 text-stone-300 border border-stone-700 rounded-lg text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer"
                  title="Fullscreen Preview"
                >
                  <Maximize2 size={13} />
                  <span>Fullscreen</span>
                </button>
              </div>
            </div>

            {/* Generated Image & Details Grid */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
              {/* Image Preview Canvas */}
              <div className="md:col-span-6 flex justify-center">
                <div className="relative group rounded-2xl overflow-hidden border-2 border-amber-500/50 shadow-2xl bg-stone-950 w-full max-w-[340px] aspect-square flex items-center justify-center">
                  {previewTilingMode ? (
                    <div 
                      className="w-full h-full"
                      style={{
                        backgroundImage: `url(${currentGen.resultImageUrl})`,
                        backgroundSize: '33.333% 33.333%',
                        backgroundRepeat: 'repeat'
                      }}
                      title="3x3 Seamless Grid"
                    />
                  ) : (
                    <img 
                      src={currentGen.resultImageUrl} 
                      alt={currentGen.title} 
                      className="w-full h-full object-cover transition-transform group-hover:scale-105 duration-300"
                    />
                  )}

                  <div className="absolute inset-0 bg-stone-950/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2 backdrop-blur-2xs">
                    <button
                      type="button"
                      onClick={() => setFullscreenImageUrl(currentGen.resultImageUrl || null)}
                      className="p-2.5 bg-stone-900/90 hover:bg-stone-800 text-stone-100 rounded-xl text-xs font-bold border border-stone-600 transition-all cursor-pointer flex items-center gap-1.5 shadow-lg"
                    >
                      <Maximize2 size={14} />
                      <span>Zoom In</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Details and Actions */}
              <div className="md:col-span-6 space-y-4">
                <div>
                  <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 font-mono text-[10px] font-bold uppercase">
                    {originalRequest.type || 'Pattern'}
                  </span>
                  <h3 className="text-base font-bold text-stone-100 mt-1">
                    {currentGen.title || 'Generated textile print'}
                  </h3>
                </div>

                <div className="p-3.5 bg-stone-950 rounded-xl border border-stone-800 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-stone-400">Model:</span>
                    <span className="font-mono text-amber-300">{currentGen.model}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-stone-400">Resolution:</span>
                    <span className="font-mono text-stone-200">{currentGen.resolution || '2K'}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-stone-400">Status:</span>
                    <span className="font-bold text-emerald-400">Ready & Saved to Session</span>
                  </div>
                </div>

                <div className="space-y-1">
                  <span className="text-[11px] font-bold text-stone-400 uppercase tracking-wider">
                    Used AI Prompt:
                  </span>
                  <div className="p-2.5 bg-stone-950/70 border border-stone-800 rounded-lg font-mono text-[11px] text-stone-300 max-h-24 overflow-y-auto leading-relaxed">
                    {currentGen.prompt}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  {onSwitchToStudio && (
                    <button
                      type="button"
                      onClick={onSwitchToStudio}
                      className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-stone-950 rounded-xl text-xs font-bold transition-all shadow-md shadow-amber-500/20 flex items-center gap-1.5 cursor-pointer font-sans"
                    >
                      <ArrowRight size={14} />
                      <span>Open in Pattern Studio</span>
                    </button>
                  )}

                  <a
                    href={currentGen.resultImageUrl}
                    download={`quiltflow-${(currentGen.title || 'pattern').toLowerCase().replace(/\s+/g, '-')}.png`}
                    className="px-3.5 py-2 bg-stone-800 hover:bg-stone-750 text-stone-200 border border-stone-700 rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download size={13} />
                    <span>Download PNG</span>
                  </a>

                  <button
                    type="button"
                    onClick={handleDismiss}
                    className="px-3.5 py-2 bg-stone-900 hover:bg-stone-850 text-stone-400 hover:text-stone-200 border border-stone-800 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                  >
                    Close Inspector
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ===================== VIEW 3: ERROR STATE ===================== */}
        {isError && (
          <div className="p-8 flex flex-col items-center justify-center text-center space-y-4 overflow-y-auto flex-1">
            <div className="w-16 h-16 rounded-2xl bg-red-500/10 border-2 border-red-500/40 flex items-center justify-center text-red-400">
              <AlertCircle size={32} />
            </div>
            <div className="space-y-1.5 max-w-md">
              <h3 className="text-base font-bold text-red-300">
                Image Generation Error
              </h3>
              <p className="text-xs text-stone-400 leading-relaxed">
                {currentGen?.errorMessage || 'Failed to generate image via Gemini AI.'}
              </p>
            </div>
            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={handleDismiss}
                className="px-4 py-2 bg-stone-800 hover:bg-stone-700 text-stone-200 rounded-xl text-xs font-bold transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        )}

        {/* ===================== VIEW 4: INTERCEPTING & EDITING STATE ===================== */}
        {isIntercepting && (
          <>
            {/* Tab Selector & Quick Bar */}
            <div className="px-5 py-2.5 bg-stone-900/90 border-b border-stone-800 flex flex-wrap items-center justify-between gap-3 text-xs shrink-0">
              <div className="flex items-center gap-1 bg-stone-950 p-1 rounded-xl border border-stone-800">
                <button
                  type="button"
                  onClick={() => setActiveTab('editor')}
                  className={`px-3 py-1.5 rounded-lg font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                    activeTab === 'editor'
                      ? 'bg-amber-500 text-stone-950 shadow-xs'
                      : 'text-stone-400 hover:text-stone-200 hover:bg-stone-900'
                  }`}
                >
                  <FileText size={13} />
                  <span>Prompt Editor</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('json')}
                  className={`px-3 py-1.5 rounded-lg font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                    activeTab === 'json'
                      ? 'bg-amber-500 text-stone-950 shadow-xs'
                      : 'text-stone-400 hover:text-stone-200 hover:bg-stone-900'
                  }`}
                >
                  <Code size={13} />
                  <span>JSON Payload SDK</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('context')}
                  className={`px-3 py-1.5 rounded-lg font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                    activeTab === 'context'
                      ? 'bg-amber-500 text-stone-950 shadow-xs'
                      : 'text-stone-400 hover:text-stone-200 hover:bg-stone-900'
                  }`}
                >
                  <Info size={13} />
                  <span>Request Metadata</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleResetToOriginal}
                  className="px-2.5 py-1 text-stone-400 hover:text-stone-200 text-xs font-bold transition-colors flex items-center gap-1 cursor-pointer"
                  title="Reset edits to initial prompt"
                >
                  <RotateCcw size={12} />
                  <span>Reset</span>
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <div className="p-5 overflow-y-auto space-y-4 flex-1">
              
              {/* TAB 1: Visual Editor */}
              {activeTab === 'editor' && (
                <div className="space-y-4">
                  {/* Top controls: Model, Resolution, Aspect Ratio */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 bg-stone-950 border border-stone-800 rounded-xl text-xs">
                    <div>
                      <label className="text-[11px] font-bold text-stone-400 uppercase tracking-wider mb-1 flex items-center gap-1">
                        <Cpu size={12} className="text-amber-400" />
                        <span>Gemini Model</span>
                      </label>
                      <select
                        value={modelChoice}
                        onChange={(e) => setModelChoice(e.target.value)}
                        className="w-full bg-stone-900 border border-stone-700 rounded-lg p-2 text-stone-200 font-mono text-xs focus:outline-hidden focus:border-amber-400 cursor-pointer"
                      >
                        {AVAILABLE_MODELS.map(m => (
                          <option key={m.id} value={m.id}>{m.name}</option>
                        ))}
                      </select>
                      {modelChoice === 'custom' && (
                        <input
                          type="text"
                          value={customModelName}
                          onChange={(e) => setCustomModelName(e.target.value)}
                          placeholder="e.g. gemini-3.1-flash-image"
                          className="mt-1.5 w-full bg-stone-900 border border-amber-500/50 rounded-lg p-1.5 text-stone-200 font-mono text-xs focus:outline-hidden focus:border-amber-400"
                        />
                      )}
                    </div>

                    <div>
                      <label className="text-[11px] font-bold text-stone-400 uppercase tracking-wider mb-1 flex items-center gap-1">
                        <Sliders size={12} className="text-amber-400" />
                        <span>Raster Resolution</span>
                      </label>
                      <select
                        value={resolution}
                        onChange={(e) => setResolution(e.target.value as OutputResolution)}
                        className="w-full bg-stone-900 border border-stone-700 rounded-lg p-2 text-stone-200 font-mono text-xs focus:outline-hidden focus:border-amber-400 cursor-pointer"
                      >
                        <option value="1K">1K (1024x1024 - Standard)</option>
                        <option value="2K">2K (2048x2048 - Ultra High-Res)</option>
                        <option value="4K">4K (4096x4096 - Masterclass Detail)</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-[11px] font-bold text-stone-400 uppercase tracking-wider mb-1 flex items-center gap-1">
                        <span>Aspect Ratio</span>
                      </label>
                      <select
                        value={aspectRatio}
                        onChange={(e) => setAspectRatio(e.target.value)}
                        className="w-full bg-stone-900 border border-stone-700 rounded-lg p-2 text-stone-200 font-mono text-xs focus:outline-hidden focus:border-amber-400 cursor-pointer"
                      >
                        <option value="1:1">1:1 (Square Tileable)</option>
                        <option value="3:4">3:4 (Portrait)</option>
                        <option value="4:3">4:3 (Landscape)</option>
                        <option value="16:9">16:9 (Widescreen)</option>
                      </select>
                    </div>
                  </div>

                  {/* Main Prompt Textarea */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <label className="font-bold text-stone-300 flex items-center gap-1.5">
                        <Sparkles size={13} className="text-amber-400" />
                        <span>Prompt text to send to AI model:</span>
                      </label>
                      <div className="flex items-center gap-3 text-stone-400 font-mono text-[11px]">
                        <span>{charCount} chars</span>
                        <span>~{tokenEstimate} tokens</span>
                        <button
                          type="button"
                          onClick={handleCopyPrompt}
                          className="hover:text-stone-100 transition-colors flex items-center gap-1 cursor-pointer"
                        >
                          {copiedPrompt ? <Check size={11} className="text-emerald-400" /> : <Copy size={11} />}
                          <span>{copiedPrompt ? 'Copied' : 'Copy'}</span>
                        </button>
                      </div>
                    </div>

                    <textarea
                      value={promptText}
                      onChange={(e) => setPromptText(e.target.value)}
                      rows={9}
                      className="w-full bg-stone-950 border border-stone-750 rounded-xl p-3.5 text-stone-200 font-mono text-xs leading-relaxed focus:outline-hidden focus:border-amber-400 resize-y shadow-inner"
                      placeholder="Edit prompt before sending to AI..."
                    />
                  </div>

                  {/* Quick rule injection buttons */}
                  <div className="p-3 bg-stone-950/60 border border-stone-850 rounded-xl space-y-1.5">
                    <span className="text-[11px] font-bold text-stone-400 uppercase tracking-wider block">
                      Quick textile rule injectors:
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleAppendSnippet("STRICT RULE: Seamless repeating pattern tile. Zero seam artifacts. Four-fold rotational symmetry.")}
                        className="px-2.5 py-1 bg-stone-900 hover:bg-stone-800 border border-stone-750 text-xs text-stone-300 rounded-lg transition-colors cursor-pointer"
                      >
                        + Seamless
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAppendSnippet("STRICT RULE: Solid clean flat background. No grunge, no paper grain, no vignettes.")}
                        className="px-2.5 py-1 bg-stone-900 hover:bg-stone-800 border border-stone-750 text-xs text-stone-300 rounded-lg transition-colors cursor-pointer"
                      >
                        + Clean BG
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAppendSnippet("STRICT RULE: Absolutely no characters, no human figures, no animals, no faces.")}
                        className="px-2.5 py-1 bg-stone-900 hover:bg-stone-800 border border-stone-750 text-xs text-stone-300 rounded-lg transition-colors cursor-pointer"
                      >
                        + No Characters
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAppendSnippet("Ultra crisp vector-like outlines, masterclass textile print, hyper-detailed botanical contours.")}
                        className="px-2.5 py-1 bg-stone-900 hover:bg-stone-800 border border-stone-750 text-xs text-stone-300 rounded-lg transition-colors cursor-pointer"
                      >
                        + Crisp Contours
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: Raw JSON Payload SDK */}
              {activeTab === 'json' && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-stone-400">
                      Edit parameters directly in JSON or copy payload object for debugging:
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

                  <textarea
                    value={rawJsonText}
                    onChange={(e) => handleJsonChange(e.target.value)}
                    rows={14}
                    className={`w-full bg-stone-950 border rounded-xl p-3.5 font-mono text-xs text-amber-200/90 leading-relaxed focus:outline-hidden resize-y shadow-inner ${
                      jsonError ? 'border-red-500/80 focus:border-red-400' : 'border-stone-750 focus:border-amber-400'
                    }`}
                  />

                  {jsonError && (
                    <div className="p-2.5 bg-red-950/40 border border-red-500/50 rounded-lg text-xs text-red-300 flex items-center gap-2">
                      <AlertCircle size={14} className="shrink-0" />
                      <span>JSON Validation Error: {jsonError}</span>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: Metadata and Context */}
              {activeTab === 'context' && (
                <div className="space-y-3">
                  <div className="p-3.5 bg-stone-950 border border-stone-800 rounded-xl space-y-2">
                    <span className="text-[11px] font-bold text-stone-400 uppercase tracking-wider">Generation Metadata</span>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                      <div className="p-2 bg-stone-900 rounded-lg">
                        <span className="text-stone-500 block text-[10px]">Element Type:</span>
                        <span className="font-mono font-bold text-amber-300">{originalRequest.type}</span>
                      </div>
                      <div className="p-2 bg-stone-900 rounded-lg">
                        <span className="text-stone-500 block text-[10px]">Category:</span>
                        <span className="font-mono font-bold text-stone-200">{originalRequest.meta?.category || 'HERO'}</span>
                      </div>
                      <div className="p-2 bg-stone-900 rounded-lg">
                        <span className="text-stone-500 block text-[10px]">Theme:</span>
                        <span className="font-mono font-bold text-stone-200 truncate block">{originalRequest.meta?.theme || 'Custom'}</span>
                      </div>
                      <div className="p-2 bg-stone-900 rounded-lg">
                        <span className="text-stone-500 block text-[10px]">Style:</span>
                        <span className="font-mono font-bold text-stone-200 truncate block">{originalRequest.meta?.style || 'Artisan'}</span>
                      </div>
                    </div>
                  </div>

                  {originalRequest.meta?.palette && Array.isArray(originalRequest.meta.palette) && (
                    <div className="p-3.5 bg-stone-950 border border-stone-800 rounded-xl space-y-2">
                      <span className="text-[11px] font-bold text-stone-400 uppercase tracking-wider">Request Color Palette</span>
                      <div className="flex flex-wrap items-center gap-2">
                        {originalRequest.meta.palette.map((hex: string, idx: number) => (
                          <div key={idx} className="flex items-center gap-1.5 p-1 bg-stone-900 rounded border border-stone-800 text-xs font-mono">
                            <span className="w-4 h-4 rounded-xs border border-stone-700" style={{ backgroundColor: hex }} />
                            <span>{hex}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Footer Actions */}
            <div className="px-5 py-3.5 bg-stone-950 border-t border-stone-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
              <label className="flex items-center gap-2 cursor-pointer select-none text-xs text-stone-300 hover:text-stone-100">
                <input
                  type="checkbox"
                  checked={autoApproveRemaining}
                  onChange={(e) => setAutoApproveRemaining(e.target.checked)}
                  className="rounded-sm border-stone-700 text-amber-500 focus:ring-0 focus:ring-offset-0 cursor-pointer"
                />
                <span className="flex items-center gap-1">
                  <Zap size={13} className="text-amber-400" />
                  Auto-send remaining batch items
                </span>
              </label>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    devModeService.updateSettings({ isEnabled: false, interceptRequests: false });
                    handleSendToAi();
                  }}
                  className="px-3 py-2 rounded-xl text-xs font-bold text-red-300 hover:text-red-100 bg-red-950/40 hover:bg-red-900/60 border border-red-800/60 transition-colors flex items-center gap-1.5 cursor-pointer"
                  title="Disable Dev Mode completely and generate without interception"
                >
                  <X size={13} />
                  <span>Disable Dev Mode</span>
                </button>

                <button
                  type="button"
                  onClick={handleCancel}
                  className="px-3.5 py-2 rounded-xl text-xs font-bold text-stone-400 hover:text-stone-200 hover:bg-stone-850 transition-colors cursor-pointer"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  onClick={handleSkip}
                  className="px-3.5 py-2 rounded-xl text-xs font-bold text-stone-300 bg-stone-850 hover:bg-stone-800 border border-stone-700 transition-colors flex items-center gap-1.5 cursor-pointer"
                  title="Skip generating this item"
                >
                  <SkipForward size={14} />
                  <span>Skip</span>
                </button>

                <button
                  type="button"
                  onClick={handleSendToAi}
                  disabled={!!jsonError}
                  className="px-5 py-2 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-400 text-stone-950 transition-all flex items-center gap-2 shadow-md shadow-amber-500/20 disabled:opacity-50 cursor-pointer font-sans"
                  title="Send request to Gemini AI (Ctrl+Enter)"
                >
                  <Play size={14} className="fill-stone-950" />
                  <span>Generate Image (Send to AI)</span>
                  <kbd className="hidden sm:inline-block ml-1 px-1.5 py-0.5 bg-amber-600/40 text-stone-900 rounded text-[10px] font-mono">
                    Ctrl+↵
                  </kbd>
                </button>
              </div>
            </div>

            {/* Informative footer note */}
            <div className="px-5 py-2 bg-stone-950/90 border-t border-stone-850/60 text-[11px] text-stone-400 flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                After clicking "Generate Image", progress and result canvas will appear directly in this window.
              </span>
              <span className="text-stone-500 font-mono text-[10px] hidden sm:inline">
                Developer Mode • Interceptor Active
              </span>
            </div>
          </>
        )}

      </div>

      {/* Fullscreen Lightbox Modal */}
      {fullscreenImageUrl && (
        <div 
          className="fixed inset-0 z-80 bg-stone-950/95 flex flex-col items-center justify-center p-4 backdrop-blur-md animate-in fade-in"
          onClick={() => setFullscreenImageUrl(null)}
        >
          <div className="max-w-3xl max-h-[88vh] relative flex flex-col items-center gap-3" onClick={e => e.stopPropagation()}>
            <div className="w-full flex items-center justify-between text-stone-200 pb-1">
              <span className="font-bold text-sm">{currentGen?.title || 'Image Preview'}</span>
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
                className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-stone-950 rounded-xl text-xs font-bold transition-all shadow-md flex items-center gap-1.5"
              >
                <Download size={13} />
                <span>Download Original PNG</span>
              </a>
              <button
                type="button"
                onClick={() => setFullscreenImageUrl(null)}
                className="px-4 py-2 bg-stone-800 hover:bg-stone-700 text-stone-300 rounded-xl text-xs font-bold transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
