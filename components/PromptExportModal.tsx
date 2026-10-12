import React, { useState, useMemo } from 'react';
import { X, Download, Copy, Check, FileJson, Sparkles, Code, CheckCheck, FileText, Layers, ExternalLink, ListFilter, Tag } from 'lucide-react';
import { CollectionContext, CollectionConfig, PatternPlan, FabricPattern, FabricCategory } from '../types';
import { 
  buildPromptsExportData, 
  formatPromptsJson, 
  downloadJsonFile, 
  ExportFormatPreset 
} from '../services/promptExportService';

interface PromptExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  context: CollectionContext | null;
  plannedPlans: PatternPlan[];
  patterns: FabricPattern[];
  config: CollectionConfig;
  hasReferenceImage: boolean;
  onUpdatePatternCategory?: (patternId: string, newCategory: FabricCategory) => void;
  onUpdatePlanCategory?: (planId: string, newCategory: FabricCategory) => void;
}

export const PromptExportModal: React.FC<PromptExportModalProps> = ({
  isOpen,
  onClose,
  context,
  plannedPlans,
  patterns,
  config,
  hasReferenceImage,
  onUpdatePatternCategory,
  onUpdatePlanCategory
}) => {
  const [selectedFormat, setSelectedFormat] = useState<ExportFormatPreset>('complete');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>('all');
  const [modalViewTab, setModalViewTab] = useState<'code' | 'items'>('code');
  const [isCopied, setIsCopied] = useState<boolean>(false);
  const [isCopiedText, setIsCopiedText] = useState<boolean>(false);

  // Build the export data
  const exportData = useMemo(() => {
    return buildPromptsExportData(context, plannedPlans, patterns, config, hasReferenceImage);
  }, [context, plannedPlans, patterns, config, hasReferenceImage]);

  // Categories breakdown in exportData
  const categoriesBreakdown = useMemo(() => {
    const counts: Record<string, number> = {};
    exportData.items.forEach(item => {
      counts[item.category] = (counts[item.category] || 0) + 1;
    });
    return Object.entries(counts).map(([name, count]) => ({ name, count }));
  }, [exportData]);

  // Filtered export data if category filter is active
  const filteredExportData = useMemo(() => {
    if (selectedCategoryFilter === 'all') return exportData;
    const filteredItems = exportData.items.filter(it => it.category === selectedCategoryFilter);
    return {
      ...exportData,
      totalPrompts: filteredItems.length,
      prompts: filteredItems.map(it => it.prompt),
      items: filteredItems
    };
  }, [exportData, selectedCategoryFilter]);

  // Formatted JSON string based on selected format
  const jsonOutput = useMemo(() => {
    return formatPromptsJson(filteredExportData, selectedFormat);
  }, [filteredExportData, selectedFormat]);

  if (!isOpen) return null;

  const handleCopyJson = () => {
    navigator.clipboard.writeText(jsonOutput);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2200);
  };

  const handleCopyPlainText = () => {
    const textLines = filteredExportData.prompts.join('\n\n');
    navigator.clipboard.writeText(textLines);
    setIsCopiedText(true);
    setTimeout(() => setIsCopiedText(false), 2200);
  };

  const handleDownloadJson = () => {
    const slug = (context?.theme || config.theme || 'collection')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'quiltflow';
    
    const catSlug = selectedCategoryFilter !== 'all' 
      ? `-${selectedCategoryFilter.toLowerCase().replace(/[^a-z0-9]+/g, '-')}` 
      : '';
    const filename = `quiltflow-prompts-${slug}${catSlug}-${selectedFormat}.json`;
    downloadJsonFile(jsonOutput, filename);
  };

  const formats: { id: ExportFormatPreset; label: string; description: string; tag: string }[] = [
    {
      id: 'complete',
      label: 'Complete JSON Package',
      description: 'Full schema with collection metadata, color palette, prompts array & detailed items',
      tag: 'Recommended'
    },
    {
      id: 'prompts_array',
      label: 'Prompts Array Only',
      description: 'Simple JSON array of string prompts ["prompt1", "prompt2"] for direct iteration',
      tag: 'string[]'
    },
    {
      id: 'batch_sd',
      label: 'Batch AI (ComfyUI / SD)',
      description: 'Structured for batch generators with positive/negative prompt, dimensions & tiling flag',
      tag: 'Batch Specs'
    },
    {
      id: 'key_value',
      label: 'Key-Value Map',
      description: 'JSON object mapped by print category & motif name to prompt text',
      tag: 'Object Map'
    }
  ];

  return (
    <div 
      className="fixed inset-0 bg-stone-950/70 backdrop-blur-xs z-50 flex items-center justify-center p-4 sm:p-6"
      onClick={onClose}
    >
      <div 
        className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden border border-stone-200"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4.5 border-b border-stone-200 flex items-center justify-between bg-stone-50/70">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-600 text-white flex items-center justify-center shadow-xs">
              <FileJson size={22} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-lg font-serif font-bold text-stone-900">
                  Export Prompts (JSON)
                </h3>
                <span className="text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-200 px-2 py-0.5 rounded-full">
                  {exportData.totalPrompts} {exportData.totalPrompts === 1 ? 'Prompt' : 'Prompts'}
                </span>
                {hasReferenceImage && (
                  <span className="text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-full hidden sm:inline-flex items-center gap-1">
                    <Sparkles size={11} /> From Reference Image
                  </span>
                )}
              </div>
              <p className="text-xs text-stone-500 mt-0.5">
                Ready-to-use JSON export for other apps, scripts, ComfyUI, Midjourney, or custom pipelines.
              </p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-stone-400 hover:text-stone-700 hover:bg-stone-200/60 transition-colors"
            title="Close"
          >
            <X size={18} />
          </button>
        </div>

        {/* Format Selector Pills */}
        <div className="px-6 py-3 border-b border-stone-200 bg-white">
          <div className="text-[11px] font-bold text-stone-400 uppercase tracking-wider mb-2 flex items-center justify-between">
            <span>Select JSON Schema Preset</span>
            <div className="flex items-center gap-2 font-mono text-[10px]">
              <span className="text-stone-500">
                Theme: {exportData.collection.theme}
              </span>
              <span className="text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                {config.outputType === 'illustration' 
                  ? 'Illustration' 
                  : (config.patternFormat === 'sheet' ? 'Repeated Sheet' : 'Seamless Tile')}
              </span>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
            {formats.map(fmt => {
              const isSelected = selectedFormat === fmt.id;
              return (
                <button
                  key={fmt.id}
                  type="button"
                  onClick={() => setSelectedFormat(fmt.id)}
                  className={`p-2.5 rounded-xl text-left border transition-all cursor-pointer flex flex-col justify-between ${
                    isSelected
                      ? 'bg-amber-50/70 border-amber-500 text-amber-950 ring-2 ring-amber-500/15 shadow-xs'
                      : 'bg-white hover:bg-stone-50 border-stone-200 text-stone-700'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-bold truncate">{fmt.label}</span>
                    <span className={`text-[9px] px-1.5 py-0.2 rounded font-bold uppercase ${
                      isSelected ? 'bg-amber-600 text-white' : 'bg-stone-100 text-stone-500'
                    }`}>
                      {fmt.tag}
                    </span>
                  </div>
                  <p className="text-[10px] text-stone-500 leading-tight line-clamp-2">
                    {fmt.description}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Category Filter & Distribution Badges */}
          <div className="flex items-center justify-between gap-2 flex-wrap pt-2.5 mt-2.5 border-t border-stone-100">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 mr-1 flex items-center gap-1">
                <Layers size={11} className="text-amber-600" />
                Filter:
              </span>
              <button
                type="button"
                onClick={() => setSelectedCategoryFilter('all')}
                className={`text-[10px] font-bold px-2 py-0.5 rounded-md border transition-all cursor-pointer ${
                  selectedCategoryFilter === 'all'
                    ? 'bg-amber-600 text-white border-amber-600 shadow-xs'
                    : 'bg-stone-50 text-stone-600 border-stone-200 hover:bg-stone-100'
                }`}
              >
                All ({exportData.totalPrompts})
              </button>
              {categoriesBreakdown.map(cat => (
                <button
                  key={cat.name}
                  type="button"
                  onClick={() => setSelectedCategoryFilter(cat.name)}
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-md border transition-all cursor-pointer ${
                    selectedCategoryFilter === cat.name
                      ? 'bg-amber-600 text-white border-amber-600 shadow-xs'
                      : 'bg-stone-50 text-stone-600 border-stone-200 hover:bg-stone-100'
                  }`}
                >
                  {cat.name} ({cat.count})
                </button>
              ))}
            </div>

            <div className="flex items-center bg-stone-100 p-0.5 rounded-lg border border-stone-200">
              <button
                type="button"
                onClick={() => setModalViewTab('code')}
                className={`px-2 py-0.5 text-[11px] font-bold rounded flex items-center gap-1 cursor-pointer transition-all ${
                  modalViewTab === 'code' ? 'bg-white text-stone-800 shadow-2xs' : 'text-stone-500 hover:text-stone-800'
                }`}
              >
                <Code size={12} />
                <span>JSON Preview</span>
              </button>
              <button
                type="button"
                onClick={() => setModalViewTab('items')}
                className={`px-2 py-0.5 text-[11px] font-bold rounded flex items-center gap-1 cursor-pointer transition-all ${
                  modalViewTab === 'items' ? 'bg-white text-stone-800 shadow-2xs' : 'text-stone-500 hover:text-stone-800'
                }`}
              >
                <Tag size={12} />
                <span>Edit Categories ({filteredExportData.items.length})</span>
              </button>
            </div>
          </div>
        </div>

        {/* Content Area: Code Preview or Interactive Items List */}
        {modalViewTab === 'code' ? (
          <div className="flex-1 min-h-[260px] max-h-[460px] overflow-hidden flex flex-col bg-[#1e1e1e] relative">
            <div className="px-4 py-2 bg-[#252526] border-b border-[#333] flex items-center justify-between text-xs text-stone-400 font-mono">
              <span className="flex items-center gap-2">
                <Code size={14} className="text-amber-400" />
                <span>quiltflow-prompts-{selectedFormat}.json</span>
              </span>
              <div className="flex items-center gap-3">
                <span>{filteredExportData.totalPrompts} prompts</span>
                <span>•</span>
                <span>{(jsonOutput.length / 1024).toFixed(1)} KB</span>
                <span>•</span>
                <button
                  type="button"
                  onClick={handleCopyJson}
                  className="text-stone-300 hover:text-white flex items-center gap-1 hover:underline cursor-pointer"
                >
                  {isCopied ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                  <span>{isCopied ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto p-4 font-mono text-xs text-stone-300 leading-relaxed select-all">
              <pre className="whitespace-pre">{jsonOutput}</pre>
            </div>
          </div>
        ) : (
          <div className="flex-1 min-h-[260px] max-h-[460px] overflow-y-auto p-4 bg-stone-50 divide-y divide-stone-200">
            {filteredExportData.items.map((it) => {
              const matchedPattern = patterns.find(p => p.id === it.id);
              const matchedPlan = plannedPlans.find(pl => pl.id === it.id);

              return (
                <div key={`${it.id}-${it.index}`} className="py-2.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-white p-3 rounded-xl border border-stone-200 shadow-2xs mb-2">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="w-5 h-5 rounded-full bg-stone-800 text-white text-[10px] font-bold flex items-center justify-center flex-shrink-0">
                        {it.index}
                      </span>
                      <h4 className="text-xs font-bold text-stone-800 truncate">{it.motif}</h4>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 font-mono font-bold">
                        {it.categorySlug}
                      </span>
                    </div>
                    <p className="text-[11px] text-stone-500 line-clamp-2 italic">
                      "{it.prompt}"
                    </p>
                  </div>

                  <div className="flex items-center gap-2 flex-shrink-0 self-end sm:self-center">
                    <label className="text-[10px] font-bold text-stone-400 uppercase tracking-wider">
                      Category:
                    </label>
                    <select
                      value={it.category}
                      onChange={(e) => {
                        const newCat = e.target.value as FabricCategory;
                        if (matchedPattern && onUpdatePatternCategory) {
                          onUpdatePatternCategory(matchedPattern.id, newCat);
                        } else if (matchedPlan && onUpdatePlanCategory) {
                          onUpdatePlanCategory(matchedPlan.id, newCat);
                        }
                      }}
                      className="text-xs font-bold px-2 py-1 rounded-lg border border-stone-200 bg-white text-stone-800 focus:outline-none focus:ring-1 focus:ring-amber-500 shadow-2xs cursor-pointer"
                    >
                      <option value={FabricCategory.HERO}>{FabricCategory.HERO}</option>
                      <option value={FabricCategory.SECONDARY}>{FabricCategory.SECONDARY}</option>
                      <option value={FabricCategory.GEOMETRIC}>{FabricCategory.GEOMETRIC}</option>
                      <option value={FabricCategory.NOVELTY}>{FabricCategory.NOVELTY}</option>
                      <option value={FabricCategory.ELEMENTS}>{FabricCategory.ELEMENTS}</option>
                    </select>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Footer Actions */}
        <div className="px-6 py-4 border-t border-stone-200 bg-stone-50 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-stone-500">
            <Sparkles size={14} className="text-amber-600 flex-shrink-0" />
            <span className="truncate">
              Use in external pipelines, ComfyUI, Midjourney v6, or your custom LLM / image API.
            </span>
          </div>

          <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
            <button
              type="button"
              onClick={handleCopyPlainText}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all border flex items-center gap-1.5 cursor-pointer ${
                isCopiedText
                  ? 'bg-emerald-600 border-emerald-600 text-white'
                  : 'bg-white hover:bg-stone-100 border-stone-300 text-stone-700'
              }`}
              title="Copy prompts as newline-separated plain text"
            >
              {isCopiedText ? <CheckCheck size={14} /> : <FileText size={14} />}
              <span>{isCopiedText ? 'Copied as Lines!' : 'Copy Plain Text'}</span>
            </button>

            <button
              type="button"
              onClick={handleCopyJson}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all border flex items-center gap-1.5 cursor-pointer ${
                isCopied
                  ? 'bg-emerald-600 border-emerald-600 text-white shadow-xs'
                  : 'bg-white hover:bg-stone-100 border-stone-300 text-stone-800 shadow-xs'
              }`}
            >
              {isCopied ? (
                <>
                  <CheckCheck size={15} />
                  <span>Copied JSON!</span>
                </>
              ) : (
                <>
                  <Copy size={15} />
                  <span>Copy JSON</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleDownloadJson}
              className="px-5 py-2 rounded-xl text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white transition-all shadow-md flex items-center gap-1.5 cursor-pointer"
            >
              <Download size={15} />
              <span>Download .JSON</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
