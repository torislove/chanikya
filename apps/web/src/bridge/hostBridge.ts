import type { ShieldPreset } from "../types";

/**
 * BrowserHostBridge isolates native desktop/mobile shell capabilities
 * (multi-webview tabs, DNS sinkhole, active-tab domain listener) from the React UI.
 * Today it executes cleanly in Web/PWA mode; in Phase D Tauri v2 / Electron implements
 * the same interface with zero changes to `apps/web`.
 */
export interface BrowserHostBridge {
  readonly isNativeShell: boolean;
  readonly shellName: "web" | "tauri" | "electron";
  openExternal(url: string): void;
  setShieldPreset(preset: ShieldPreset): void;
  extractHost(input: string): string | null;
}

declare global {
  interface Window {
    __TAURI__?: unknown;
    __CHANIKYA_SHELL__?: "tauri" | "electron";
  }
}

export const hostBridge: BrowserHostBridge = {
  get isNativeShell() {
    return Boolean(window.__TAURI__ || window.__CHANIKYA_SHELL__);
  },
  get shellName() {
    if (window.__CHANIKYA_SHELL__) return window.__CHANIKYA_SHELL__;
    if (window.__TAURI__) return "tauri";
    return "web";
  },
  openExternal(url: string) {
    window.open(url, "_blank", "noopener,noreferrer");
  },
  setShieldPreset(preset: ShieldPreset) {
    try {
      localStorage.setItem("chanikya.shield.preset", preset);
    } catch {
      // ignore storage errors in private context
    }
  },
  extractHost(input: string): string | null {
    const trimmed = input.trim();
    if (!trimmed) return null;
    try {
      const parsed = new URL(trimmed.includes("://") ? trimmed : `https://${trimmed}`);
      if (!parsed.hostname.includes(".")) return null;
      return parsed.hostname.toLowerCase();
    } catch {
      return null;
    }
  },
};
