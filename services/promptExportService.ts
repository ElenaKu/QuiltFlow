import { CollectionContext, CollectionConfig, PatternPlan, FabricPattern, FabricCategory, OutputResolution } from '../types';

export interface ExportPromptItem {
  id: string;
  index: number;
  category: string;
  categorySlug?: string;
  motif: string;
  prompt: string;
  negativePrompt: string;
  outputType: 'pattern' | 'illustration';
  patternFormat?: 'tile' | 'sheet';
  aspectRatio: string;
  targetResolution: OutputResolution;
  recommendedModel: string;
  seamlessTileable: boolean;
  scale?: 'small' | 'medium' | 'large';
  hasGeneratedImage?: boolean;
}

export interface ExportPromptsData {
  exportTitle: string;
  version: string;
  exportedAt: string;
  source: string;
  collection: {
    theme: string;
    style: string;
    designTechnique?: string;
    colorHarmony?: string;
    patternFormat?: 'tile' | 'sheet';
    palette?: {
      mainColors: { name: string; hex: string; description?: string }[];
      supportingColors: { name: string; hex: string; description?: string }[];
      accentColor?: { name: string; hex: string; description?: string };
      allHexCodes: string[];
    };
  };
  totalPrompts: number;
  prompts: string[];
  items: ExportPromptItem[];
}

export type ExportFormatPreset = 'complete' | 'prompts_array' | 'batch_sd' | 'key_value';

export function getCategorySlug(cat: string): string {
  const lower = (cat || '').toLowerCase().trim();
  if (lower === 'hero print' || lower === 'hero' || lower.startsWith('hero')) return 'hero';
  if (lower === 'secondary floral' || lower === 'secondary' || lower.startsWith('second') || lower.includes('floral')) return 'secondary';
  if (lower === 'novelty' || lower.startsWith('novel')) return 'novelty';
  if (lower === 'isolated elements' || lower === 'elements' || lower.includes('elem') || lower.includes('clip') || lower.includes('isolat')) return 'elements';
  if (lower === 'geometric' || lower.includes('geom')) return 'geometric';
  
  if (lower.includes('hero')) return 'hero';
  if (lower.includes('novel')) return 'novelty';
  return 'hero';
}

/**
 * Builds standard structured JSON data containing all prompts generated
 * from the uploaded image / context.
 */
export function buildPromptsExportData(
  context: CollectionContext | null,
  plannedPlans: PatternPlan[],
  patterns: FabricPattern[],
  config: CollectionConfig,
  hasReferenceImage: boolean
): ExportPromptsData {
  const defaultNegative = "blurry, low quality, distorted, watermark, signature, text, out of frame, bad anatomy, artifacts, oversaturated, muddy colors, visible seams";
  
  // Combine patterns and planned plans:
  // If patterns have been generated, their prompts take precedence (may have user edits),
  // but if there are plans not yet turned into patterns, include those too.
  const items: ExportPromptItem[] = [];
  
  if (patterns.length > 0) {
    patterns.forEach((p, idx) => {
      const categoryVal = p.category || plannedPlans[idx]?.category || FabricCategory.HERO;
      items.push({
        id: p.id,
        index: idx + 1,
        category: categoryVal,
        categorySlug: getCategorySlug(categoryVal),
        motif: plannedPlans[idx]?.suggestedMotif || `${categoryVal} ${idx + 1}`,
        prompt: p.prompt,
        negativePrompt: defaultNegative,
        outputType: p.outputType || config.outputType || 'pattern',
        patternFormat: p.patternFormat || config.patternFormat || 'tile',
        aspectRatio: "1:1",
        targetResolution: config.resolution || '2K',
        recommendedModel: "Imagen 3 / SDXL / Midjourney v6 / FLUX.1",
        seamlessTileable: (p.outputType || config.outputType) !== 'illustration',
        scale: (p.scale as 'small' | 'medium' | 'large') || 'medium',
        hasGeneratedImage: true
      });
    });

    // If plannedPlans has more items than patterns generated so far
    if (plannedPlans.length > patterns.length) {
      for (let i = patterns.length; i < plannedPlans.length; i++) {
        const plan = plannedPlans[i];
        const categoryVal = plan.category || FabricCategory.HERO;
        items.push({
          id: plan.id,
          index: i + 1,
          category: categoryVal,
          categorySlug: getCategorySlug(categoryVal),
          motif: plan.suggestedMotif,
          prompt: plan.description,
          negativePrompt: defaultNegative,
          outputType: config.outputType || 'pattern',
          patternFormat: config.patternFormat || 'tile',
          aspectRatio: "1:1",
          targetResolution: config.resolution || '2K',
          recommendedModel: "Imagen 3 / SDXL / Midjourney v6 / FLUX.1",
          seamlessTileable: config.outputType !== 'illustration',
          hasGeneratedImage: false
        });
      }
    }
  } else if (plannedPlans.length > 0) {
    plannedPlans.forEach((plan, idx) => {
      const categoryVal = plan.category || FabricCategory.HERO;
      items.push({
        id: plan.id,
        index: idx + 1,
        category: categoryVal,
        categorySlug: getCategorySlug(categoryVal),
        motif: plan.suggestedMotif,
        prompt: plan.description,
        negativePrompt: defaultNegative,
        outputType: config.outputType || 'pattern',
        patternFormat: config.patternFormat || 'tile',
        aspectRatio: "1:1",
        targetResolution: config.resolution || '2K',
        recommendedModel: "Imagen 3 / SDXL / Midjourney v6 / FLUX.1",
        seamlessTileable: config.outputType !== 'illustration',
        hasGeneratedImage: false
      });
    });
  }

  const allHexCodes = context?.palette
    ? [
        ...context.palette.mainColors.map(c => c.hex),
        ...context.palette.supportingColors.map(c => c.hex),
        context.palette.accentColor?.hex
      ].filter(Boolean) as string[]
    : [];

  const themeName = context?.theme || config.theme || "Custom Fabric Collection";
  const styleName = context?.style || config.selectedStyle || "Professional Textile Print";

  return {
    exportTitle: "QuiltFlow AI Prompts Export",
    version: "1.0",
    exportedAt: new Date().toISOString(),
    source: hasReferenceImage
      ? "Generated based on uploaded sample image analysis"
      : "Generated based on design configuration",
    collection: {
      theme: themeName,
      style: styleName,
      colorHarmony: context?.harmonyExplanation || undefined,
      patternFormat: config.patternFormat || 'tile',
      palette: context?.palette ? {
        mainColors: context.palette.mainColors.map(c => ({ name: c.name, hex: c.hex, description: c.description })),
        supportingColors: context.palette.supportingColors.map(c => ({ name: c.name, hex: c.hex, description: c.description })),
        accentColor: context.palette.accentColor ? { 
          name: context.palette.accentColor.name, 
          hex: context.palette.accentColor.hex, 
          description: context.palette.accentColor.description 
        } : undefined,
        allHexCodes
      } : undefined
    },
    totalPrompts: items.length,
    prompts: items.map(item => item.prompt),
    items
  };
}

/**
 * Formats data according to selected preset (Complete, Array of Strings, Batch SD/ComfyUI, or Key-Value)
 */
export function formatPromptsJson(data: ExportPromptsData, format: ExportFormatPreset): string {
  switch (format) {
    case 'prompts_array':
      return JSON.stringify(data.prompts, null, 2);

    case 'batch_sd':
      return JSON.stringify({
        app: "QuiltFlow AI Batch Prompts",
        theme: data.collection.theme,
        style: data.collection.style,
        batch_size: data.totalPrompts,
        prompts: data.items.map(it => {
          const dim = it.targetResolution === '4K' ? 4096 : (it.targetResolution === '2K' ? 2048 : 1024);
          return {
            id: it.index,
            category: it.category,
            category_slug: it.categorySlug,
            name: `${it.category} - ${it.motif}`,
            positive_prompt: it.prompt,
            negative_prompt: it.negativePrompt,
            width: dim,
            height: dim,
            tiling: it.seamlessTileable
          };
        })
      }, null, 2);

    case 'key_value': {
      const map: Record<string, string> = {};
      data.items.forEach(it => {
        const key = `${it.index}. [${it.category}] ${it.motif}`;
        map[key] = it.prompt;
      });
      return JSON.stringify(map, null, 2);
    }

    case 'complete':
    default:
      return JSON.stringify(data, null, 2);
  }
}

/**
 * Triggers browser download of a JSON file
 */
export function downloadJsonFile(jsonString: string, filename: string) {
  const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8;' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = filename.endsWith('.json') ? filename : `${filename}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(link.href);
}
