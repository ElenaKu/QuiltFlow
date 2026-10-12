import { AiImageRequestPayload, DevModeRequestLog, DevModeSettings, OutputResolution } from '../types';
import { devLogger } from './devLogger';

export class DevModeSkipError extends Error {
  constructor(message = 'Image request skipped by user in Developer Mode.') {
    super(message);
    this.name = 'DevModeSkipError';
  }
}

export class DevModeCancelledError extends Error {
  constructor(message = 'Image generation cancelled by user in Developer Mode.') {
    super(message);
    this.name = 'DevModeCancelledError';
  }
}

const SETTINGS_STORAGE_KEY = 'quiltflow_dev_mode_settings';
const HISTORY_STORAGE_KEY = 'quiltflow_dev_request_history';
const MAX_HISTORY_ITEMS = 30;

const defaultSettings: DevModeSettings = {
  isEnabled: false,
  interceptRequests: true,
  autoApproveRemainingBatch: false
};

export interface InterceptTicket {
  id: string;
  request: AiImageRequestPayload;
  resolve: (request: AiImageRequestPayload) => void;
  reject: (reason: any) => void;
}

export interface ActiveGenerationStatus {
  id: string;
  title: string;
  model: string;
  prompt: string;
  resolution?: OutputResolution;
  status: 'intercepting' | 'generating' | 'success' | 'error';
  request: AiImageRequestPayload;
  resultImageUrl?: string;
  errorMessage?: string;
  startTime: number;
  durationMs?: number;
}

type SettingsListener = (settings: DevModeSettings) => void;
type HistoryListener = (history: DevModeRequestLog[]) => void;
type InterceptListener = (ticket: InterceptTicket | null) => void;
type ActiveGenListener = (status: ActiveGenerationStatus | null) => void;

class DevModeService {
  private settings: DevModeSettings;
  private history: DevModeRequestLog[] = [];
  private activeTicket: InterceptTicket | null = null;
  private activeGeneration: ActiveGenerationStatus | null = null;
  private settingsListeners: Set<SettingsListener> = new Set();
  private historyListeners: Set<HistoryListener> = new Set();
  private interceptListeners: Set<InterceptListener> = new Set();
  private activeGenListeners: Set<ActiveGenListener> = new Set();

  constructor() {
    this.settings = this.loadSettings();
    this.history = this.loadHistory();
  }

  private loadSettings(): DevModeSettings {
    try {
      const stored = localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (stored) {
        return { ...defaultSettings, ...JSON.parse(stored) };
      }
    } catch (e) {
      console.warn("DevModeService: Failed to parse stored settings", e);
    }
    return { ...defaultSettings };
  }

  private saveSettings(): void {
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(this.settings));
    } catch (e) {
      console.warn("DevModeService: Failed to save settings", e);
    }
    this.settingsListeners.forEach(listener => listener(this.settings));
  }

  private loadHistory(): DevModeRequestLog[] {
    try {
      const stored = localStorage.getItem(HISTORY_STORAGE_KEY);
      if (stored) {
        return JSON.parse(stored);
      }
    } catch (e) {
      console.warn("DevModeService: Failed to parse stored history", e);
    }
    return [];
  }

  private saveHistory(): void {
    try {
      // Don't save full base64 in localStorage to avoid quota limits
      const sanitized = this.history.slice(0, MAX_HISTORY_ITEMS).map(item => {
        return {
          ...item,
          resultImageUrl: item.resultImageUrl && item.resultImageUrl.startsWith('data:') 
            ? item.resultImageUrl.slice(0, 100) + '...[truncated]'
            : item.resultImageUrl,
          request: {
            ...item.request,
            contents: {
              parts: item.request.contents?.parts?.map(p => ({
                text: p.text,
                inlineData: p.inlineData ? { data: '[base64_hidden]', mimeType: p.inlineData.mimeType } : undefined
              })) || []
            }
          }
        };
      });
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(sanitized));
    } catch (e) {
      console.warn("DevModeService: Failed to save history to storage", e);
    }
    this.historyListeners.forEach(listener => listener(this.history));
  }

  public getSettings(): DevModeSettings {
    return { ...this.settings };
  }

  public isEnabled(): boolean {
    return this.settings.isEnabled;
  }

  public updateSettings(partial: Partial<DevModeSettings>): void {
    const prevEnabled = this.settings.isEnabled;
    this.settings = { ...this.settings, ...partial };
    this.saveSettings();

    if (partial.isEnabled !== undefined && partial.isEnabled !== prevEnabled) {
      if (partial.isEnabled) {
        console.log(
          '%c[QuiltFlow DevMode 🚀]%c Developer Mode ENABLED. Full console logging active (prompts, heartbeats, model attempts, latencies). Type %c__QUILTFLOW_DEBUG__.help()%c for console tools.',
          'background: #d97706; color: white; font-weight: bold; padding: 2px 6px; border-radius: 3px;',
          'color: #38bdf8; font-weight: bold;',
          'background: #1e293b; color: #f59e0b; padding: 1px 4px; border-radius: 2px; font-family: monospace;',
          'color: #38bdf8;'
        );
      } else {
        console.log(
          '%c[QuiltFlow DevMode]%c Developer Mode DISABLED.',
          'background: #475569; color: white; font-weight: bold; padding: 2px 6px; border-radius: 3px;',
          'color: #94a3b8;'
        );
      }
    }
  }

  public toggleDevMode(forced?: boolean): boolean {
    const nextState = forced !== undefined ? forced : !this.settings.isEnabled;
    this.updateSettings({ isEnabled: nextState });
    return nextState;
  }

  public setAutoApproveBatch(val: boolean): void {
    this.updateSettings({ autoApproveRemainingBatch: val });
  }

  public getHistory(): DevModeRequestLog[] {
    return [...this.history];
  }

  public clearHistory(): void {
    this.history = [];
    this.saveHistory();
  }

  public getActiveTicket(): InterceptTicket | null {
    return this.activeTicket;
  }

  public subscribeSettings(fn: SettingsListener): () => void {
    this.settingsListeners.add(fn);
    fn(this.settings);
    return () => this.settingsListeners.delete(fn);
  }

  public subscribeHistory(fn: HistoryListener): () => void {
    this.historyListeners.add(fn);
    fn(this.history);
    return () => this.historyListeners.delete(fn);
  }

  public subscribeIntercept(fn: InterceptListener): () => void {
    this.interceptListeners.add(fn);
    if (this.activeTicket) fn(this.activeTicket);
    return () => this.interceptListeners.delete(fn);
  }

  /**
   * Applies developer configuration overrides (e.g. forced model or resolution, appended rules)
   */
  public applyOverrides(request: AiImageRequestPayload): AiImageRequestPayload {
    const updated = { ...request };
    
    if (this.settings.modelOverride && this.settings.modelOverride.trim()) {
      updated.model = this.settings.modelOverride.trim();
      updated.modelsToAttempt = [this.settings.modelOverride.trim(), ...updated.modelsToAttempt.filter(m => m !== this.settings.modelOverride)];
    }

    if (this.settings.resolutionOverride) {
      updated.imageConfig = {
        ...updated.imageConfig,
        imageSize: this.settings.resolutionOverride
      };
    }

    if (this.settings.appendCustomPrompt && this.settings.appendCustomPrompt.trim()) {
      const extra = this.settings.appendCustomPrompt.trim();
      if (!updated.prompt.includes(extra)) {
        updated.prompt = `${updated.prompt}\n\n[DEVELOPER OVERRIDE]: ${extra}`;
        updated.contents = {
          parts: updated.contents.parts.map(part => {
            if (part.text) {
              return { ...part, text: `${part.text}\n\n[DEVELOPER OVERRIDE]: ${extra}` };
            }
            return part;
          })
        };
      }
    }

    return updated;
  }

  /**
   * Main interception hook called before sending any image request to Gemini.
   * If Dev Mode is ON and Intercept is enabled, returns a promise that resolves
   * when the user reviews/edits and approves the request in the Inspector Modal.
   */
  public async interceptRequest(rawPayload: AiImageRequestPayload): Promise<AiImageRequestPayload> {
    const payload = this.applyOverrides(rawPayload);

    // If explicit skipIntercept flag is provided (e.g. from direct dev test or internal runner): pass through immediately
    if (rawPayload.skipIntercept) {
      devLogger.logGeneral('INTERCEPT-BYPASS', `Direct execution without prompt inspection for: "${rawPayload.title}"`);
      return payload;
    }

    // If Dev Mode is disabled or interception is turned off: pass through immediately
    if (!this.settings.isEnabled || !this.settings.interceptRequests) {
      devLogger.logGeneral('INTERCEPT-DISABLED', `Dev Mode is ${this.settings.isEnabled ? 'ON' : 'OFF'}, Intercept is ${this.settings.interceptRequests ? 'ON' : 'OFF'}. Passing through immediately.`);
      return payload;
    }

    // If auto-approve batch is temporarily enabled: pass through immediately
    if (this.settings.autoApproveRemainingBatch) {
      devLogger.logGeneral('AUTO-APPROVE', `Batch auto-approve is active. Auto-approving: "${rawPayload.title}"`);
      return payload;
    }

    // Clean up any previously unresolved ticket to prevent hanging promises
    if (this.activeTicket) {
      devLogger.logGeneral('TICKET-SUPERSEDED', `Previous pending ticket #${this.activeTicket.id} was superseded by new request #${payload.id}`);
      const oldTicket = this.activeTicket;
      this.activeTicket = null;
      try {
        oldTicket.reject(new DevModeCancelledError('Superseded by new image generation request'));
      } catch (err) {
        // Ignore if already settled
      }
    }

    devLogger.logInterceptWait(payload.id, payload.title);

    return new Promise<AiImageRequestPayload>((resolve, reject) => {
      let isSettled = false;

      const ticket: InterceptTicket = {
        id: payload.id,
        request: payload,
        resolve: (modifiedRequest) => {
          if (isSettled) return;
          isSettled = true;
          resolve(modifiedRequest);
        },
        reject: (error) => {
          if (isSettled) return;
          isSettled = true;
          this.activeTicket = null;
          this.activeGeneration = null;
          this.notifyActiveGeneration();
          this.notifyIntercept(null);
          reject(error);
        }
      };

      this.activeTicket = ticket;
      this.activeGeneration = {
        id: payload.id,
        title: payload.title || payload.prompt?.slice(0, 50) || 'Image Generation',
        model: payload.model,
        prompt: payload.prompt,
        resolution: payload.imageConfig?.imageSize,
        status: 'intercepting',
        request: payload,
        startTime: Date.now()
      };
      this.notifyActiveGeneration();
      this.notifyIntercept(ticket);
    });
  }

  public resolveActiveTicket(modifiedRequest: AiImageRequestPayload, autoApproveRemaining = false): void {
    if (!this.activeTicket) {
      devLogger.logGeneral('INTERCEPT-WARNING', 'Attempted to resolve ticket, but no active ticket is waiting.');
      return;
    }
    if (autoApproveRemaining) {
      this.setAutoApproveBatch(true);
    }
    
    const wasEdited = Boolean(
      modifiedRequest.prompt !== this.activeTicket.request.prompt ||
      modifiedRequest.model !== this.activeTicket.request.model ||
      modifiedRequest.imageConfig?.imageSize !== this.activeTicket.request.imageConfig?.imageSize
    );

    devLogger.logInterceptApproved(
      modifiedRequest.id, 
      modifiedRequest.model, 
      modifiedRequest.imageConfig?.imageSize || '2K',
      wasEdited
    );

    // Set to generating status so the UI can show live progress instead of closing
    this.activeGeneration = {
      id: modifiedRequest.id,
      title: modifiedRequest.title || modifiedRequest.prompt?.slice(0, 50) || 'Image Generation',
      model: modifiedRequest.model,
      prompt: modifiedRequest.prompt,
      resolution: modifiedRequest.imageConfig?.imageSize,
      status: 'generating',
      request: modifiedRequest,
      startTime: Date.now()
    };
    this.notifyActiveGeneration();

    const currentTicket = this.activeTicket;
    this.activeTicket = null;
    this.notifyIntercept(null);
    currentTicket.resolve(modifiedRequest);
  }

  public skipActiveTicket(): void {
    if (!this.activeTicket) return;
    const ticket = this.activeTicket;
    this.activeTicket = null;
    this.activeGeneration = null;
    this.notifyIntercept(null);
    this.notifyActiveGeneration();
    devLogger.logInterceptCancelled(ticket.id, 'Skipped by developer');
    ticket.reject(new DevModeSkipError());
  }

  public cancelActiveTicket(): void {
    if (!this.activeTicket) return;
    const ticket = this.activeTicket;
    this.activeTicket = null;
    this.activeGeneration = null;
    this.notifyIntercept(null);
    this.notifyActiveGeneration();
    devLogger.logInterceptCancelled(ticket.id, 'Cancelled by developer');
    ticket.reject(new DevModeCancelledError());
  }

  public dismissActiveGeneration(): void {
    if (this.activeTicket) {
      const ticket = this.activeTicket;
      this.activeTicket = null;
      this.notifyIntercept(null);
      devLogger.logInterceptCancelled(ticket.id, 'Inspector closed by user');
      try {
        ticket.reject(new DevModeCancelledError('Generation dismissed from inspector UI'));
      } catch (e) {
        // ignore if already settled
      }
    }
    this.activeGeneration = null;
    this.notifyActiveGeneration();
  }

  public getActiveGeneration(): ActiveGenerationStatus | null {
    return this.activeGeneration;
  }

  public subscribeActiveGeneration(fn: ActiveGenListener): () => void {
    this.activeGenListeners.add(fn);
    fn(this.activeGeneration);
    return () => this.activeGenListeners.delete(fn);
  }

  private notifyActiveGeneration(): void {
    this.activeGenListeners.forEach(listener => listener(this.activeGeneration));
  }

  private notifyIntercept(ticket: InterceptTicket | null): void {
    this.interceptListeners.forEach(listener => listener(ticket));
  }

  // --- History & Logging ---

  public logRequestStart(request: AiImageRequestPayload): string {
    const logId = request.id;
    const newLog: DevModeRequestLog = {
      id: logId,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      request,
      status: 'pending'
    };

    // If not already in generating status, update activeGeneration
    if (!this.activeGeneration || this.activeGeneration.id !== logId || this.activeGeneration.status !== 'generating') {
      this.activeGeneration = {
        id: logId,
        title: request.title || request.prompt?.slice(0, 50) || 'Image Generation',
        model: request.model,
        prompt: request.prompt,
        resolution: request.imageConfig?.imageSize,
        status: 'generating',
        request,
        startTime: Date.now()
      };
      this.notifyActiveGeneration();
    }

    this.history = [newLog, ...this.history.slice(0, MAX_HISTORY_ITEMS - 1)];
    this.saveHistory();
    return logId;
  }

  public logRequestSuccess(logId: string, resultImageUrl: string, durationMs: number): void {
    if (this.activeGeneration && this.activeGeneration.id === logId) {
      this.activeGeneration = {
        ...this.activeGeneration,
        status: 'success',
        resultImageUrl,
        durationMs
      };
      this.notifyActiveGeneration();
    }

    this.history = this.history.map(item => {
      if (item.id === logId) {
        return {
          ...item,
          status: 'success',
          resultImageUrl,
          durationMs
        };
      }
      return item;
    });
    this.saveHistory();
  }

  public logRequestError(logId: string, errorMessage: string, durationMs: number): void {
    if (this.activeGeneration && this.activeGeneration.id === logId) {
      this.activeGeneration = {
        ...this.activeGeneration,
        status: 'error',
        errorMessage,
        durationMs
      };
      this.notifyActiveGeneration();
    }

    this.history = this.history.map(item => {
      if (item.id === logId) {
        return {
          ...item,
          status: 'error',
          errorMessage,
          durationMs
        };
      }
      return item;
    });
    this.saveHistory();
  }

  public logRequestSkipped(logId: string): void {
    this.history = this.history.map(item => {
      if (item.id === logId) {
        return {
          ...item,
          status: 'skipped'
        };
      }
      return item;
    });
    this.saveHistory();
  }

  public logRequestCancelled(logId: string): void {
    this.history = this.history.map(item => {
      if (item.id === logId) {
        return {
          ...item,
          status: 'cancelled'
        };
      }
      return item;
    });
    this.saveHistory();
  }
}

export const devModeService = new DevModeService();

// Global browser console helper for debugging Developer Mode
if (typeof window !== 'undefined') {
  (window as any).__QUILTFLOW_DEBUG__ = {
    help: () => {
      console.log(
        '%c[QuiltFlow DevMode Console Helper]%c\n' +
        '1. __QUILTFLOW_DEBUG__.getStatus()       - Show current Dev Mode settings & generation status\n' +
        '2. __QUILTFLOW_DEBUG__.getHistory()      - Show full request history in console.table\n' +
        '3. __QUILTFLOW_DEBUG__.resolveTicket()   - Force-approve current pending ticket immediately\n' +
        '4. __QUILTFLOW_DEBUG__.skipTicket()      - Skip current ticket\n' +
        '5. __QUILTFLOW_DEBUG__.cancelTicket()    - Cleanly cancel current ticket\n' +
        '6. __QUILTFLOW_DEBUG__.toggleDevMode()   - Toggle Developer Mode on/off\n' +
        '7. __QUILTFLOW_DEBUG__.toggleIntercept() - Toggle Interception on/off\n' +
        '8. __QUILTFLOW_DEBUG__.passThrough()     - Turn off interception & resolve active ticket\n' +
        '9. __QUILTFLOW_DEBUG__.clearHistory()    - Clear all request logs\n',
        'background: #d97706; color: white; font-weight: bold; padding: 2px 6px; border-radius: 3px;',
        'color: #38bdf8; font-family: monospace; font-size: 11px;'
      );
      return 'All commands listed above.';
    },
    getStatus: () => ({
      settings: devModeService.getSettings(),
      activeGeneration: devModeService.getActiveGeneration(),
      activeTicket: devModeService.getActiveTicket(),
      historyCount: devModeService.getHistory().length
    }),
    getHistory: () => {
      const hist = devModeService.getHistory();
      console.table(hist.map(h => ({
        ID: h.id,
        Timestamp: h.timestamp,
        Status: h.status,
        Model: h.request?.model,
        Resolution: h.request?.imageConfig?.imageSize,
        DurationMs: h.durationMs,
        Error: h.errorMessage || '-'
      })));
      return hist;
    },
    toggleDevMode: () => {
      const next = devModeService.toggleDevMode();
      console.log(`%c[DevMode]%c Developer Mode is now ${next ? 'ENABLED' : 'DISABLED'}`, 'color: #f59e0b; font-weight: bold;', 'color: #e2e8f0;');
      return next;
    },
    toggleIntercept: () => {
      const s = devModeService.getSettings();
      devModeService.updateSettings({ interceptRequests: !s.interceptRequests });
      console.log(`%c[DevMode]%c Interceptor is now ${!s.interceptRequests ? 'ENABLED (Pauses for review)' : 'DISABLED (Passes through directly)'}`, 'color: #f59e0b; font-weight: bold;', 'color: #e2e8f0;');
      return devModeService.getSettings();
    },
    resolveTicket: (customPrompt?: string) => {
      const ticket = devModeService.getActiveTicket();
      if (!ticket) {
        console.warn('[DevMode] No active ticket is currently waiting for review.');
        return 'No active ticket waiting.';
      }
      const req = { ...ticket.request };
      if (customPrompt) req.prompt = customPrompt;
      devModeService.resolveActiveTicket(req);
      console.log(`%c[DevMode ✅]%c Ticket #${ticket.id} approved via console command!`, 'color: #10b981; font-weight: bold;', 'color: #e2e8f0;');
      return 'Ticket resolved successfully.';
    },
    skipTicket: () => {
      const ticket = devModeService.getActiveTicket();
      if (!ticket) return 'No active ticket waiting.';
      devModeService.skipActiveTicket();
      return 'Ticket skipped.';
    },
    cancelTicket: () => {
      const ticket = devModeService.getActiveTicket();
      if (!ticket) return 'No active ticket waiting.';
      devModeService.cancelActiveTicket();
      return 'Ticket cancelled cleanly.';
    },
    passThrough: () => {
      devModeService.updateSettings({ interceptRequests: false });
      const ticket = devModeService.getActiveTicket();
      if (ticket) {
        devModeService.resolveActiveTicket(ticket.request);
      }
      console.log('%c[DevMode]%c Interception disabled and active ticket resolved.', 'color: #10b981; font-weight: bold;', 'color: #e2e8f0;');
      return 'Interception disabled and pass-through activated.';
    },
    clearHistory: () => {
      devModeService.clearHistory();
      return 'History cleared.';
    }
  };
}
