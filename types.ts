
export enum FabricCategory {
  HERO = 'Hero Print',
  SECONDARY = 'Secondary Floral',
  ELEMENTS = 'Isolated Elements',
  GEOMETRIC = 'Geometric',
  NOVELTY = 'Novelty'
}

export interface ColorInfo {
  hex: string;
  name: string;
  description: string;
}

export interface ColorPalette {
  mainColors: ColorInfo[];
  supportingColors: ColorInfo[];
  accentColor?: ColorInfo;
  softVersion: string[];
  boldVersion: string[];
}

export interface CollectionContext {
  style: string;
  palette: ColorPalette;
  theme: string;
  harmonyExplanation: string;
}

export type PatternFormat = 'tile' | 'sheet';

export interface SeamlessAnalysisResult {
  file: string;
  status: string;
  seamless_flag: 'PASS' | 'REVIEW' | 'FAIL' | 'ERROR';
  is_seamless: boolean;
  seamless_percent: number;
  selected_size: [number, number];
  selected_origin: [number, number];
  candidates_tested: number;
  output_file?: string;
  output_path?: string;
  period_x?: number;
  period_y?: number;
  confidence_x?: number;
  confidence_y?: number;
  x_flag?: string;
  y_flag?: string;
  corner_flag?: string;
  x_worst_ratio?: number;
  y_worst_ratio?: number;
  corner_worst_ratio?: number;
  base64_tile?: string;
  base64_preview_grid?: string;
}

export interface FabricPattern {
  id: string;
  name?: string;
  url: string;
  lineArtUrl?: string;
  category: FabricCategory;
  prompt: string;
  customCompiledPrompt?: string;
  scale: 'small' | 'medium' | 'large' | string;
  locked: boolean;
  base64?: string;
  outputType?: 'pattern' | 'illustration';
  patternFormat?: PatternFormat;
  resolution?: string;
  status?: string;
  seamlessResult?: SeamlessAnalysisResult;
}

export interface SavedCollection {
  id: string;
  name: string;
  timestamp: string;
  patterns: FabricPattern[];
  context: CollectionContext;
}

export interface PatternPlan {
  id: string;
  category: FabricCategory;
  description: string;
  suggestedMotif: string;
  customCompiledPrompt?: string;
  targetModel?: string;
  resolution?: OutputResolution;
}

export type BlueprintType = 'balanced' | 'hero' | 'geometric' | 'secondary' | 'novelty' | 'elements';

export type OutputResolution = '1K' | '2K' | '4K';

export interface CollectionConfig {
  packSize: number;
  scaleRange: 'balanced' | 'small' | 'large';
  resolution: OutputResolution;
  customInstructions?: string;
  blueprintType?: BlueprintType;
  includeElements: boolean;
  onlyElements?: boolean;
  selectedStyle?: string;
  theme?: string;
  customTheme?: string;
  outputType?: 'pattern' | 'illustration';
  patternFormat?: PatternFormat;
  includeCharacters?: boolean;
}

export interface TrendInspiration {
  overview: string;
  motifs: string[];
  historicalContext: string;
  links: { title: string; uri: string }[];
}

export interface AiImageRequestPayload {
  id: string;
  type: 'pattern' | 'lineart' | 'infill' | 'elements' | 'custom';
  title: string;
  model: string;
  modelsToAttempt: string[];
  prompt: string;
  skipIntercept?: boolean;
  imageConfig: {
    aspectRatio: string;
    imageSize?: OutputResolution;
  };
  contents: {
    parts: Array<{
      text?: string;
      inlineData?: {
        data: string;
        mimeType: string;
      };
    }>;
  };
  meta?: {
    category?: FabricCategory;
    theme?: string;
    style?: string;
    palette?: string[];
    outputType?: 'pattern' | 'illustration';
    patternFormat?: PatternFormat;
    specificMotif?: string;
    [key: string]: any;
  };
  timestamp: number;
}

export interface DevModeRequestLog {
  id: string;
  timestamp: string;
  request: AiImageRequestPayload;
  status: 'pending' | 'success' | 'error' | 'skipped' | 'cancelled';
  durationMs?: number;
  resultImageUrl?: string;
  errorMessage?: string;
}

export interface DevModeSettings {
  isEnabled: boolean;
  interceptRequests: boolean;
  modelOverride?: string;
  resolutionOverride?: OutputResolution;
  appendCustomPrompt?: string;
  autoApproveRemainingBatch?: boolean;
}
