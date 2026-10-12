import { FabricPattern, SeamlessAnalysisResult } from '../types';

export interface BatchSeamlessResponse {
  success: boolean;
  total_processed: number;
  seamless_count: number;
  results: (SeamlessAnalysisResult & { patternId: string })[];
}

export interface BatchProgressInfo {
  current: number;
  total: number;
  pattern: FabricPattern;
  percent: number;
  result?: SeamlessAnalysisResult;
  error?: string;
}

export type BatchProgressCallback = (info: BatchProgressInfo) => void;

export const analyzePatternSeamlessness = async (
  pattern: FabricPattern,
  options?: { signal?: AbortSignal }
): Promise<SeamlessAnalysisResult> => {
  if (!pattern || !pattern.url) {
    throw new Error('Pattern contains no image data for analysis');
  }

  const payload = {
    id: pattern.id,
    imageUrl: pattern.url,
    name: pattern.category || pattern.prompt?.slice(0, 30) || pattern.id,
  };

  const response = await fetch('/api/seamless/analyze', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
    signal: options?.signal,
  });

  if (!response.ok) {
    const rawText = await response.text().catch(() => '');
    let errorMessage = `Server error (${response.status})`;
    try {
      const errorJson = JSON.parse(rawText);
      if (errorJson.error) errorMessage = errorJson.error;
    } catch {
      if (response.status === 413) {
        errorMessage = 'Image size exceeds server payload limits (413 Payload Too Large)';
      } else if (response.status === 504 || response.status === 502) {
        errorMessage = 'Server response timeout';
      } else if (rawText) {
        errorMessage = rawText.slice(0, 200);
      }
    }
    throw new Error(errorMessage);
  }

  const data = await response.json();
  if (!data.success || !data.result) {
    throw new Error(data.error || 'Invalid response from seamless analysis service');
  }

  return data.result;
};

/**
 * Robust progressive batch analysis:
 * Processes each pattern with live progress and fault-tolerance so one failed pattern
 * doesn't break the entire collection analysis, and the UI receives real-time updates.
 */
export const analyzeBatchSeamlessness = async (
  patterns: FabricPattern[],
  onProgress?: BatchProgressCallback,
  options?: { signal?: AbortSignal }
): Promise<BatchSeamlessResponse> => {
  if (!patterns || patterns.length === 0) {
    return {
      success: true,
      total_processed: 0,
      seamless_count: 0,
      results: [],
    };
  }

  const results: (SeamlessAnalysisResult & { patternId: string })[] = [];
  const total = patterns.length;

  for (let i = 0; i < total; i++) {
    if (options?.signal?.aborted) {
      break;
    }

    const pattern = patterns[i];
    const currentNum = i + 1;

    try {
      const analysisResult = await analyzePatternSeamlessness(pattern, options);
      const mapped = {
        ...analysisResult,
        patternId: pattern.id,
      };
      results.push(mapped);

      if (onProgress) {
        onProgress({
          current: currentNum,
          total,
          pattern,
          percent: Math.round((currentNum / total) * 100),
          result: mapped,
        });
      }
    } catch (err: any) {
      if (options?.signal?.aborted) {
        break;
      }

      console.warn(`Seamless analysis failed for pattern ${pattern.id}:`, err);
      const fallbackResult: SeamlessAnalysisResult & { patternId: string } = {
        patternId: pattern.id,
        file: `${pattern.category || 'pattern'}.png`,
        status: `ERROR: ${err.message || 'Analysis failed'}`,
        seamless_flag: 'ERROR',
        is_seamless: false,
        seamless_percent: 0,
        selected_size: [1000, 1000],
        selected_origin: [0, 0],
        candidates_tested: 0,
      };
      results.push(fallbackResult);

      if (onProgress) {
        onProgress({
          current: currentNum,
          total,
          pattern,
          percent: Math.round((currentNum / total) * 100),
          error: err.message || 'Processing error',
        });
      }
    }
  }

  const seamlessCount = results.filter(
    (r) => r.is_seamless || r.seamless_flag === 'PASS'
  ).length;

  return {
    success: true,
    total_processed: results.length,
    seamless_count: seamlessCount,
    results,
  };
};
