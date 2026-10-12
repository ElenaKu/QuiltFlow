/**
 * Comprehensive Developer Mode Logger for QuiltFlow AI Studio.
 * Provides maximum visibility, color-coded structured console output,
 * real-time heartbeats during Gemini API calls, latency tracking,
 * color swatches, error diagnostics, and interactive debug utilities.
 */

export interface GenerationLogContext {
  id: string;
  title: string;
  category?: string;
  motif?: string;
  model: string;
  modelsToAttempt: string[];
  resolution?: string;
  aspectRatio?: string;
  prompt: string;
  palette?: string[];
  devModeEnabled: boolean;
  interceptEnabled: boolean;
  skipIntercept?: boolean;
  startTime: number;
}

const STYLES = {
  header: 'background: #d97706; color: #ffffff; font-weight: bold; font-size: 13px; padding: 4px 10px; border-radius: 4px;',
  headerSub: 'color: #fbbf24; font-weight: bold; font-size: 13px;',
  subHeader: 'background: #334155; color: #f8fafc; font-weight: bold; font-size: 11px; padding: 2px 6px; border-radius: 3px;',
  success: 'background: #059669; color: #ffffff; font-weight: bold; font-size: 12px; padding: 3px 8px; border-radius: 4px;',
  error: 'background: #dc2626; color: #ffffff; font-weight: bold; font-size: 12px; padding: 3px 8px; border-radius: 4px;',
  warning: 'background: #ea580c; color: #ffffff; font-weight: bold; font-size: 11px; padding: 2px 6px; border-radius: 3px;',
  info: 'color: #38bdf8; font-weight: bold; font-size: 11px;',
  prompt: 'color: #fef08a; font-family: monospace; font-size: 11px; background: #0c0a09; padding: 6px 10px; border-radius: 4px; display: block; border: 1px solid #44403c; line-height: 1.5;',
  badge: 'background: #1c1917; color: #fbbf24; border: 1px solid #78350f; padding: 1px 6px; border-radius: 3px; font-family: monospace; font-size: 11px; font-weight: bold;',
  heartbeat: 'color: #94a3b8; font-family: monospace; font-size: 11px;',
  timestamp: 'color: #78716c; font-size: 10px; font-family: monospace;'
};

class DevLogger {
  private activeHeartbeats: Map<string, any> = new Map();
  private requestStartTimes: Map<string, number> = new Map();

  private getTimestamp(): string {
    return new Date().toISOString().split('T')[1].replace('Z', '');
  }

  /**
   * Logs initial request creation with full parameters, palette, and prompt
   */
  public logStart(ctx: GenerationLogContext): void {
    this.requestStartTimes.set(ctx.id, ctx.startTime || Date.now());
    const ts = this.getTimestamp();

    console.log(
      `%c[QuiltFlow DevMode 🎨]%c START GENERATION: "${ctx.title}" %c${ts}`,
      STYLES.header,
      STYLES.headerSub,
      STYLES.timestamp
    );

    console.group(`%c⚙️ Request Configuration & Prompt [${ctx.id}]`, STYLES.info);
    
    // Core parameters table
    console.table({
      'Request ID': ctx.id,
      'Title / Subject': ctx.title,
      'Category': ctx.category || 'N/A',
      'Motif': ctx.motif || 'N/A',
      'Primary Model': ctx.model,
      'Resolution': ctx.resolution || '2K',
      'Aspect Ratio': ctx.aspectRatio || '1:1',
      'Dev Mode Active': ctx.devModeEnabled ? 'YES' : 'NO',
      'Interceptor Active': ctx.interceptEnabled ? 'YES (Will pause for review)' : 'NO (Direct execution)',
      'Skip Intercept Flag': Boolean(ctx.skipIntercept) ? 'TRUE' : 'FALSE'
    });

    // Fallback model sequence
    console.log(
      `%c🔄 Model Fallback Pipeline:%c ${ctx.modelsToAttempt.join(' ➡️ ')}`,
      'color: #a78bfa; font-weight: bold;',
      'color: #e2e8f0; font-family: monospace;'
    );

    // Color palette if provided
    if (ctx.palette && ctx.palette.length > 0) {
      console.log(`%c🎨 Injected Palette (${ctx.palette.length} colors):`, 'color: #38bdf8; font-weight: bold;');
      ctx.palette.forEach(hex => {
        console.log(
          `%c      %c ${hex}`,
          `background-color: ${hex}; border: 1px solid #78350f; border-radius: 3px; font-size: 13px; padding: 1px 10px; margin-right: 6px;`,
          'color: #f1f5f9; font-family: monospace; font-weight: bold;'
        );
      });
    }

    // Full Prompt Text
    const charCount = ctx.prompt?.length || 0;
    const wordCount = ctx.prompt ? ctx.prompt.trim().split(/\s+/).filter(Boolean).length : 0;
    const estTokens = Math.ceil(charCount / 4);

    console.log(
      `%c📝 Master AI Prompt (%c${charCount}%c chars, %c${wordCount}%c words, ~%c${estTokens}%c tokens):`,
      'color: #fbbf24; font-weight: bold;',
      'color: #38bdf8; font-weight: bold;',
      'color: #fbbf24; font-weight: bold;',
      'color: #38bdf8; font-weight: bold;',
      'color: #fbbf24; font-weight: bold;',
      'color: #38bdf8; font-weight: bold;',
      'color: #fbbf24; font-weight: bold;'
    );
    console.log(`%c${ctx.prompt}`, STYLES.prompt);

    console.groupEnd();
  }

  /**
   * Logs when execution pauses for developer review in Inspector Modal
   */
  public logInterceptWait(ticketId: string, title: string): void {
    const ts = this.getTimestamp();
    console.warn(
      `%c[QuiltFlow DevMode ⏸️]%c INTERCEPTOR ACTIVE: Waiting for user confirmation in Inspector Modal!\n` +
      `📌 Ticket ID: ${ticketId}\n` +
      `📌 Title: "${title}"\n` +
      `💡 Note: The request will not be sent to Gemini until you click "Generate Image" in the modal.\n` +
      `💡 Or run: __QUILTFLOW_DEBUG__.resolveTicket() in this console to approve instantly without UI! %c${ts}`,
      STYLES.warning,
      'color: #fb923c; font-weight: bold; font-size: 11px;',
      STYLES.timestamp
    );
  }

  /**
   * Logs when developer approves the intercepted prompt
   */
  public logInterceptApproved(ticketId: string, model: string, resolution: string, wasEdited: boolean): void {
    const ts = this.getTimestamp();
    console.log(
      `%c[QuiltFlow DevMode ▶️]%c INTERCEPT APPROVED: Dispatching to Gemini with model %c${model}%c [${resolution}] ${wasEdited ? '(Prompt was modified)' : '(Original prompt accepted)'} %c${ts}`,
      STYLES.subHeader,
      'color: #38bdf8; font-weight: bold;',
      STYLES.badge,
      'color: #38bdf8; font-weight: bold;',
      STYLES.timestamp
    );
  }

  /**
   * Logs when developer cancels or skips the ticket
   */
  public logInterceptCancelled(ticketId: string, reason: string): void {
    const ts = this.getTimestamp();
    console.log(
      `%c[QuiltFlow DevMode ⏹️]%c INTERCEPT CANCELLED: Ticket #${ticketId} cancelled (${reason}) %c${ts}`,
      STYLES.subHeader,
      'color: #94a3b8; font-style: italic;',
      STYLES.timestamp
    );
  }

  /**
   * Starts real-time heartbeat logger while waiting for Gemini API response
   */
  public startHeartbeat(requestId: string, model: string, timeoutMs: number): void {
    this.stopHeartbeat(requestId);

    const startTime = Date.now();
    const interval = setInterval(() => {
      const elapsed = (Date.now() - startTime) / 1000;
      const remaining = Math.max(0, (timeoutMs - (Date.now() - startTime)) / 1000);
      const ts = this.getTimestamp();

      console.log(
        `%c[QuiltFlow DevMode ⏳]%c [${model}] Waiting for Gemini response... %c${elapsed.toFixed(1)}s elapsed%c (timeout in ${remaining.toFixed(1)}s) %c${ts}`,
        'color: #fbbf24; font-weight: bold;',
        'color: #cbd5e1;',
        'color: #38bdf8; font-weight: bold; font-family: monospace;',
        'color: #64748b;',
        STYLES.timestamp
      );
    }, 3000);

    this.activeHeartbeats.set(requestId, interval);
  }

  /**
   * Stops heartbeat logger when API call returns or fails
   */
  public stopHeartbeat(requestId: string): void {
    const interval = this.activeHeartbeats.get(requestId);
    if (interval) {
      clearInterval(interval);
      this.activeHeartbeats.delete(requestId);
    }
  }

  /**
   * Logs initiation of a specific model call
   */
  public logModelAttempt(
    attemptIndex: number,
    totalAttempts: number,
    modelName: string,
    resolution: string,
    aspectRatio: string,
    timeoutMs: number
  ): void {
    const ts = this.getTimestamp();
    console.log(
      `%c[QuiltFlow DevMode 🚀]%c Calling Gemini API [Attempt ${attemptIndex + 1}/${totalAttempts}] -> %c${modelName}%c (res: ${resolution}, ratio: ${aspectRatio}, timeout: ${timeoutMs / 1000}s) %c${ts}`,
      STYLES.subHeader,
      'color: #c084fc; font-weight: bold;',
      STYLES.badge,
      'color: #c084fc;',
      STYLES.timestamp
    );
  }

  /**
   * Logs successful image generation
   */
  public logAttemptSuccess(
    requestId: string,
    modelName: string,
    durationMs: number,
    base64Length: number
  ): void {
    this.stopHeartbeat(requestId);
    const kbSize = Math.round(base64Length / 1024);
    const ts = this.getTimestamp();

    console.log(
      `%c[QuiltFlow DevMode ✅]%c SUCCESS: %c${modelName}%c returned image in %c${(durationMs / 1000).toFixed(2)}s%c (~${kbSize} KB base64) %c${ts}`,
      STYLES.success,
      'color: #34d399; font-weight: bold;',
      STYLES.badge,
      'color: #34d399; font-weight: bold;',
      'color: #fbbf24; font-weight: bold;',
      'color: #94a3b8;',
      STYLES.timestamp
    );
  }

  /**
   * Logs failure of a model attempt and reports if fallback is available
   */
  public logAttemptFailure(
    requestId: string,
    modelName: string,
    durationMs: number,
    error: any,
    isNextFallbackAvailable: boolean,
    nextModelName?: string
  ): void {
    this.stopHeartbeat(requestId);
    const errorMsg = error?.message || String(error);
    const isQuota = errorMsg.includes('quota') || errorMsg.includes('RESOURCE_EXHAUSTED') || errorMsg.includes('429');
    const isOverloaded = errorMsg.includes('overloaded') || errorMsg.includes('503') || errorMsg.includes('UNAVAILABLE');
    const isTimeout = errorMsg.includes('Timeout') || errorMsg.includes('aborted');
    const isDepleted = errorMsg.includes('402') || errorMsg.includes('depleted') || errorMsg.includes('prepayment');

    let badge = 'MODEL ERROR';
    if (isDepleted) badge = 'CREDITS DEPLETED (402)';
    else if (isQuota) badge = 'QUOTA EXHAUSTED (429)';
    else if (isOverloaded) badge = 'MODEL OVERLOADED (503)';
    else if (isTimeout) badge = 'REQUEST TIMEOUT (408)';

    const ts = this.getTimestamp();

    console.warn(
      `%c[QuiltFlow DevMode ⚠️ ${badge}]%c Model %c${modelName}%c failed after ${(durationMs / 1000).toFixed(2)}s %c${ts}\n` +
      `Error Message: ${errorMsg}\n` +
      (isNextFallbackAvailable 
        ? `➡️ Switching to fallback model: "${nextModelName || 'Next in pipeline'}"...` 
        : `❌ No more fallback models remaining in pipeline!`),
      STYLES.warning,
      'color: #f87171; font-weight: bold;',
      STYLES.badge,
      'color: #f87171;',
      STYLES.timestamp,
      error
    );
  }

  /**
   * Logs when all model attempts in the fallback pipeline have failed
   */
  public logAllFailed(
    requestId: string,
    totalDurationMs: number,
    errors: Array<{ model: string; error: any }>
  ): void {
    this.stopHeartbeat(requestId);
    const ts = this.getTimestamp();

    console.error(
      `%c[QuiltFlow DevMode ❌ ALL MODELS FAILED]%c Generation failed after ${(totalDurationMs / 1000).toFixed(2)}s across ${errors.length} model attempts. %c${ts}`,
      STYLES.error,
      'color: #ef4444; font-weight: bold;',
      STYLES.timestamp
    );

    console.table(
      errors.map((e, idx) => ({
        '#': idx + 1,
        'Model': e.model,
        'Error Message': e.error?.message || String(e.error),
        'Code / Status': e.error?.status || e.error?.code || 'N/A'
      }))
    );

    console.log(
      `%c💡 Troubleshooting Tips:\n` +
      `1. Check if your API key has quota or prepayment credits.\n` +
      `2. If a model is overloaded (503), flash-lite or flash usually recovers faster.\n` +
      `3. Open Dev Console in the bottom right to run a direct test generation.\n` +
      `4. In browser console, type: __QUILTFLOW_DEBUG__.help() for diagnostics tools.`,
      'color: #38bdf8; font-family: monospace; font-size: 11px;'
    );
  }

  /**
   * Logs general diagnostic and system messages
   */
  public logGeneral(tag: string, message: string, data?: any): void {
    const ts = this.getTimestamp();
    console.log(
      `%c[QuiltFlow DevMode: ${tag}]%c ${message} %c${ts}`,
      STYLES.subHeader,
      'color: #e2e8f0; font-weight: normal;',
      STYLES.timestamp,
      data !== undefined ? data : ''
    );
  }
}

export const devLogger = new DevLogger();
