
import React from 'react';
import { CollectionConfig, BlueprintType } from '../types';
import { Sliders, Box, Layers, Monitor, Sparkles, MessageSquareText, Palette, Repeat, Image, Grid, Users, Smile, Flower2, Crown, Shapes, Compass, Square, LayoutGrid } from 'lucide-react';
import { textileStyles } from '../data/textileStyles';

interface ConfigPanelProps {
  config: CollectionConfig;
  onChange: (config: CollectionConfig) => void;
  onGenerate: () => void;
  isGenerating: boolean;
  progress: number;
  hasPlans?: boolean;
}

const blueprintOptions: {
  id: BlueprintType;
  label: string;
  badge: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  patternDesc: string;
  illustrationDesc: string;
}[] = [
  {
    id: 'balanced',
    label: 'Balanced Mix',
    badge: 'Mix',
    icon: Layers,
    patternDesc: 'Classic balanced assortment: Hero, Secondary, Geometric, and Novelty.',
    illustrationDesc: 'Diverse narrative story scenes: focal heroes, coordinating vignettes, and accents.'
  },
  {
    id: 'hero',
    label: 'Hero Only',
    badge: '100% Hero',
    icon: Crown,
    patternDesc: 'Exclusively grand, intricate Hero focal prints.',
    illustrationDesc: 'All illustrations are large-scale central narrative Hero story scenes.'
  },
  {
    id: 'geometric',
    label: 'Geometric Only',
    badge: 'Geometric',
    icon: Shapes,
    patternDesc: 'Exclusively geometric blenders, lattices, tiles, stripes, and coords.',
    illustrationDesc: 'Ornamental geometric borders, cartouches, portals, and medallions.'
  },
  {
    id: 'secondary',
    label: 'Secondary Floral',
    badge: 'Secondary',
    icon: Flower2,
    patternDesc: 'Medium-scale coordinating botanical flourishes and companion prints.',
    illustrationDesc: 'Harmonious coordinating floral vignettes and supporting compositions.'
  },
  {
    id: 'novelty',
    label: 'Novelty Accent',
    badge: 'Novelty',
    icon: Sparkles,
    patternDesc: 'Thematic conversational mini-prints and accent motifs.',
    illustrationDesc: 'Charming mini-scenes and thematic character clusters.'
  },
  {
    id: 'elements',
    label: 'Spot Elements',
    badge: 'Clipart',
    icon: Box,
    patternDesc: 'Sheets of standalone isolated motifs and spots on clean ground.',
    illustrationDesc: 'Standalone isolated story elements on clean solid ground.'
  },
];

const ConfigPanel: React.FC<ConfigPanelProps> = ({ config, onChange, onGenerate, isGenerating, progress, hasPlans = false }) => {
  const isIllustration = config.outputType === 'illustration';
  const activeBlueprintType = config.blueprintType || (config.onlyElements ? 'elements' : 'balanced');
  const selectedBlueprintOpt = blueprintOptions.find(o => o.id === activeBlueprintType) || blueprintOptions[0];

  return (
    <div className="w-80 bg-white border-r border-stone-200 h-full flex flex-col overflow-y-auto">
      <div className="p-6 border-b border-stone-100 bg-stone-50/50">
        <h2 className="flex items-center gap-2 text-lg font-serif font-bold text-stone-800">
          <Sliders className="text-amber-600" size={20} />
          Collection Designer
        </h2>
        <p className="text-xs text-stone-500 mt-1 italic">
          {isIllustration ? 'Design focal story motifs for pattern building' : 'Tailor your seamless fabric pack'}
        </p>
      </div>

      <div className="p-6 space-y-7 flex-1">
        {/* Output Mode Switcher: Pattern vs Illustration */}
        <section className="space-y-2.5">
          <label className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-stone-700">
            <span className="flex items-center gap-1.5">
              <Grid size={14} className="text-amber-600" />
              Generation Mode
            </span>
            <span className="text-[10px] font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200/70">
              {isIllustration ? 'Story Motif' : 'Seamless Pattern'}
            </span>
          </label>
          
          <div className="grid grid-cols-2 gap-2 p-1 bg-stone-100/90 rounded-xl border border-stone-200/80">
            <button
              type="button"
              onClick={() => onChange({ 
                ...config, 
                outputType: 'pattern'
              })}
              className={`flex flex-col items-center justify-center p-2.5 rounded-lg text-left transition-all relative ${
                !isIllustration
                  ? 'bg-white text-stone-900 shadow-sm border border-stone-200 ring-1 ring-amber-500/20'
                  : 'text-stone-500 hover:text-stone-800 hover:bg-white/60'
              }`}
            >
              <div className="flex items-center gap-1.5 mb-0.5">
                <Repeat size={14} className={!isIllustration ? 'text-amber-600' : 'text-stone-400'} />
                <span className="text-xs font-bold">Pattern</span>
              </div>
              <span className="text-[9px] text-stone-400 text-center font-medium leading-tight">
                Seamless Repeat
              </span>
            </button>

            <button
              type="button"
              onClick={() => onChange({ 
                ...config, 
                outputType: 'illustration',
                includeElements: false,
                onlyElements: false
              })}
              className={`flex flex-col items-center justify-center p-2.5 rounded-lg text-left transition-all relative ${
                isIllustration
                  ? 'bg-white text-stone-900 shadow-sm border border-stone-200 ring-1 ring-amber-500/20'
                  : 'text-stone-500 hover:text-stone-800 hover:bg-white/60'
              }`}
            >
              <div className="flex items-center gap-1.5 mb-0.5">
                <Image size={14} className={isIllustration ? 'text-amber-600' : 'text-stone-400'} />
                <span className="text-xs font-bold">Story Motif</span>
              </div>
              <span className="text-[9px] text-stone-400 text-center font-medium leading-tight">
                Focal Illustration
              </span>
            </button>
          </div>
          
          <p className="text-[10px] text-stone-400 leading-normal px-0.5 italic">
            {isIllustration 
              ? 'Generates unified focal narrative story motifs with organic vignette contours ready for pattern layouts.' 
              : 'Generates perfectly repeating seamless pattern tiles for textile yardage printing.'}
          </p>
        </section>

        {/* Pattern Format Switcher: Pattern Tile vs Repeated Pattern Sheet */}
        {!isIllustration && (
          <section className="space-y-2.5 p-3.5 bg-amber-50/50 rounded-xl border border-amber-200/70">
            <label className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-stone-700">
              <span className="flex items-center gap-1.5">
                <LayoutGrid size={14} className="text-amber-600" />
                Pattern Format
              </span>
              <span className="text-[10px] font-bold text-amber-700 bg-amber-100/80 px-2 py-0.5 rounded-md border border-amber-200">
                {config.patternFormat === 'sheet' ? 'Repeated Sheet' : 'Pattern Tile'}
              </span>
            </label>

            <div className="grid grid-cols-2 gap-2 p-1 bg-stone-100/90 rounded-xl border border-stone-200/80">
              <button
                type="button"
                onClick={() => onChange({ ...config, patternFormat: 'tile' })}
                className={`flex flex-col items-center justify-center p-2.5 rounded-lg text-left transition-all relative ${
                  (config.patternFormat || 'tile') === 'tile'
                    ? 'bg-white text-stone-900 shadow-sm border border-stone-200 ring-1 ring-amber-500/20'
                    : 'text-stone-500 hover:text-stone-800 hover:bg-white/60'
                }`}
              >
                <div className="flex items-center gap-1.5 mb-0.5">
                  <Square size={14} className={(config.patternFormat || 'tile') === 'tile' ? 'text-amber-600' : 'text-stone-400'} />
                  <span className="text-xs font-bold">Tile (1:1)</span>
                </div>
                <span className="text-[9px] text-stone-400 text-center font-medium leading-tight">
                  Single repeat unit
                </span>
              </button>

              <button
                type="button"
                onClick={() => onChange({ ...config, patternFormat: 'sheet' })}
                className={`flex flex-col items-center justify-center p-2.5 rounded-lg text-left transition-all relative ${
                  config.patternFormat === 'sheet'
                    ? 'bg-white text-stone-900 shadow-sm border border-stone-200 ring-1 ring-amber-500/20'
                    : 'text-stone-500 hover:text-stone-800 hover:bg-white/60'
                }`}
              >
                <div className="flex items-center gap-1.5 mb-0.5">
                  <LayoutGrid size={14} className={config.patternFormat === 'sheet' ? 'text-amber-600' : 'text-stone-400'} />
                  <span className="text-xs font-bold">Sheet (Yardage)</span>
                </div>
                <span className="text-[9px] text-stone-400 text-center font-medium leading-tight">
                  Continuous repeated yardage
                </span>
              </button>
            </div>

            <p className="text-[10px] text-stone-500 leading-normal px-0.5 italic">
              {config.patternFormat === 'sheet'
                ? 'AI generates a full fabric yardage displaying continuous pattern repetitions across rows and columns.'
                : 'AI generates a single 1:1 seamless repeat tile for digital tiling and production.'}
            </p>
          </section>
        )}

        {/* Collection Theme Selector */}
        <section className="space-y-3">
          <label className="flex items-center gap-2 text-sm font-semibold text-stone-700">
            <Sparkles size={16} className="text-amber-600" />
            Collection Theme
          </label>
          
          <select
            value={config.theme || 'none'}
            onChange={(e) => onChange({ ...config, theme: e.target.value })}
            className="w-full bg-stone-50 border border-stone-200 rounded-md p-2.5 text-xs font-semibold text-stone-700 outline-none focus:ring-2 focus:ring-amber-500/20 cursor-pointer transition-all"
          >
            <option value="none">Let AI Decide (Freeform Theme)</option>
            <option value="christmas">Christmas Holiday (Holly, Pine, Warm Reds & Greens)</option>
            <option value="halloween">Spooky Halloween (Gothic Cobwebs, Pumpkins, Orange & Black)</option>
            <option value="autumn">Autumn Harvest (Foliage, Acorns, Mustard & Ochre)</option>
            <option value="springtime">Springtime Meadow (Cherry Blossoms, Wildflowers & Pastels)</option>
            <option value="oceanic">Oceanic Depth (Corals, Shells, Aquamarine & Seafoam)</option>
            <option value="royal">Royal Regency (Damasks, Gold Filigree, Emerald & Crimson)</option>
            <option value="celestial">Celestial Skies (Constellations, Moons, Indigo & Star Gold)</option>
            <option value="custom">Custom Theme...</option>
          </select>

          {config.theme === 'custom' && (
            <input
              type="text"
              value={config.customTheme || ''}
              onChange={(e) => onChange({ ...config, customTheme: e.target.value })}
              placeholder="e.g. Desert Sunset, Retro Cyberpunk..."
              className="w-full bg-stone-50 border border-stone-200 rounded-lg p-2.5 text-xs text-stone-700 outline-none focus:ring-2 focus:ring-amber-500/20 transition-all font-medium"
            />
          )}
        </section>

        {/* Textile Master Style Selector */}
        <section className="space-y-3">
          <label className="flex items-center gap-2 text-sm font-semibold text-stone-700">
            <Palette size={16} className="text-amber-600" />
            Textile Master Style
          </label>
          
          <select
            value={config.selectedStyle || ''}
            onChange={(e) => onChange({ ...config, selectedStyle: e.target.value || undefined })}
            className="w-full bg-stone-50 border border-stone-200 rounded-md p-2.5 text-xs font-semibold text-stone-700 outline-none focus:ring-2 focus:ring-amber-500/20 cursor-pointer transition-all"
          >
            <option value="">Let AI Decide (Freeform Style)</option>
            {textileStyles.map((style) => (
              <option key={style.id} value={style.id}>
                {style.name} ({style.era})
              </option>
            ))}
          </select>

          {config.selectedStyle && (() => {
            const currentStyle = textileStyles.find(s => s.id === config.selectedStyle);
            if (!currentStyle) return null;
            return (
              <div className={`p-4 rounded-xl border text-[11px] leading-relaxed space-y-2.5 transition-all duration-300 ${currentStyle.accentBg}`}>
                <div className="flex justify-between items-center border-b pb-1.5 border-stone-250/20">
                  <span className={`font-bold uppercase tracking-wider text-[10px] ${currentStyle.accentText}`}>
                    {currentStyle.name} Style
                  </span>
                  <span className="text-[9px] text-stone-500 font-semibold uppercase">
                    {currentStyle.origin}
                  </span>
                </div>
                
                <p className="text-stone-600 italic">
                  "{currentStyle.description}"
                </p>

                <div className="space-y-1">
                  <span className="text-[9px] font-bold text-stone-400 uppercase tracking-widest block">Classic Motifs</span>
                  <div className="flex flex-wrap gap-1">
                    {currentStyle.motifs.map((motif, i) => (
                      <span key={i} className="px-1.5 py-0.5 bg-white/70 border border-stone-200 text-[10px] text-stone-600 rounded">
                        {motif}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="text-[10px] text-stone-500 border-t pt-1.5 border-stone-250/20 flex flex-col gap-0.5">
                  <span>Vibe: <span className="font-semibold text-stone-700">{currentStyle.vibe}</span></span>
                </div>
              </div>
            );
          })()}
        </section>

        {/* Custom Instructions */}
        <section>
          <label className="flex items-center gap-2 text-sm font-semibold text-stone-700 mb-2">
            <MessageSquareText size={16} className="text-stone-400" />
            Style Comments
          </label>
          <textarea
            value={config.customInstructions}
            onChange={(e) => onChange({ ...config, customInstructions: e.target.value })}
            placeholder="e.g., Make it look vintage, add delicate stars, keep it high-contrast..."
            className="w-full bg-stone-50 border border-stone-200 rounded-md p-3 text-xs text-stone-700 outline-none focus:ring-2 focus:ring-amber-500/20 min-h-[80px] resize-none"
          />
        </section>

        {/* Output Resolution */}
        <section>
          <div className="flex items-center justify-between mb-3">
            <label className="flex items-center gap-2 text-sm font-semibold text-stone-700">
              <Monitor size={16} className="text-stone-400" />
              Output Resolution
            </label>
            <span className="text-[10px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
              Gemini 3 Pro Image
            </span>
          </div>
          <div className="flex bg-stone-100 p-1 rounded-lg gap-1">
            {(['1K', '2K', '4K'] as const).map((res) => (
              <button
                key={res}
                onClick={() => onChange({ ...config, resolution: res })}
                className={`flex-1 py-1.5 text-xs font-bold rounded-md transition-all relative ${
                  config.resolution === res 
                    ? 'bg-white text-amber-700 shadow-sm' 
                    : 'text-stone-500 hover:text-stone-700'
                }`}
              >
                {res === '1K' ? '1K (1024px)' : res === '2K' ? '2K (Pro)' : '4K (Ultra)'}
                {(res === '2K' || res === '4K') && (
                  <Sparkles size={8} className="absolute top-1 right-1 text-amber-500 animate-pulse" />
                )}
              </button>
            ))}
          </div>
        </section>

        {/* Blueprint Type Selection (What type of prints to generate) */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-stone-700">
              <Layers size={14} className="text-amber-600" />
              <span>Blueprint Assortment Focus</span>
            </label>
            <span className="text-[10px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200/70">
              {selectedBlueprintOpt.badge}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-1.5 p-1 bg-stone-100/90 rounded-xl border border-stone-200/80">
            {blueprintOptions.map((opt) => {
              const Icon = opt.icon;
              const isSelected = activeBlueprintType === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    onChange({
                      ...config,
                      blueprintType: opt.id,
                      onlyElements: opt.id === 'elements',
                      includeElements: opt.id === 'elements' ? true : config.includeElements
                    });
                  }}
                  className={`flex items-center gap-2 p-2 rounded-lg text-left transition-all relative ${
                    isSelected
                      ? 'bg-white text-stone-900 shadow-sm border border-stone-200 font-bold ring-1 ring-amber-500/20'
                      : 'text-stone-600 hover:text-stone-900 hover:bg-white/60 font-medium'
                  }`}
                >
                  <Icon size={14} className={isSelected ? 'text-amber-600 flex-shrink-0' : 'text-stone-400 flex-shrink-0'} />
                  <span className="text-xs truncate">{opt.label}</span>
                </button>
              );
            })}
          </div>

          <p className="text-[10px] text-stone-500 leading-relaxed italic bg-amber-50/40 p-2.5 rounded-lg border border-amber-100/60">
            {isIllustration ? selectedBlueprintOpt.illustrationDesc : selectedBlueprintOpt.patternDesc}
          </p>
        </section>

        {/* Pack Size */}
        <section>
          <label className="flex items-center gap-2 text-sm font-semibold text-stone-700 mb-3">
            <Layers size={16} className="text-stone-400" />
            Pack Size
          </label>
          <div className="grid grid-cols-4 gap-2">
            {[6, 24, 36, 42].map(size => (
              <button
                key={size}
                onClick={() => onChange({ ...config, packSize: size })}
                className={`py-2 text-sm rounded-md border transition-all ${
                  config.packSize === size 
                    ? 'bg-amber-50 border-amber-500 text-amber-700 font-bold' 
                    : 'bg-white border-stone-200 text-stone-600 hover:border-stone-300'
                }`}
              >
                {size}
              </button>
            ))}
          </div>
        </section>

        {/* Isolated Elements Toggle for Patterns or Character Toggle for Story Motifs */}
        {!isIllustration ? (
          <section className="bg-stone-50 p-4 rounded-xl border border-stone-100 space-y-4">
            <div>
              <label className="flex items-center justify-between text-sm font-semibold text-stone-700 cursor-pointer group">
                <div className="flex items-center gap-2">
                  <Box size={16} className="text-stone-400 group-hover:text-amber-500 transition-colors" />
                  <span>Isolated Clipart Elements</span>
                </div>
                <div className="relative inline-flex items-center cursor-pointer">
                  <input 
                    type="checkbox"
                    checked={config.includeElements}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      onChange({ 
                        ...config, 
                        includeElements: checked,
                        onlyElements: checked ? config.onlyElements : false 
                      });
                    }}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-stone-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-stone-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-amber-600"></div>
                </div>
              </label>
              <p className="text-[10px] text-stone-400 mt-2 leading-relaxed italic">
                Includes sheets with standalone isolated motifs and spots on clean solid ground.
              </p>
            </div>

            {config.includeElements && (
              <div className="pt-3 border-t border-stone-200/50">
                <label className="flex items-center justify-between text-xs font-semibold text-stone-600 cursor-pointer group pb-1">
                  <span className="text-stone-600 font-medium">Only Isolated Spot Elements</span>
                  <div className="relative inline-flex items-center cursor-pointer">
                    <input 
                      type="checkbox"
                      checked={config.onlyElements || false}
                      onChange={(e) => onChange({ ...config, onlyElements: e.target.checked })}
                      className="sr-only peer"
                    />
                    <div className="w-9 h-5 bg-stone-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-stone-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-amber-600"></div>
                  </div>
                </label>
                <p className="text-[9px] text-stone-400 italic leading-relaxed">
                  Generate only spot motifs and stickers without allover patterns.
                </p>
              </div>
            )}
          </section>
        ) : (
          <section className="bg-amber-50/60 p-4 rounded-xl border border-amber-200/80 space-y-3">
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-stone-800">
                <Users size={14} className="text-amber-600" />
                <span>Story Characters & Fauna</span>
              </label>
              <span className="text-[10px] font-semibold text-amber-900 bg-amber-200/60 px-2 py-0.5 rounded-full">
                {config.includeCharacters !== false ? 'With Characters' : 'No Characters'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-1.5 p-1 bg-stone-100/90 rounded-lg border border-stone-200/80">
              <button
                type="button"
                onClick={() => onChange({ ...config, includeCharacters: true })}
                className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-md text-xs transition-all ${
                  config.includeCharacters !== false
                    ? 'bg-white text-stone-900 shadow-sm border border-stone-200 font-bold ring-1 ring-amber-500/20'
                    : 'text-stone-500 hover:text-stone-800 hover:bg-white/60 font-medium'
                }`}
              >
                <Smile size={13} className={config.includeCharacters !== false ? 'text-amber-600' : 'text-stone-400'} />
                <span className="truncate">With Characters</span>
              </button>

              <button
                type="button"
                onClick={() => onChange({ ...config, includeCharacters: false })}
                className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-md text-xs transition-all ${
                  config.includeCharacters === false
                    ? 'bg-white text-stone-900 shadow-sm border border-stone-200 font-bold ring-1 ring-amber-500/20'
                    : 'text-stone-500 hover:text-stone-800 hover:bg-white/60 font-medium'
                }`}
              >
                <Flower2 size={13} className={config.includeCharacters === false ? 'text-amber-600' : 'text-stone-400'} />
                <span className="truncate">Flora & Objects Only</span>
              </button>
            </div>

            <p className="text-[10px] text-amber-900/80 leading-relaxed italic">
              {config.includeCharacters !== false
                ? 'Narratives include woodland fauna, birds, or fairytale characters interacting with surroundings.'
                : 'Narratives strictly without living beings — purely botany, florals, still-life, architecture, and objects.'}
            </p>
          </section>
        )}
      </div>

      <div className="p-6 border-t border-stone-200 bg-stone-50">
        {isGenerating && (
          <div className="mb-4">
            <div className="flex justify-between text-xs text-stone-500 mb-1 font-mono">
              <span>Generating...</span>
              <span>{Math.round(progress)}%</span>
            </div>
            <div className="h-1.5 w-full bg-stone-200 rounded-full overflow-hidden">
              <div 
                className="h-full bg-amber-500 transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        )}
        <button
          onClick={onGenerate}
          disabled={isGenerating || !hasPlans}
          className={`w-full font-bold py-3 px-4 rounded-lg shadow-md transition-all flex items-center justify-center gap-2 ${
            isGenerating 
              ? 'bg-stone-300 text-stone-500 cursor-not-allowed' 
              : hasPlans 
                ? 'bg-amber-600 hover:bg-amber-700 text-white animate-pulse' 
                : 'bg-stone-200 text-stone-400 cursor-not-allowed'
          }`}
        >
          {isGenerating 
            ? (isIllustration ? 'Illustrating Artworks...' : 'Weaving Magic...') 
            : hasPlans 
              ? (isIllustration ? 'Produce Illustration Series' : 'Produce Collection') 
              : 'Waiting for Blueprint...'}
        </button>
      </div>
    </div>
  );
};

export default ConfigPanel;
