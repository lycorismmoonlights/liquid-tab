const STORAGE_KEYS = {
  browserMode: "liquid-tab-browser-mode",
  themeMode: "liquid-tab-theme-mode",
  style: "liquid-tab-style",
  engine: "liquid-tab-engine",
  reduceMotion: "liquid-tab-reduce-motion",
  showRecent: "liquid-tab-show-recent",
  showQuickLinks: "liquid-tab-show-quick-links",
  quickLinks: "liquid-tab-quick-links",
  wallpaper: "liquid-tab-wallpaper",
  recent: "liquid-tab-recent",
  history: "liquid-tab-history",
  suggestDebug: "liquid-tab-suggest-debug"
};

const SEARCH_ENGINES = {
  google: "https://www.google.com/search?q=",
  duck: "https://duckduckgo.com/?q=",
  bing: "https://www.bing.com/search?q="
};

const LIQUID_SNAPSHOT_TARGET = ".scene__capture";
const LIQUID_TARGET_SELECTOR = ".liquid-lens--search, .liquid-lens--dock";
const DESKTOP_SVG_GLASS_TARGET_SELECTOR = ".search-shell, .search-suggest-shell, .dock-shell, #recent-shell, .hero-tool";
const TRUE_GLASS_HOST_SELECTOR = ".search-shell, .search-suggest-shell, .quick-card, #recent-shell, .dock-shell, .hero-tool";
const CROP_PRESETS = {
  default: {
    width: 1179,
    height: 2556,
    viewportWidth: 393,
    viewportHeight: 852,
    renderScale: 1.1,
    maxShiftX: 14,
    maxShiftY: 12,
    copy: "只有上传图片时才会出现。外框是壁纸实际裁切范围，内框是景深偏转下始终安全的可视区域；尽量把主体放在内框里。"
  },
  chrome: {
    width: 1179,
    height: 1994,
    viewportWidth: 393,
    viewportHeight: 665,
    renderScale: 1.1,
    maxShiftX: 14,
    maxShiftY: 12,
    copy: "只有上传图片时才会出现。外框会保留景深偏转需要的额外出血，内框是当前 Chrome 模式下真正稳定可见的区域。"
  },
  desktop: {
    width: 1600,
    height: 1000,
    viewportWidth: 1600,
    viewportHeight: 1000,
    renderScale: 1.06,
    maxShiftX: 14,
    maxShiftY: 12,
    copy: "只有上传图片时才会出现。外框是桌面壁纸裁切范围，内框是鼠标景深偏转后仍然稳定可见的安全区域。"
  }
};
const MAX_WALLPAPER_LENGTH = 1800000;
const MAX_RECENT_ITEMS = 4;
const MAX_HISTORY_ITEMS = 48;
const MAX_QUICK_LINKS = 8;
const MAX_SEARCH_SUGGESTIONS = 10;
const MAX_LOCAL_SEARCH_SUGGESTIONS = 8;
const SEARCH_SUGGESTION_DEBOUNCE_MS = 140;
const SEARCH_SUGGEST_API_ENDPOINT = "/api/suggest";
const MOBILE_LIQUID_TARGET_SELECTOR = ".search-shell .liquid-lens, #recent-shell .liquid-lens, .dock-shell .liquid-lens, .quick-card .liquid-lens, .hero-tool .liquid-lens";
const DEFAULT_QUICK_LINKS = [
  { title: "Google", url: "https://www.google.com" },
  { title: "YouTube", url: "https://www.youtube.com" },
  { title: "GitHub", url: "https://www.github.com" },
  { title: "Pixiv", url: "https://www.pixiv.net" }
];
const ADAPTIVE_DAY_VARS = [
  "--adaptive-hero-text-primary",
  "--adaptive-hero-text-secondary",
  "--adaptive-hero-eyebrow-color",
  "--adaptive-control-text-primary",
  "--adaptive-control-text-secondary",
  "--adaptive-control-text-muted",
  "--adaptive-recent-eyebrow-color",
  "--adaptive-search-placeholder",
  "--adaptive-surface-border",
  "--adaptive-surface-shadow",
  "--adaptive-surface-bg",
  "--adaptive-surface-highlight",
  "--adaptive-surface-stroke",
  "--adaptive-dock-bg",
  "--adaptive-dock-shadow",
  "--adaptive-chip-active-bg",
  "--adaptive-chip-active-border",
  "--adaptive-backdrop-saturate",
  "--adaptive-glass-tint",
  "--adaptive-glass-overlay",
  "--adaptive-glass-overlay-border",
  "--adaptive-glass-edge-shine",
  "--adaptive-glass-shadow",
  "--adaptive-glass-button-fill",
  "--adaptive-glass-button-border",
  "--adaptive-wordmark-shadow",
  "--adaptive-subtitle-shadow"
];
const ADAPTIVE_DAY_SAMPLE_ZONES = {
  hero: { x: 0.18, y: 0.06, width: 0.64, height: 0.24 },
  panel: { x: 0.08, y: 0.28, width: 0.84, height: 0.46 },
  overall: { x: 0, y: 0, width: 1, height: 1 }
};

function detectBrowserMode() {
  const ua = navigator.userAgent || "";
  return /CriOS/i.test(ua) ? "chrome" : "default";
}

const systemThemeQuery = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
let hasWarnedAboutStorage = false;

function warnStorageAccess(operation, error) {
  if (hasWarnedAboutStorage) {
    return;
  }

  hasWarnedAboutStorage = true;
  console.warn(`Storage ${operation} failed. Falling back to in-memory state.`, error);
}

function readStorage(key) {
  try {
    return localStorage.getItem(key);
  } catch (error) {
    warnStorageAccess("read", error);
    return null;
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch (error) {
    warnStorageAccess("write", error);
    return false;
  }
}

function removeStorage(key) {
  try {
    localStorage.removeItem(key);
    return true;
  } catch (error) {
    warnStorageAccess("remove", error);
    return false;
  }
}

// Keep persisted state on a single schema so new settings use one read/write path.
const PERSISTED_STATE_FIELDS = {
  browserMode: {
    storageKey: STORAGE_KEYS.browserMode,
    defaultValue: () => detectBrowserMode()
  },
  themeMode: {
    storageKey: STORAGE_KEYS.themeMode,
    defaultValue: "system"
  },
  style: {
    storageKey: STORAGE_KEYS.style,
    defaultValue: "liquid"
  },
  engine: {
    storageKey: STORAGE_KEYS.engine,
    defaultValue: "google"
  },
  reduceMotion: {
    storageKey: STORAGE_KEYS.reduceMotion,
    defaultValue: false,
    read: (value) => value === "true",
    write: (value) => String(value)
  },
  showRecent: {
    storageKey: STORAGE_KEYS.showRecent,
    defaultValue: true,
    read: (value) => value !== "false",
    write: (value) => String(value)
  },
  showQuickLinks: {
    storageKey: STORAGE_KEYS.showQuickLinks,
    defaultValue: true,
    read: (value) => value !== "false",
    write: (value) => String(value)
  },
  quickLinks: {
    storageKey: STORAGE_KEYS.quickLinks,
    defaultValue: () => cloneQuickLinks(DEFAULT_QUICK_LINKS),
    read: (value) => parseQuickLinks(value),
    write: (value) => JSON.stringify(value)
  },
  wallpaper: {
    storageKey: STORAGE_KEYS.wallpaper,
    defaultValue: "",
    shouldClear: (value) => !value
  },
  recent: {
    storageKey: STORAGE_KEYS.recent,
    defaultValue: [],
    read: (value) => parseRecentEntries(value),
    write: (value) => JSON.stringify(value),
    shouldClear: (value) => !Array.isArray(value) || !value.length
  },
  history: {
    storageKey: STORAGE_KEYS.history,
    defaultValue: [],
    read: (value) => parseHistoryEntries(value),
    write: (value) => JSON.stringify(value),
    shouldClear: (value) => !Array.isArray(value) || !value.length
  },
  suggestDebug: {
    storageKey: STORAGE_KEYS.suggestDebug,
    defaultValue: false,
    read: (value) => value === "true",
    write: (value) => String(value)
  }
};

function getStateFieldConfig(fieldName) {
  return PERSISTED_STATE_FIELDS[fieldName] || null;
}

function resolveDefaultStateValue(config) {
  return typeof config.defaultValue === "function" ? config.defaultValue() : config.defaultValue;
}

function readStateField(fieldName) {
  const config = getStateFieldConfig(fieldName);
  if (!config) {
    return undefined;
  }

  const rawValue = readStorage(config.storageKey);
  if (rawValue === null) {
    return resolveDefaultStateValue(config);
  }

  return typeof config.read === "function" ? config.read(rawValue) : rawValue;
}

function writeStateField(fieldName, value) {
  const config = getStateFieldConfig(fieldName);
  if (!config) {
    return true;
  }

  if (typeof config.shouldClear === "function" && config.shouldClear(value)) {
    return removeStorage(config.storageKey);
  }

  const serializedValue = typeof config.write === "function" ? config.write(value) : value;
  return writeStorage(config.storageKey, serializedValue);
}

function createInitialState() {
  return {
    browserMode: readStateField("browserMode"),
    themeMode: readStateField("themeMode"),
    style: readStateField("style"),
    engine: readStateField("engine"),
    reduceMotion: readStateField("reduceMotion"),
    showRecent: readStateField("showRecent"),
    showQuickLinks: readStateField("showQuickLinks"),
    quickLinks: readStateField("quickLinks"),
    wallpaper: readStateField("wallpaper"),
    recent: readStateField("recent"),
    history: readStateField("history"),
    suggestDebug: readStateField("suggestDebug")
  };
}

let stateWriteDepth = 0;

function withStateWrite(fn) {
  stateWriteDepth += 1;

  try {
    return fn();
  } finally {
    stateWriteDepth = Math.max(0, stateWriteDepth - 1);
  }
}

function createGuardedState(initialState) {
  const warnedFields = new Set();

  return new Proxy(initialState, {
    set(target, property, value) {
      if (stateWriteDepth === 0 && typeof property === "string" && !warnedFields.has(property)) {
        warnedFields.add(property);
        console.warn(`Direct state write to "${property}" detected. Use stateStore.write/patch/toggle instead.`);
      }

      target[property] = value;
      return true;
    }
  });
}

const state = createGuardedState(createInitialState());

const stateStore = {
  read(fieldName) {
    return state[fieldName];
  },
  write(fieldName, value, options = {}) {
    withStateWrite(() => {
      state[fieldName] = value;
    });

    if (options.persist === false) {
      return true;
    }

    return writeStateField(fieldName, value);
  },
  patch(nextValues, options = {}) {
    return Object.entries(nextValues).every(([fieldName, value]) => this.write(fieldName, value, options));
  },
  toggle(fieldName, options = {}) {
    return this.write(fieldName, !this.read(fieldName), options);
  },
  persist(fieldName, value) {
    return writeStateField(fieldName, value);
  },
  replaceRecent(entries) {
    this.write("recent", entries.slice(0, MAX_RECENT_ITEMS));
    renderRecentEntries();
  },
  clearRecent() {
    this.write("history", []);
    this.replaceRecent([]);
  },
  replaceQuickLinks(entries) {
    this.write("quickLinks", entries.slice(0, MAX_QUICK_LINKS));
    renderQuickLinks();
  }
};

const body = document.body;
const searchStack = document.getElementById("search-stack");
const searchForm = document.getElementById("search-form");
const searchInput = document.getElementById("search-input");
const searchSuggestShell = document.getElementById("search-suggest-shell");
const searchSuggestList = document.getElementById("search-suggest-list");
const searchSuggestTitle = document.getElementById("search-suggest-title");
const searchSuggestMeta = document.getElementById("search-suggest-meta");
const pasteButton = document.getElementById("paste-button");
const widgetPicker = document.getElementById("widget-picker");
const quickGrid = document.getElementById("quick-grid");
const recentShell = document.getElementById("recent-shell");
const tabsSheet = document.getElementById("tabs-sheet");
const tabsGrid = document.getElementById("tabs-grid");
const settingsSheet = document.getElementById("settings-sheet");
const sheetBackdrop = document.getElementById("sheet-backdrop");
const motionToggle = document.getElementById("motion-toggle");
const tabBadge = document.getElementById("tab-badge");
const desktopTabs = document.getElementById("desktop-tabs");
const desktopSettings = document.getElementById("desktop-settings");
const desktopCustomize = document.getElementById("desktop-customize");
const parallaxEnable = document.getElementById("parallax-enable");
const parallaxStatus = document.getElementById("parallax-status");
const wallpaperLayer = document.getElementById("wallpaper-layer");
const wallpaperInput = document.getElementById("wallpaper-input");
const wallpaperUpload = document.getElementById("wallpaper-upload");
const wallpaperReset = document.getElementById("wallpaper-reset");
const wallpaperMeta = document.getElementById("wallpaper-meta");
const recentList = document.getElementById("recent-list");
const recentEmpty = document.getElementById("recent-empty");
const recentClear = document.getElementById("recent-clear");
const cropper = document.getElementById("cropper");
const cropperFrame = document.getElementById("cropper-frame");
const cropperSurface = document.getElementById("cropper-surface");
const cropperImage = document.getElementById("cropper-image");
const cropperZoom = document.getElementById("cropper-zoom");
const cropperCancel = document.getElementById("cropper-cancel");
const cropperApply = document.getElementById("cropper-apply");
const cropperCopy = cropper ? cropper.querySelector(".cropper__copy") : null;
const quickLinkAdd = document.getElementById("quick-link-add");
const quickLinkForm = document.getElementById("quick-link-form");
const quickLinkTitle = document.getElementById("quick-link-title");
const quickLinkUrl = document.getElementById("quick-link-url");
const quickLinkCancel = document.getElementById("quick-link-cancel");
const quickLinkSubmit = document.getElementById("quick-link-submit");
const quickLinkManager = document.getElementById("quick-link-manager");
const quickLinkMeta = document.getElementById("quick-link-meta");
const themeColorMeta = document.querySelector('meta[name="theme-color"]');
const overlayScrollbar = document.getElementById("overlay-scrollbar");
const overlayScrollbarThumb = document.getElementById("overlay-scrollbar-thumb");

let liquidLenses = [];
let liquidGlassReady = false;
let liquidSnapshotFrame = 0;
let desktopSvgGlassReady = false;
let desktopSvgGlassFrame = 0;
let desktopSvgGlassDefs = null;
let desktopSvgGlassResizeObserver = null;
const desktopSvgGlassFilters = new Map();
let trueGlassContainers = [];
let trueGlassReady = false;
let trueGlassSnapshotFrame = 0;
let trueGlassSnapshotPending = false;
let trueGlassRealtimeFrame = 0;
let wallpaperBusy = false;
let wallpaperMessage = "";
let cropState = null;
let adaptiveDayAppearanceKey = "";
let adaptiveDayAppearanceToken = 0;
let quickLinkEditingIndex = -1;
let searchSuggestionDebounce = 0;
let searchSuggestionRequestId = 0;
let searchSuggestionActiveIndex = -1;
let searchSuggestionItems = [];
let searchSuggestionRenderedQuery = "";
let searchSuggestionAbortController = null;
let overlayScrollbarFrame = 0;
let overlayScrollbarHideTimer = 0;
let overlayScrollbarResizeObserver = null;
let overlayScrollbarDrag = null;
const sheetScrollbarHideTimers = new WeakMap();
let mobileLiquidSnapshotUrl = "";
let mobileLiquidSnapshotWidth = 0;
let mobileLiquidSnapshotHeight = 0;
let mobileLiquidViewportWidth = 0;
let mobileLiquidViewportHeight = 0;
let mobileLiquidCaptureFrame = 0;
let mobileLiquidCaptureToken = 0;
let mobileLiquidCaptureSignature = "";
let mobileLiquidCaptureOffsetX = 0;
let mobileLiquidCaptureOffsetY = 0;
let mobileLiquidCaptureViewportOffsetLeft = 0;
let mobileLiquidCaptureViewportOffsetTop = 0;
let mobileLiquidPositionFrame = 0;
let mobileSafariGlassFrame = 0;
let parallaxFrame = 0;
const parallaxState = {
  targetX: 0,
  targetY: 0,
  currentX: 0,
  currentY: 0,
  baseBeta: null,
  baseGamma: null,
  baseMotionX: null,
  baseMotionY: null,
  deviceActive: false,
  sensorSource: "",
  status: "idle",
  orientationAttached: false,
  motionAttached: false,
  permissionRequested: false,
  primerAttached: false,
  primerCleanup: null,
  pointerAttached: false
};

function getCropPreset() {
  if (isDesktopLayout()) {
    return CROP_PRESETS.desktop;
  }

  return state.browserMode === "chrome" ? CROP_PRESETS.chrome : CROP_PRESETS.default;
}

function getCropSafeInsets(preset) {
  const renderScale = Math.max(1, Number(preset.renderScale) || 1);
  const viewportWidth = Math.max(1, Number(preset.viewportWidth) || preset.width || 1);
  const viewportHeight = Math.max(1, Number(preset.viewportHeight) || preset.height || 1);
  const maxShiftX = Math.max(0, Number(preset.maxShiftX) || 0);
  const maxShiftY = Math.max(0, Number(preset.maxShiftY) || 0);
  const baseInsetRatio = (1 - 1 / renderScale) * 0.5;
  const insetXRatio = clamp(baseInsetRatio + maxShiftX / viewportWidth, 0, 0.24);
  const insetYRatio = clamp(baseInsetRatio + maxShiftY / viewportHeight, 0, 0.24);

  return {
    insetXRatio,
    insetYRatio
  };
}

function getCurrentMobileLiquidOffsets() {
  const visualViewport = window.visualViewport;

  return {
    depthX: parseFloat(getComputedStyle(body).getPropertyValue("--depth-bg-x")) || 0,
    depthY: parseFloat(getComputedStyle(body).getPropertyValue("--depth-bg-y")) || 0,
    viewportLeft: visualViewport ? visualViewport.offsetLeft : 0,
    viewportTop: visualViewport ? visualViewport.offsetTop : 0
  };
}

function getTrueGlassSnapshotTarget() {
  return document.querySelector(LIQUID_SNAPSHOT_TARGET) || document.body;
}

function syncCropperPreset() {
  const preset = getCropPreset();
  const safeInsets = getCropSafeInsets(preset);
  cropperFrame.style.setProperty("--crop-frame-width", String(preset.width));
  cropperFrame.style.setProperty("--crop-frame-height", String(preset.height));
  cropperFrame.style.setProperty("--crop-safe-inset-x", `${(safeInsets.insetXRatio * 100).toFixed(2)}%`);
  cropperFrame.style.setProperty("--crop-safe-inset-y", `${(safeInsets.insetYRatio * 100).toFixed(2)}%`);
  body.style.setProperty("--wallpaper-render-scale", String(preset.renderScale || 1.08));

  if (cropperCopy) {
    cropperCopy.textContent = preset.copy;
  }
}

function parseRecentEntries(rawValue) {
  if (!rawValue) {
    return [];
  }

  try {
    const parsed = JSON.parse(rawValue);
    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed
      .filter((entry) => entry && typeof entry.url === "string" && typeof entry.title === "string")
      .map((entry) => normalizeStoredHistoryEntry(entry))
      .filter(Boolean)
      .slice(0, MAX_RECENT_ITEMS);
  } catch (error) {
    return [];
  }
}

function parseHistoryEntries(rawValue) {
  if (!rawValue) {
    return [];
  }

  try {
    const parsed = JSON.parse(rawValue);
    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed
      .map((entry) => normalizeStoredHistoryEntry(entry))
      .filter(Boolean)
      .sort((left, right) => (right.lastVisitedAt || 0) - (left.lastVisitedAt || 0))
      .slice(0, MAX_HISTORY_ITEMS);
  } catch (error) {
    return [];
  }
}

function normalizeStoredHistoryEntry(entry) {
  if (!entry || typeof entry.url !== "string" || typeof entry.title !== "string") {
    return null;
  }

  const title = entry.title.trim().slice(0, 96);
  const url = entry.url.trim();
  if (!title || !url || !looksLikeUrl(url)) {
    return null;
  }

  const lastVisitedAt = Number.isFinite(Number(entry.lastVisitedAt)) ? Number(entry.lastVisitedAt) : 0;
  const firstVisitedAt = Number.isFinite(Number(entry.firstVisitedAt)) ? Number(entry.firstVisitedAt) : lastVisitedAt;
  const visitCount = Math.max(1, Math.min(999, Math.floor(Number(entry.visitCount || entry.visits || 1))));

  return {
    title,
    url: normalizeUrl(url),
    meta: typeof entry.meta === "string" ? entry.meta.trim().slice(0, 96) : "",
    type: entry.type === "search" ? "search" : "link",
    engineLabel: typeof entry.engineLabel === "string" ? entry.engineLabel.trim().slice(0, 32) : "",
    visitCount,
    firstVisitedAt,
    lastVisitedAt,
    lastProviderType: typeof entry.lastProviderType === "string" ? entry.lastProviderType.trim().slice(0, 32) : "",
    lastBadge: typeof entry.lastBadge === "string" ? entry.lastBadge.trim().slice(0, 16) : "",
    lastQuery: typeof entry.lastQuery === "string" ? entry.lastQuery.trim().slice(0, 96) : ""
  };
}

function cloneQuickLinks(links) {
  return links.map((link) => ({
    title: String(link.title || "").trim(),
    url: String(link.url || "").trim()
  }));
}

function parseQuickLinks(rawValue) {
  if (!rawValue) {
    return cloneQuickLinks(DEFAULT_QUICK_LINKS);
  }

  try {
    const parsed = JSON.parse(rawValue);
    if (!Array.isArray(parsed)) {
      return cloneQuickLinks(DEFAULT_QUICK_LINKS);
    }

    const normalized = parsed
      .filter((entry) => entry && typeof entry.title === "string" && typeof entry.url === "string")
      .map((entry) => ({
        title: entry.title.trim().slice(0, 24),
        url: normalizeUrl(entry.url.trim())
      }))
      .filter((entry) => entry.title && looksLikeUrl(entry.url))
      .slice(0, MAX_QUICK_LINKS);

    return normalized;
  } catch (error) {
    return cloneQuickLinks(DEFAULT_QUICK_LINKS);
  }
}

function getHostLabel(url) {
  try {
    const parsedUrl = new URL(url);
    return parsedUrl.hostname.replace(/^www\./, "");
  } catch (error) {
    return url;
  }
}

function getInitials(title) {
  const cleaned = title.replace(/https?:\/\//gi, "").trim();
  if (!cleaned) {
    return "?";
  }

  const words = cleaned.split(/[\s./_-]+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.slice(0, 2).toUpperCase();
  }

  return cleaned.slice(0, 2).toUpperCase();
}

function formatRecentMeta(entry) {
  if (entry.type === "search") {
    const visitCopy = entry.visitCount > 1 ? ` · ${entry.visitCount} 次` : "";
    return `${entry.engineLabel || "搜索"} · ${entry.meta || "刚刚访问"}${visitCopy}`;
  }

  const visitCopy = entry.visitCount > 1 ? ` · ${entry.visitCount} 次` : "";
  return `${entry.meta || getHostLabel(entry.url)}${visitCopy}`;
}

function getHistoryEntriesForSuggestions() {
  const historyEntries = Array.isArray(state.history) ? state.history : [];
  if (historyEntries.length) {
    return historyEntries;
  }

  return Array.isArray(state.recent) ? state.recent : [];
}

function createHistoryEntryKey(entry) {
  if (!entry) {
    return "";
  }

  if (entry.type === "search") {
    return `search:${entry.engineLabel || ""}:${normalizeSearchSuggestionKeyText(entry.title || "")}`;
  }

  return entry.url ? `url:${normalizeSearchSuggestionUrlKey(entry.url)}` : "";
}

function getHistorySignalFeatures(entry, itemProviderType = "") {
  if (!entry || !Number.isFinite(Number(entry.visitCount)) || Number(entry.visitCount) <= 0) {
    return {
      frequencyScore: 0,
      recencyScore: 0,
      providerAffinityScore: 0
    };
  }

  const visitCount = Math.max(1, Number(entry.visitCount || 1));
  const rawFrequencyScore = Math.min(72, Math.log2(visitCount + 1) * 24);
  const ageMs = Date.now() - Number(entry.lastVisitedAt || 0);
  let recencyScore = 0;

  if (Number.isFinite(ageMs) && ageMs >= 0) {
    const ageDays = ageMs / 86400000;
    if (ageDays < 0.02) {
      recencyScore = 56;
    } else if (ageDays < 1) {
      recencyScore = 42;
    } else if (ageDays < 7) {
      recencyScore = 28;
    } else if (ageDays < 30) {
      recencyScore = 14;
    } else {
      recencyScore = 4;
    }
  }

  const providerAffinityScore = entry.lastProviderType && entry.lastProviderType === itemProviderType ? 10 : 0;

  return {
    frequencyScore: Math.round(rawFrequencyScore * (Number.isFinite(ageMs) && ageMs >= 0
      ? Math.pow(0.5, ageMs / (14 * 86400000)) : 0)),
    recencyScore,
    providerAffinityScore
  };
}

function createBehaviorLabel(entry) {
  if (!entry?.lastVisitedAt) {
    return "";
  }

  const ageMinutes = Math.floor((Date.now() - entry.lastVisitedAt) / 60000);
  if (ageMinutes < 1) {
    return "刚刚访问";
  }

  if (ageMinutes < 60) {
    return `${ageMinutes} 分钟前`;
  }

  const ageHours = Math.floor(ageMinutes / 60);
  if (ageHours < 24) {
    return `${ageHours} 小时前`;
  }

  const ageDays = Math.floor(ageHours / 24);
  return `${ageDays} 天前`;
}

function getSearchEngineLabel(engine = state.engine) {
  if (engine === "duck") {
    return "DuckDuckGo";
  }

  if (engine === "bing") {
    return "Bing";
  }

  return "Google";
}

function getSearchSuggestionLocale() {
  const browserLocale = typeof navigator?.language === "string"
    ? navigator.language.trim()
    : "";
  if (browserLocale) {
    return browserLocale;
  }

  const documentLocale = typeof document?.documentElement?.lang === "string"
    ? document.documentElement.lang.trim()
    : "";
  return documentLocale || "zh-CN";
}

function normalizeSearchSuggestionText(value) {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
}

function matchesSearchSuggestionText(value, query) {
  if (!query) {
    return true;
  }

  return normalizeSearchSuggestionText(value).toLocaleLowerCase().includes(query.toLocaleLowerCase());
}

function normalizeSearchSuggestionKeyText(value) {
  return normalizeSearchSuggestionText(value)
    .toLocaleLowerCase()
    .replace(/[^\p{L}\p{N}\u3400-\u9fff]+/gu, " ")
    .trim();
}

function normalizeSearchSuggestionUrlKey(url) {
  if (!url) {
    return "";
  }

  try {
    const parsedUrl = new URL(url);
    parsedUrl.hash = "";
    parsedUrl.search = "";
    parsedUrl.hostname = parsedUrl.hostname.replace(/^www\./, "");
    return parsedUrl.toString().replace(/\/$/, "").toLocaleLowerCase();
  } catch (error) {
    return String(url).toLocaleLowerCase();
  }
}

function createSearchSuggestionKey(item) {
  if (item.entityId) {
    return `entity:${item.entityId}`;
  }

  if (item.url) {
    return `url:${normalizeSearchSuggestionUrlKey(item.url)}`;
  }

  const basis = item.url || item.value || item.label || "";
  return `${item.action}:${normalizeSearchSuggestionKeyText(basis)}`;
}

function pushSearchSuggestion(items, item) {
  if (!item || !item.label) {
    return;
  }

  const label = normalizeSearchSuggestionText(item.label);
  if (!label) {
    return;
  }

  const value = normalizeSearchSuggestionText(item.value || label);
  const url = typeof item.url === "string" ? item.url : "";
  const priority = Number(item.relevance || item.priority) || 0;
  items.push({
    ...item,
    label,
    value,
    url,
    priority,
    key: createSearchSuggestionKey({ ...item, label, value, url })
  });
}

function getSearchSuggestionProviderType(item) {
  if (item.providerType) {
    return item.providerType;
  }

  if (item.badge === "最近" && item.action === "search") {
    return "recent_search";
  }

  if (item.badge === "最近") {
    return "recent_link";
  }

  if (item.badge === "快捷") {
    return "quick_link";
  }

  if (item.badge === "直达") {
    return "direct";
  }

  if (item.badge === "搜索") {
    return "typed_search";
  }

  if (item.badge === "常用") {
    return "zero";
  }

  return item.action === "navigate" ? "site" : "primary_engine";
}

const LOCAL_QUERY_INTENT_SETS = [
  {
    pattern: /黑寡妇|black\s*widow/i,
    meta: "本地实体联想",
    values: [
      "黑寡妇 蜘蛛",
      "黑寡妇演员",
      "黑寡妇键盘",
      "黑寡妇v4",
      "黑寡妇蜘蛛v3",
      "黑寡妇蜘蛛v4",
      "黑寡妇英文",
      "黑寡妇 丝之歌"
    ]
  },
  {
    pattern: /chrome|omnibox|浏览器|地址栏/i,
    meta: "浏览器相关联想",
    values: [
      "{q} 设置",
      "{q} 插件",
      "{q} 下载",
      "{q} 快捷键",
      "{q} 地址栏",
      "{q} 搜索建议",
      "{q} 历史记录",
      "{q} 实验功能"
    ]
  },
  {
    pattern: /github|git|代码|仓库|repo/i,
    meta: "开发相关联想",
    values: [
      "{q} actions",
      "{q} pages",
      "{q} ssh",
      "{q} token",
      "{q} copilot",
      "{q} release",
      "{q} webhook",
      "{q} api"
    ]
  },
  {
    pattern: /openai|chatgpt|gpt|ai|大模型|人工智能/i,
    meta: "AI 相关联想",
    values: [
      "{q} api",
      "{q} 登录",
      "{q} 模型",
      "{q} 价格",
      "{q} 文档",
      "{q} 图片生成",
      "{q} 视频",
      "{q} 提示词"
    ]
  },
  {
    pattern: /iphone|ios|苹果手机|苹果/i,
    meta: "设备相关联想",
    values: [
      "{q} 价格",
      "{q} 参数",
      "{q} 对比",
      "{q} 壁纸",
      "{q} 维修",
      "{q} 快捷指令",
      "{q} 发布会",
      "{q} 官网"
    ]
  },
  {
    pattern: /键盘|鼠标|耳机|显示器|显卡|机械|电脑|硬盘/i,
    meta: "硬件相关联想",
    values: [
      "{q} 驱动",
      "{q} 价格",
      "{q} 评测",
      "{q} 参数",
      "{q} 固件",
      "{q} 说明书",
      "{q} 对比",
      "{q} 维修"
    ]
  },
  {
    pattern: /电影|演员|导演|漫威|剧集|动漫|动画|游戏|steam/i,
    meta: "娱乐内容联想",
    values: [
      "{q}演员",
      "{q}剧情",
      "{q}结局",
      "{q}彩蛋",
      "{q}预告",
      "{q}影评",
      "{q}在线观看",
      "{q}原著"
    ]
  }
];

function getFallbackQueryExpansionValues(query) {
  const containsCjkQuery = /[\u3400-\u9fff]/.test(query);

  if (containsCjkQuery) {
    return [
      "{q}是什么",
      "{q}怎么读",
      "{q}百科",
      "{q}官网",
      "{q}图片",
      "{q}最新消息"
    ];
  }

  return [
    "{q} official",
    "{q} docs",
    "{q} github",
    "{q} reddit",
    "{q} review",
    "{q} download"
  ];
}

function fillQueryExpansionValue(template, query) {
  return template.includes("{q}") ? template.replaceAll("{q}", query) : template;
}

function createLocalQueryExpansionItems(query, engineLabel, limit = 8) {
  const normalizedQuery = normalizeSearchSuggestionText(query);
  if (!normalizedQuery || looksLikeUrl(normalizedQuery)) {
    return [];
  }

  const matchedSet = LOCAL_QUERY_INTENT_SETS.find((set) => set.pattern.test(normalizedQuery));
  const templates = matchedSet ? matchedSet.values : getFallbackQueryExpansionValues(normalizedQuery);
  const meta = matchedSet ? matchedSet.meta : `${engineLabel} 搜索兜底`;
  const templateLimit = matchedSet ? limit : Math.min(limit, 3);

  return templates
    .map((template) => fillQueryExpansionValue(template, normalizedQuery))
    .filter((value) => value && value !== normalizedQuery)
    .slice(0, templateLimit)
    .map((value, index) => ({
      label: value,
      value,
      action: "search",
      badge: "建议",
      icon: "S",
      meta,
      providerType: "query_template",
      priority: 520 - index * 10
    }));
}

function getLocalQueryExpansionLimit(remoteSuggestions) {
  const remoteCount = Array.isArray(remoteSuggestions)
    ? remoteSuggestions.filter((item) => item && item.providerType !== "query_template" && item.providerType !== "root").length
    : 0;

  if (remoteCount >= 4) {
    return 0;
  }

  return remoteCount ? 2 : 3;
}

function getSearchSuggestionMatchScore(item, query) {
  const normalizedQuery = normalizeSearchSuggestionText(query).toLocaleLowerCase();
  if (!normalizedQuery) {
    return 0;
  }

  const normalizedLabel = normalizeSearchSuggestionText(item.label).toLocaleLowerCase();
  const normalizedValue = normalizeSearchSuggestionText(item.value || item.label).toLocaleLowerCase();
  const normalizedUrl = normalizeSearchSuggestionText(item.url || "").toLocaleLowerCase();
  const queryUrl = looksLikeUrl(normalizedQuery) ? normalizeUrl(normalizedQuery).toLocaleLowerCase() : normalizedQuery;

  if (
    normalizedLabel === normalizedQuery ||
    normalizedValue === normalizedQuery ||
    normalizedUrl === queryUrl
  ) {
    return 220;
  }

  if (
    normalizedLabel.startsWith(normalizedQuery) ||
    normalizedValue.startsWith(normalizedQuery) ||
    normalizedUrl.startsWith(queryUrl)
  ) {
    return 140;
  }

  if (
    normalizedLabel.includes(normalizedQuery) ||
    normalizedValue.includes(normalizedQuery) ||
    normalizedUrl.includes(normalizedQuery)
  ) {
    return 72;
  }

  return 0;
}

const SEARCH_SUGGESTION_PROVIDER_DEMOTIONS = {
  typed_search: 0,
  direct: 0,
  recent_link: 0,
  recent_search: 12,
  quick_link: 16,
  zero: 36,
  query_template: 20,
  primary_engine: 0,
  secondary_engine: 30,
  entity: 8,
  site: 12,
  content: 36,
  root: 58,
  spell: 18
};

const SEARCH_SUGGESTION_PROVIDER_QUOTAS = {
  typed_search: 1,
  direct: 1,
  recent_link: 3,
  recent_search: 3,
  quick_link: 3,
  zero: 4,
  query_template: 3,
  primary_engine: 8,
  secondary_engine: 4,
  fresh_content: 2,
  entity: 2,
  site: 2,
  content: 2,
  root: 1,
  spell: 1
};

const SEARCH_SUGGESTION_FEATURE_WEIGHTS = {
  basePriority: 1,
  remoteRankScore: 1,
  textMatchScore: 1,
  navigationScore: 1,
  zeroInputScore: 1,
  frequencyScore: 1,
  recencyScore: 1,
  providerAffinityScore: 1,
  providerDemotion: -1
};

function createSearchSuggestionFeatureVector(item, query, providerType) {
  const historyFeatures = getHistorySignalFeatures(item, providerType);

  // The API already scored relevance, source order and freshness. Apply it once.
  if (Number.isFinite(item.relevance)) {
    return { remoteRankScore: item.relevance, ...historyFeatures };
  }

  return {
    basePriority: item.priority,
    textMatchScore: getSearchSuggestionMatchScore(item, query),
    navigationScore: item.action === "navigate" ? 8 : 0,
    zeroInputScore: query ? 0 : providerType === "recent_link" || providerType === "quick_link" ? 72 : 0,
    frequencyScore: historyFeatures.frequencyScore,
    recencyScore: historyFeatures.recencyScore,
    providerAffinityScore: historyFeatures.providerAffinityScore,
    providerDemotion: SEARCH_SUGGESTION_PROVIDER_DEMOTIONS[providerType] || 0
  };
}

function scoreSearchSuggestionFeatures(features) {
  return Math.round(Object.entries(SEARCH_SUGGESTION_FEATURE_WEIGHTS).reduce((score, [featureName, weight]) => (
    score + (Number(features[featureName]) || 0) * weight
  ), 0));
}

function scoreSearchSuggestionItem(item, query, index) {
  const providerType = getSearchSuggestionProviderType(item);
  const features = createSearchSuggestionFeatureVector(item, query, providerType);

  return {
    ...item,
    providerType,
    _index: index,
    _features: features,
    _score: scoreSearchSuggestionFeatures(features)
  };
}

function sortSearchSuggestionItems(items, query) {
  const bestByKey = new Map();
  const actionOrder = (item) => item.providerType === "direct" ? 2 : item.providerType === "typed_search" ? 1 : 0;

  items.forEach((item, index) => {
    const scored = scoreSearchSuggestionItem(item, query, index);
    const previous = bestByKey.get(scored.key);

    if (!previous || actionOrder(scored) > actionOrder(previous) || (
      actionOrder(scored) === actionOrder(previous) && scored._score > previous._score
    )) {
      bestByKey.set(scored.key, scored);
    }
  });

  const providerCounts = {};
  const ranked = Array.from(bestByKey.values())
    .sort((left, right) => (
      actionOrder(right) - actionOrder(left) ||
      right._score - left._score ||
      left._index - right._index
    ));

  const culled = [];
  ranked.forEach((item) => {
    const providerType = item.providerType;
    const quota = SEARCH_SUGGESTION_PROVIDER_QUOTAS[providerType] || MAX_SEARCH_SUGGESTIONS;
    const count = providerCounts[providerType] || 0;

    if (count >= quota) {
      return;
    }

    providerCounts[providerType] = count + 1;
    culled.push(item);
  });

  return culled
    .slice(0, MAX_SEARCH_SUGGESTIONS)
    .map(({ _index, _score, _features, ...item }) => (
      state.suggestDebug
        ? { ...item, debugScore: _score, debugFeatures: _features }
        : item
    ));
}

function buildSearchSuggestionItems(query, remoteSuggestions = []) {
  const normalizedQuery = normalizeSearchSuggestionText(query);
  const engineLabel = getSearchEngineLabel();
  const items = [];
  const recentEntries = getHistoryEntriesForSuggestions();
  const matchingRecentSearches = recentEntries.filter((entry) => (
    entry.type === "search" &&
    matchesSearchSuggestionText(entry.title, normalizedQuery)
  ));
  const matchingRecentLinks = recentEntries.filter((entry) => (
    entry.type !== "search" &&
    (
      matchesSearchSuggestionText(entry.title, normalizedQuery) ||
      matchesSearchSuggestionText(getHostLabel(entry.url), normalizedQuery) ||
      matchesSearchSuggestionText(entry.url, normalizedQuery)
    )
  ));
  const matchingQuickLinks = state.quickLinks.filter((entry) => (
    matchesSearchSuggestionText(entry.title, normalizedQuery) ||
    matchesSearchSuggestionText(getHostLabel(entry.url), normalizedQuery) ||
    matchesSearchSuggestionText(entry.url, normalizedQuery)
  ));

  if (normalizedQuery) {
    pushSearchSuggestion(items, {
      label: `${normalizedQuery} - ${engineLabel} 搜索`,
      value: normalizedQuery,
      action: "search",
      badge: "搜索",
      icon: "S",
      meta: `在 ${engineLabel} 中搜索`,
      providerType: "typed_search",
      priority: 940
    });

    if (looksLikeUrl(normalizedQuery)) {
      const normalizedUrl = normalizeUrl(normalizedQuery);
      pushSearchSuggestion(items, {
        label: getHostLabel(normalizedUrl),
        value: normalizedQuery,
        url: normalizedUrl,
        action: "navigate",
        badge: "直达",
        icon: getInitials(getHostLabel(normalizedUrl)),
        meta: `直接打开 ${getHostLabel(normalizedUrl)}`,
        title: getHostLabel(normalizedUrl),
        recentMeta: "网址直达",
        recentType: "link",
        providerType: "direct",
        priority: 1020
      });
    }

    const localExpansionLimit = getLocalQueryExpansionLimit(remoteSuggestions);
    createLocalQueryExpansionItems(normalizedQuery, engineLabel, localExpansionLimit).forEach((item) => {
      pushSearchSuggestion(items, item);
    });
  }

  matchingRecentSearches.slice(0, MAX_LOCAL_SEARCH_SUGGESTIONS).forEach((entry) => {
    const behaviorLabel = createBehaviorLabel(entry);
    pushSearchSuggestion(items, {
      label: entry.title,
      value: entry.title,
      action: "search",
      badge: "最近",
      icon: "R",
      meta: behaviorLabel ? `${formatRecentMeta(entry)} · ${behaviorLabel}` : formatRecentMeta(entry),
      providerType: "recent_search",
      visitCount: entry.visitCount,
      lastVisitedAt: entry.lastVisitedAt,
      lastProviderType: entry.lastProviderType,
      priority: 760
    });
  });

  matchingRecentLinks.slice(0, MAX_LOCAL_SEARCH_SUGGESTIONS).forEach((entry) => {
    const behaviorLabel = createBehaviorLabel(entry);
    pushSearchSuggestion(items, {
      label: entry.title,
      value: entry.title,
      url: entry.url,
      action: "navigate",
      badge: "最近",
      icon: getInitials(entry.title),
      meta: behaviorLabel ? `${behaviorLabel} · ${getHostLabel(entry.url)}` : `最近访问 · ${getHostLabel(entry.url)}`,
      title: entry.title,
      recentMeta: entry.meta || getHostLabel(entry.url),
      recentType: entry.type || "link",
      providerType: "recent_link",
      visitCount: entry.visitCount,
      lastVisitedAt: entry.lastVisitedAt,
      lastProviderType: entry.lastProviderType,
      priority: 910
    });
  });

  matchingQuickLinks.slice(0, MAX_LOCAL_SEARCH_SUGGESTIONS).forEach((entry) => {
    pushSearchSuggestion(items, {
      label: entry.title,
      value: entry.title,
      url: entry.url,
      action: "navigate",
      badge: "快捷",
      icon: getInitials(entry.title),
      meta: `快捷方式 · ${getHostLabel(entry.url)}`,
      title: entry.title,
      recentMeta: getHostLabel(entry.url),
      recentType: "link",
      providerType: "quick_link",
      priority: 880
    });
  });

  if (!normalizedQuery) {
    DEFAULT_QUICK_LINKS.forEach((entry, index) => {
      pushSearchSuggestion(items, {
        label: entry.title,
        value: entry.title,
        url: entry.url,
        action: "navigate",
        badge: "常用",
        icon: getInitials(entry.title),
        meta: `常用入口 · ${getHostLabel(entry.url)}`,
        title: entry.title,
        recentMeta: getHostLabel(entry.url),
        recentType: "link",
        providerType: "zero",
        priority: 760 - index * 18
      });
    });
  }

  remoteSuggestions.forEach((item) => {
    pushSearchSuggestion(items, item);
  });

  return sortSearchSuggestionItems(items, normalizedQuery);
}

function setSearchInputExpanded(isExpanded) {
  if (!searchInput) {
    return;
  }

  searchInput.setAttribute("aria-expanded", String(isExpanded));
  if (!isExpanded) {
    searchInput.removeAttribute("aria-activedescendant");
  }
}

function syncSearchSuggestionFocusState() {
  body.classList.toggle(
    "search-suggest-focus-visible",
    Boolean(searchSuggestShell && !searchSuggestShell.hidden)
  );
}

function canShowSearchSuggestions() {
  return Boolean(
    searchStack &&
    searchInput &&
    searchSuggestShell &&
    searchSuggestList
  );
}

function clearSearchSuggestionDebounce() {
  if (!searchSuggestionDebounce) {
    return;
  }

  window.clearTimeout(searchSuggestionDebounce);
  searchSuggestionDebounce = 0;
}

function cancelSearchSuggestionRequest() {
  if (!searchSuggestionAbortController) {
    return;
  }

  searchSuggestionAbortController.abort();
  searchSuggestionAbortController = null;
}

function hideSearchSuggestions({ clearItems = true, abortFetch = false } = {}) {
  const wasOpen = Boolean(searchSuggestShell && !searchSuggestShell.hidden);

  if (abortFetch) {
    cancelSearchSuggestionRequest();
  }

  searchSuggestionActiveIndex = -1;
  if (clearItems) {
    searchSuggestionItems = [];
    searchSuggestionRenderedQuery = "";
  }

  if (searchSuggestShell) {
    searchSuggestShell.hidden = true;
  }

  if (searchSuggestList && clearItems) {
    searchSuggestList.textContent = "";
  }

  setSearchInputExpanded(false);
  syncSearchSuggestionFocusState();

  if (wasOpen) {
    requestAnimationFrame(refreshLiquidGlassSnapshot);
  }
}

function closeSearchSuggestions() {
  clearSearchSuggestionDebounce();
  cancelSearchSuggestionRequest();
  searchSuggestionRequestId += 1;
  hideSearchSuggestions({ clearItems: true, abortFetch: false });
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildHighlightedSuggestionLabel(text, query) {
  const fragment = document.createDocumentFragment();
  if (!query) {
    fragment.append(text);
    return fragment;
  }

  const pattern = new RegExp(`(${escapeRegExp(query)})`, "ig");
  const parts = text.split(pattern).filter(Boolean);
  if (!parts.length) {
    fragment.append(text);
    return fragment;
  }

  const normalizedQuery = query.toLocaleLowerCase();
  parts.forEach((part) => {
    if (part.toLocaleLowerCase() === normalizedQuery) {
      const mark = document.createElement("mark");
      mark.textContent = part;
      fragment.appendChild(mark);
      return;
    }

    fragment.append(part);
  });

  return fragment;
}

function updateSearchSuggestionHeader(query, remoteStats = {}) {
  if (!searchSuggestTitle || !searchSuggestMeta) {
    return;
  }

  if (!query) {
    searchSuggestTitle.textContent = "零输入推荐";
    searchSuggestMeta.textContent = "最近记录 + 快捷入口 + 常用站点";
    return;
  }

  if (looksLikeUrl(query)) {
    searchSuggestTitle.textContent = "快速访问";
    searchSuggestMeta.textContent = "网址直达 + 本地记录";
    return;
  }

  const searchCount = Number(remoteStats.searchCount) || 0;
  const contentCount = Number(remoteStats.contentCount) || 0;
  const rootCount = Number(remoteStats.rootCount) || 0;
  const entityCount = Number(remoteStats.entityCount) || 0;
  const siteCount = Number(remoteStats.siteCount) || 0;
  const spellCount = Number(remoteStats.spellCount) || 0;

  if (spellCount > 0) {
    searchSuggestTitle.textContent = "拼写容错联想";
    searchSuggestMeta.textContent = "站点索引 + 实体索引 + 搜索建议";
    return;
  }

  if (entityCount > 0 || siteCount > 0) {
    searchSuggestTitle.textContent = "站点与实体联想";
    searchSuggestMeta.textContent = `${getSearchEngineLabel()} + 本地记录 + 实体索引`;
    return;
  }

  if (contentCount > 0 && rootCount > 1) {
    searchSuggestTitle.textContent = "词根 + 联网内容联想";
    searchSuggestMeta.textContent = `${getSearchEngineLabel()} 联想 + 互联网内容`;
    return;
  }

  if (contentCount > 0) {
    searchSuggestTitle.textContent = "互联网内容联想";
    searchSuggestMeta.textContent = "搜索联想 + 内容结果";
    return;
  }

  if (searchCount > 0 && rootCount > 1) {
    searchSuggestTitle.textContent = "词根扩展联想";
    searchSuggestMeta.textContent = `${getSearchEngineLabel()} + 词根展开`;
    return;
  }

  searchSuggestTitle.textContent = searchCount > 0 ? "搜索联想" : "继续搜索";
  searchSuggestMeta.textContent = searchCount > 0
    ? `${getSearchEngineLabel()} + 本地记录`
    : `${getSearchEngineLabel()} · 本地记录`;
}

function syncSearchSuggestionActiveState() {
  if (!searchSuggestList) {
    return;
  }

  const activeItem = searchSuggestionItems[searchSuggestionActiveIndex] || null;
  searchSuggestList.querySelectorAll("[data-search-suggest-index]").forEach((element) => {
    const index = Number(element.getAttribute("data-search-suggest-index"));
    const isActive = index === searchSuggestionActiveIndex;
    element.classList.toggle("is-active", isActive);
    element.setAttribute("aria-selected", String(isActive));
  });

  if (activeItem) {
    searchInput.setAttribute("aria-activedescendant", activeItem.domId);
  } else {
    searchInput.removeAttribute("aria-activedescendant");
  }
}

function formatSearchSuggestionDebugInfo(item) {
  if (!state.suggestDebug) {
    return "";
  }

  const features = item.debugFeatures || {};
  const parts = [
    `score ${Math.round(Number(item.debugScore || item.relevance || item.priority || 0))}`,
    item.providerType || "provider"
  ];
  const featureLabels = {
    basePriority: "base",
    remoteRankScore: "remote",
    textMatchScore: "text",
    navigationScore: "nav",
    zeroInputScore: "zero",
    frequencyScore: "freq",
    recencyScore: "rec",
    providerAffinityScore: "aff",
    providerDemotion: "demote",
    typoPenalty: "typo"
  };

  Object.entries(featureLabels).forEach(([key, label]) => {
    const value = Number(features[key]);
    if (!Number.isFinite(value) || value === 0) {
      return;
    }

    parts.push(`${label} ${Math.round(value)}`);
  });

  if (item.sourceRank) {
    parts.push(`source rank ${item.sourceRank}`);
  }
  if (item.engineSources?.length > 1) {
    parts.push(`engines ${item.engineSources.length}`);
  }
  if (item.publishedAt) {
    parts.push(`published ${item.publishedAt.slice(0, 10)}`);
  }

  return parts.join(" · ");
}

function renderSearchSuggestions(items, { query = "", remoteStats = {} } = {}) {
  if (!canShowSearchSuggestions() || !searchSuggestShell || !searchSuggestList) {
    return;
  }

  const previousActiveKey = searchSuggestionRenderedQuery === query
    ? searchSuggestionItems[searchSuggestionActiveIndex]?.key || ""
    : "";
  searchSuggestionItems = items.slice(0, MAX_SEARCH_SUGGESTIONS).map((item, index) => ({
    ...item,
    domId: `search-suggest-option-${index}`
  }));
  searchSuggestionRenderedQuery = query;
  searchSuggestionActiveIndex = previousActiveKey
    ? searchSuggestionItems.findIndex((item) => item.key === previousActiveKey)
    : -1;

  searchSuggestList.textContent = "";

  if (!searchSuggestionItems.length) {
    hideSearchSuggestions({ clearItems: true, abortFetch: false });
    return;
  }

  updateSearchSuggestionHeader(query, remoteStats);

  searchSuggestionItems.forEach((item, index) => {
    const button = document.createElement("button");
    button.className = "search-suggest-item";
    button.type = "button";
    button.id = item.domId;
    button.dataset.searchSuggestIndex = String(index);
    button.dataset.searchSuggestKind = item.action;
    button.dataset.searchSuggestProvider = item.providerType || getSearchSuggestionProviderType(item);
    button.setAttribute("role", "option");
    button.setAttribute("aria-selected", "false");

    const icon = document.createElement("span");
    icon.className = "search-suggest-item__icon";
    if (item.action === "search") {
      const iconSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      iconSvg.setAttribute("viewBox", "0 0 24 24");
      iconSvg.setAttribute("aria-hidden", "true");
      const iconPath = document.createElementNS("http://www.w3.org/2000/svg", "path");
      iconPath.setAttribute("d", "M10.5 5a5.5 5.5 0 1 0 0 11a5.5 5.5 0 0 0 0-11Zm7.5 13l-3.1-3.1");
      iconSvg.appendChild(iconPath);
      icon.appendChild(iconSvg);
    } else {
      icon.textContent = item.icon || "S";
    }

    const copy = document.createElement("span");
    copy.className = "search-suggest-item__copy";

    const label = document.createElement("span");
    label.className = "search-suggest-item__label";
    label.appendChild(buildHighlightedSuggestionLabel(item.label, query));

    const meta = document.createElement("span");
    meta.className = "search-suggest-item__meta";
    meta.textContent = item.meta || "";

    const debugInfo = formatSearchSuggestionDebugInfo(item);
    if (debugInfo) {
      const debug = document.createElement("span");
      debug.className = "search-suggest-item__debug";
      debug.textContent = debugInfo;
      debug.title = debugInfo;
      copy.append(label, meta, debug);
    } else {
      copy.append(label, meta);
    }

    const badge = document.createElement("span");
    badge.className = "search-suggest-item__badge";
    badge.textContent = item.badge || "";

    button.append(icon, copy, badge);
    searchSuggestList.appendChild(button);
  });

  searchSuggestShell.hidden = false;
  setSearchInputExpanded(true);
  syncSearchSuggestionFocusState();
  syncSearchSuggestionActiveState();
  requestAnimationFrame(refreshLiquidGlassSnapshot);
}

function activateSearchSuggestion(index) {
  if (!searchSuggestionItems.length) {
    searchSuggestionActiveIndex = -1;
    syncSearchSuggestionActiveState();
    return;
  }

  const boundedIndex = clamp(index, 0, searchSuggestionItems.length - 1);
  searchSuggestionActiveIndex = boundedIndex;
  syncSearchSuggestionActiveState();

  const activeElement = searchSuggestList?.querySelector(`[data-search-suggest-index="${boundedIndex}"]`);
  if (activeElement instanceof HTMLElement) {
    activeElement.scrollIntoView({ block: "nearest" });
  }
}

function moveSearchSuggestion(delta) {
  if (!searchSuggestionItems.length) {
    return;
  }

  if (searchSuggestionActiveIndex < 0) {
    activateSearchSuggestion(delta > 0 ? 0 : searchSuggestionItems.length - 1);
    return;
  }

  const nextIndex = (searchSuggestionActiveIndex + delta + searchSuggestionItems.length) % searchSuggestionItems.length;
  activateSearchSuggestion(nextIndex);
}

function executeSearchSuggestion(index = searchSuggestionActiveIndex) {
  const item = searchSuggestionItems[index];
  if (!item) {
    return;
  }

  if (item.action === "navigate" && item.url) {
    closeSearchSuggestions();
    addRecentEntry({
      title: item.title || item.label,
      url: item.url,
      meta: item.recentMeta || getHostLabel(item.url),
      type: item.recentType || "link",
      providerType: item.providerType || getSearchSuggestionProviderType(item),
      badge: item.badge || "",
      query: searchSuggestionRenderedQuery
    });
    window.location.href = item.url;
    return;
  }

  searchInput.value = item.value;
  closeSearchSuggestions();
  submitSearch(item.value, {
    providerType: item.providerType || getSearchSuggestionProviderType(item),
    badge: item.badge || "",
    query: searchSuggestionRenderedQuery
  });
}

async function fetchRemoteSearchSuggestions(query, requestId) {
  const controller = new AbortController();
  searchSuggestionAbortController = controller;

  try {
    const debugParam = state.suggestDebug ? "&debug=1" : "";
    const response = await fetch(
      `${SEARCH_SUGGEST_API_ENDPOINT}?q=${encodeURIComponent(query)}&engine=${encodeURIComponent(state.engine)}&locale=${encodeURIComponent(getSearchSuggestionLocale())}${debugParam}`,
      {
        signal: controller.signal,
        mode: "cors",
        cache: "no-store",
        headers: {
          accept: "application/json"
        }
      }
    );

    if (!response.ok) {
      throw new Error(`Search suggest request failed: ${response.status}`);
    }

    const payload = await response.json();
    if (requestId !== searchSuggestionRequestId) {
      return null;
    }

    if (!payload || payload.ok === false) {
      return {
        suggestions: [],
        stats: {
          searchCount: 0,
          contentCount: 0,
          rootCount: 0,
          entityCount: 0,
          siteCount: 0,
          spellCount: 0,
          zeroCount: 0,
          providerCounts: {},
          model: ""
        }
      };
    }

    return {
      suggestions: Array.isArray(payload.suggestions) ? payload.suggestions : [],
      stats: {
        searchCount: Number(payload.stats?.searchCount) || 0,
        contentCount: Number(payload.stats?.contentCount) || 0,
        rootCount: Number(payload.stats?.rootCount) || 0,
        entityCount: Number(payload.stats?.entityCount) || 0,
        siteCount: Number(payload.stats?.siteCount) || 0,
        spellCount: Number(payload.stats?.spellCount) || 0,
        zeroCount: Number(payload.stats?.zeroCount) || 0,
        providerCounts: payload.stats?.providerCounts || {},
        model: payload.stats?.model || ""
      }
    };
  } catch (error) {
    if (error?.name === "AbortError") {
      return null;
    }

    console.warn("Search suggestion request failed.", error);
    return {
      suggestions: [],
      stats: {
        searchCount: 0,
        contentCount: 0,
        rootCount: 0,
        entityCount: 0,
        siteCount: 0,
        spellCount: 0,
        zeroCount: 0,
        providerCounts: {},
        model: ""
      }
    };
  } finally {
    if (searchSuggestionAbortController === controller) {
      searchSuggestionAbortController = null;
    }
  }
}

function refreshSearchSuggestions({ immediate = false } = {}) {
  if (!canShowSearchSuggestions()) {
    closeSearchSuggestions();
    return;
  }

  clearSearchSuggestionDebounce();
  cancelSearchSuggestionRequest();

  const query = normalizeSearchSuggestionText(searchInput.value);
  const requestId = ++searchSuggestionRequestId;

  const run = async () => {
    searchSuggestionDebounce = 0;
    const localItems = buildSearchSuggestionItems(query);
    renderSearchSuggestions(localItems, {
      query,
      remoteStats: {
        searchCount: 0,
        contentCount: 0,
        rootCount: 0,
        entityCount: 0,
        siteCount: 0,
        spellCount: 0,
        zeroCount: 0,
        providerCounts: {},
        model: ""
      }
    });

    if (!query || looksLikeUrl(query)) {
      return;
    }

    const remotePayload = await fetchRemoteSearchSuggestions(query, requestId);
    if (!remotePayload || requestId !== searchSuggestionRequestId) {
      return;
    }

    renderSearchSuggestions(buildSearchSuggestionItems(query, remotePayload.suggestions), {
      query,
      remoteStats: remotePayload.stats
    });
  };

  if (immediate) {
    run();
    return;
  }

  searchSuggestionDebounce = window.setTimeout(run, SEARCH_SUGGESTION_DEBOUNCE_MS);
}

function syncQuickLinkBadge() {
  if (!tabBadge) {
    return;
  }

  tabBadge.textContent = String(state.quickLinks.length).padStart(2, "0");
}

function createQuickLinkCard(link) {
  const anchor = document.createElement("a");
  anchor.className = "quick-card glass-shell";
  anchor.href = link.url;
  anchor.rel = "noreferrer";
  anchor.dataset.recentLink = "";
  anchor.dataset.recentTitle = link.title;
  anchor.dataset.recentProviderType = "quick_link";

  const lens = document.createElement("div");
  lens.className = "liquid-lens liquid-lens--card";
  lens.setAttribute("aria-hidden", "true");

  const content = document.createElement("span");
  content.className = "quick-card__content glass-content";
  content.dataset.liquidIgnore = "";

  const icon = document.createElement("span");
  icon.className = "quick-card__icon";
  icon.textContent = getInitials(link.title);

  const label = document.createElement("span");
  label.className = "quick-card__label";
  label.textContent = link.title;

  content.append(icon, label);
  anchor.append(lens, content);
  return anchor;
}

function createQuickLinkAddCard() {
  const button = document.createElement("button");
  button.className = "quick-card quick-card--add glass-shell";
  button.type = "button";
  button.id = "quick-link-grid-add";
  button.setAttribute("aria-label", "新增快捷入口");

  const lens = document.createElement("div");
  lens.className = "liquid-lens liquid-lens--card";
  lens.setAttribute("aria-hidden", "true");

  const content = document.createElement("span");
  content.className = "quick-card__content glass-content";
  content.dataset.liquidIgnore = "";

  const icon = document.createElement("span");
  icon.className = "quick-card__icon";
  icon.textContent = "+";

  const label = document.createElement("span");
  label.className = "quick-card__label";
  label.textContent = "添加快捷方式";

  content.append(icon, label);
  button.append(lens, content);
  return button;
}

function createSheetLink(link) {
  const anchor = document.createElement("a");
  anchor.className = "sheet-link";
  anchor.href = link.url;
  anchor.rel = "noreferrer";
  anchor.dataset.recentLink = "";
  anchor.dataset.recentTitle = link.title;
  anchor.dataset.recentProviderType = "quick_link";
  anchor.textContent = link.title;
  return anchor;
}

function createSheetAddLink() {
  const button = document.createElement("button");
  button.className = "sheet-link sheet-link--button sheet-link--add";
  button.type = "button";
  button.id = "quick-link-sheet-add";
  button.textContent = "添加";
  return button;
}

function renderQuickLinkManager() {
  if (!quickLinkManager || !quickLinkMeta) {
    return;
  }

  if (quickLinkAdd) {
    quickLinkAdd.disabled = state.quickLinks.length >= MAX_QUICK_LINKS;
  }

  quickLinkManager.textContent = "";

  if (!state.quickLinks.length) {
    const empty = document.createElement("p");
    empty.className = "shortcut-empty";
    empty.textContent = "还没有快捷入口，点上面的按钮加一个。";
    quickLinkManager.appendChild(empty);
  } else {
    state.quickLinks.forEach((link, index) => {
      const row = document.createElement("div");
      row.className = "shortcut-row";

      const copy = document.createElement("div");
      copy.className = "shortcut-row__copy";

      const title = document.createElement("strong");
      title.textContent = link.title;

      const meta = document.createElement("small");
      meta.textContent = getHostLabel(link.url);

      copy.append(title, meta);

      const actions = document.createElement("div");
      actions.className = "shortcut-row__actions";

      const editButton = document.createElement("button");
      editButton.className = "segment";
      editButton.type = "button";
      editButton.dataset.shortcutAction = "edit";
      editButton.dataset.shortcutIndex = String(index);
      editButton.textContent = "编辑";

      const deleteButton = document.createElement("button");
      deleteButton.className = "segment";
      deleteButton.type = "button";
      deleteButton.dataset.shortcutAction = "delete";
      deleteButton.dataset.shortcutIndex = String(index);
      deleteButton.textContent = "删除";

      actions.append(editButton, deleteButton);
      row.append(copy, actions);
      quickLinkManager.appendChild(row);
    });
  }

  const remaining = Math.max(0, MAX_QUICK_LINKS - state.quickLinks.length);
  quickLinkMeta.textContent = remaining
    ? `像 Google 新标签页那样，首页和这里会同步显示你自定义的快捷入口。还可以再添加 ${remaining} 个。`
    : "快捷入口已经满了。要换新的，先删掉一个再加。";
}

function renderQuickLinks() {
  if (!quickGrid || !tabsGrid) {
    return;
  }

  quickGrid.textContent = "";
  tabsGrid.textContent = "";

  state.quickLinks.forEach((link) => {
    quickGrid.appendChild(createQuickLinkCard(link));
    tabsGrid.appendChild(createSheetLink(link));
  });

  if (state.quickLinks.length < MAX_QUICK_LINKS) {
    quickGrid.appendChild(createQuickLinkAddCard());
    tabsGrid.appendChild(createSheetAddLink());
  }

  syncQuickLinkBadge();
  renderQuickLinkManager();
  requestAnimationFrame(refreshLiquidGlassSnapshot);
  if (document.activeElement === searchInput) {
    refreshSearchSuggestions({ immediate: true });
  }
}

function closeQuickLinkForm() {
  quickLinkEditingIndex = -1;

  if (!quickLinkForm || !quickLinkTitle || !quickLinkUrl || !quickLinkAdd || !quickLinkSubmit) {
    return;
  }

  quickLinkForm.hidden = true;
  quickLinkAdd.hidden = false;
  quickLinkTitle.value = "";
  quickLinkUrl.value = "";
  quickLinkSubmit.textContent = "添加入口";
}

function openQuickLinkForm(index = -1) {
  if (!quickLinkForm || !quickLinkTitle || !quickLinkUrl || !quickLinkAdd || !quickLinkSubmit) {
    return;
  }

  const link = index >= 0 ? state.quickLinks[index] : null;
  quickLinkEditingIndex = index;
  quickLinkForm.hidden = false;
  quickLinkAdd.hidden = true;
  quickLinkTitle.value = link ? link.title : "";
  quickLinkUrl.value = link ? link.url.replace(/^https?:\/\//i, "") : "";
  quickLinkSubmit.textContent = link ? "保存修改" : "添加入口";
  requestAnimationFrame(() => quickLinkTitle.focus());
}

function normalizeQuickLinkInput() {
  const title = quickLinkTitle.value.trim().slice(0, 24);
  const rawUrl = quickLinkUrl.value.trim();

  if (!title) {
    throw new Error("给快捷入口起个名字吧。");
  }

  if (!rawUrl) {
    throw new Error("还差一个网址。");
  }

  if (!looksLikeUrl(rawUrl)) {
    throw new Error("这个网址看起来不太对，试试 `pixiv.net` 这种格式。");
  }

  return {
    title,
    url: normalizeUrl(rawUrl)
  };
}

function saveQuickLink(entry) {
  const nextLinks = state.quickLinks.slice();
  const duplicateIndex = nextLinks.findIndex((link, index) => index !== quickLinkEditingIndex && link.url === entry.url);

  if (duplicateIndex >= 0) {
    nextLinks.splice(duplicateIndex, 1);
    if (quickLinkEditingIndex > duplicateIndex) {
      quickLinkEditingIndex -= 1;
    }
  }

  if (quickLinkEditingIndex >= 0) {
    nextLinks[quickLinkEditingIndex] = entry;
  } else {
    if (nextLinks.length >= MAX_QUICK_LINKS) {
      throw new Error("快捷入口已经满了，先删掉一个再加吧。");
    }
    nextLinks.push(entry);
  }

  stateStore.replaceQuickLinks(nextLinks);
  closeQuickLinkForm();
}

function removeQuickLink(index) {
  if (index < 0 || index >= state.quickLinks.length) {
    return;
  }

  const nextLinks = state.quickLinks.slice();
  nextLinks.splice(index, 1);
  stateStore.replaceQuickLinks(nextLinks);

  if (quickLinkEditingIndex === index) {
    closeQuickLinkForm();
  }
}

function syncComponentPicker() {
  if (!widgetPicker) {
    return;
  }

  widgetPicker.querySelectorAll("[data-component-choice]").forEach((button) => {
    const choice = button.dataset.componentChoice;
    const isEnabled = choice === "quick_links" ? state.showQuickLinks : state.showRecent;
    button.classList.toggle("is-active", isEnabled);
    button.setAttribute("aria-pressed", String(isEnabled));
  });
}

function toggleComponentVisibility(componentId) {
  if (componentId === "quick_links") {
    stateStore.toggle("showQuickLinks");
  } else if (componentId === "recent_panel") {
    stateStore.toggle("showRecent");
  } else {
    return;
  }

  applyState();
}

function renderRecentEntries() {
  if (!recentList || !recentEmpty || !recentClear) {
    return;
  }

  recentList.textContent = "";

  if (!state.recent.length) {
    recentEmpty.hidden = false;
    recentClear.hidden = true;
    return;
  }

  recentEmpty.hidden = true;
  recentClear.hidden = false;

  state.recent.forEach((entry) => {
    const item = document.createElement("a");
    item.className = "recent-item";
    item.href = entry.url;
    item.rel = "noreferrer";
    item.dataset.recentLink = "";
    item.dataset.recentTitle = entry.title;
    item.dataset.recentMeta = entry.meta || "";
    item.dataset.recentType = entry.type || "link";
    item.dataset.recentProviderType = entry.type === "search" ? "recent_search" : "recent_link";

    const icon = document.createElement("span");
    icon.className = "recent-item__icon";
    icon.textContent = getInitials(entry.title);

    const copy = document.createElement("span");
    copy.className = "recent-item__copy";

    const title = document.createElement("span");
    title.className = "recent-item__title";
    title.textContent = entry.title;

    const meta = document.createElement("span");
    meta.className = "recent-item__meta";
    meta.textContent = formatRecentMeta(entry);

    const arrow = document.createElement("span");
    arrow.className = "recent-item__arrow";
    arrow.setAttribute("aria-hidden", "true");
    arrow.textContent = "›";

    copy.append(title, meta);
    item.append(icon, copy, arrow);

    recentList.appendChild(item);
  });

  requestAnimationFrame(refreshLiquidGlassSnapshot);
  if (document.activeElement === searchInput) {
    refreshSearchSuggestions({ immediate: true });
  }
}

function addRecentEntry(entry) {
  if (!entry || !entry.url || !entry.title) {
    return;
  }

  const now = Date.now();
  const normalizedEntry = {
    title: entry.title.trim(),
    url: entry.url,
    meta: entry.meta || getHostLabel(entry.url),
    type: entry.type || "link",
    engineLabel: entry.engineLabel || "",
    lastProviderType: entry.providerType || entry.lastProviderType || "",
    lastBadge: entry.badge || entry.lastBadge || "",
    lastQuery: entry.query || entry.lastQuery || ""
  };
  const incomingKey = createHistoryEntryKey(normalizedEntry);
  const currentHistory = getHistoryEntriesForSuggestions();
  const previousEntry = currentHistory.find((item) => createHistoryEntryKey(item) === incomingKey) || null;
  const enrichedEntry = {
    ...previousEntry,
    ...normalizedEntry,
    visitCount: (Number(previousEntry?.visitCount) || 0) + 1,
    firstVisitedAt: previousEntry?.firstVisitedAt || now,
    lastVisitedAt: now
  };
  const nextHistory = [
    enrichedEntry,
    ...currentHistory.filter((item) => createHistoryEntryKey(item) !== incomingKey)
  ].slice(0, MAX_HISTORY_ITEMS);

  stateStore.write("history", nextHistory);
  stateStore.replaceRecent(nextHistory.slice(0, MAX_RECENT_ITEMS));
}

function syncWallpaperControls() {
  wallpaperUpload.disabled = wallpaperBusy;
  wallpaperReset.disabled = wallpaperBusy || !state.wallpaper;

  if (wallpaperMessage) {
    wallpaperMeta.textContent = wallpaperMessage;
    return;
  }

  wallpaperMeta.textContent = state.wallpaper
    ? "已使用自定义壁纸，只保存在当前浏览器。"
    : "当前使用默认壁纸。上传的图片只保存在这台设备的浏览器里。";
}

function setWallpaperBusy(isBusy) {
  wallpaperBusy = isBusy;
  syncWallpaperControls();
}

function setWallpaperMessage(message = "") {
  wallpaperMessage = message;
  syncWallpaperControls();
}

function syncViewportHeight() {
  const viewportHeight = Math.round(window.innerHeight || document.documentElement.clientHeight || 0);
  if (viewportHeight > 0) {
    document.documentElement.style.setProperty("--viewport-height", `${viewportHeight}px`);
  }
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function mixRgb(colorA, colorB, amount) {
  return {
    r: Math.round(colorA.r + (colorB.r - colorA.r) * amount),
    g: Math.round(colorA.g + (colorB.g - colorA.g) * amount),
    b: Math.round(colorA.b + (colorB.b - colorA.b) * amount)
  };
}

function rgbToCss(color, alpha = 1) {
  return `rgba(${color.r}, ${color.g}, ${color.b}, ${alpha.toFixed(3)})`;
}

function getRelativeLuminance(color) {
  const linearize = (channel) => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };

  const red = linearize(color.r);
  const green = linearize(color.g);
  const blue = linearize(color.b);
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function getColorSaturation(color) {
  const red = color.r / 255;
  const green = color.g / 255;
  const blue = color.b / 255;
  const maxValue = Math.max(red, green, blue);
  const minValue = Math.min(red, green, blue);

  if (maxValue === 0) {
    return 0;
  }

  return (maxValue - minValue) / maxValue;
}

function sampleImageRegion(context, width, height, region) {
  const x = clamp(Math.floor(region.x * width), 0, width - 1);
  const y = clamp(Math.floor(region.y * height), 0, height - 1);
  const sampleWidth = clamp(Math.floor(region.width * width), 1, width - x);
  const sampleHeight = clamp(Math.floor(region.height * height), 1, height - y);
  const data = context.getImageData(x, y, sampleWidth, sampleHeight).data;

  let red = 0;
  let green = 0;
  let blue = 0;
  let luminance = 0;
  let saturation = 0;
  let count = 0;

  for (let index = 0; index < data.length; index += 4) {
    const alpha = data[index + 3];
    if (alpha < 16) {
      continue;
    }

    const color = {
      r: data[index],
      g: data[index + 1],
      b: data[index + 2]
    };

    red += color.r;
    green += color.g;
    blue += color.b;
    luminance += getRelativeLuminance(color);
    saturation += getColorSaturation(color);
    count += 1;
  }

  if (!count) {
    return {
      rgb: { r: 255, g: 255, b: 255 },
      luminance: 1,
      saturation: 0
    };
  }

  return {
    rgb: {
      r: Math.round(red / count),
      g: Math.round(green / count),
      b: Math.round(blue / count)
    },
    luminance: luminance / count,
    saturation: saturation / count
  };
}

function clearAdaptiveDayAppearance() {
  ADAPTIVE_DAY_VARS.forEach((variable) => {
    body.style.removeProperty(variable);
  });
  adaptiveDayAppearanceKey = "";
}

function applyAdaptiveDayAppearance(palette) {
  Object.entries(palette).forEach(([variable, value]) => {
    body.style.setProperty(variable, value);
  });
}

function buildAdaptiveDayPalette(image) {
  const sampleCanvas = document.createElement("canvas");
  const sampleSize = 96;
  sampleCanvas.width = sampleSize;
  sampleCanvas.height = sampleSize;

  const context = sampleCanvas.getContext("2d", { alpha: false, willReadFrequently: true });
  context.drawImage(image, 0, 0, sampleSize, sampleSize);

  const heroSample = sampleImageRegion(context, sampleSize, sampleSize, ADAPTIVE_DAY_SAMPLE_ZONES.hero);
  const panelSample = sampleImageRegion(context, sampleSize, sampleSize, ADAPTIVE_DAY_SAMPLE_ZONES.panel);
  const overallSample = sampleImageRegion(context, sampleSize, sampleSize, ADAPTIVE_DAY_SAMPLE_ZONES.overall);

  const isTransparentStyle = state.style === "transparent";
  const paperWhite = { r: 248, g: 250, b: 255 };
  const clearWhite = { r: 255, g: 255, b: 255 };
  const deepInk = { r: 35, g: 43, b: 57 };
  const mediumInk = { r: 82, g: 92, b: 110 };
  const softInk = { r: 114, g: 123, b: 140 };
  const placeholderInk = { r: 126, g: 136, b: 152 };

  const heroNeedsDarkText = heroSample.luminance > 0.46;
  const accentTint = mixRgb(overallSample.rgb, paperWhite, 0.86);
  const accentGlow = mixRgb(panelSample.rgb, clearWhite, 0.82);
  const liquidEdge = mixRgb(heroSample.rgb, clearWhite, 0.84);
  const frostedTop = mixRgb(panelSample.rgb, paperWhite, 0.94);
  const frostedBottom = mixRgb(panelSample.rgb, paperWhite, 0.88);

  const topAlphaBase = isTransparentStyle ? 0.26 : 0.4;
  const bottomAlphaBase = isTransparentStyle ? 0.12 : 0.18;
  const tintAlphaBase = isTransparentStyle ? 0.14 : 0.2;
  const brightnessBoost = overallSample.luminance > 0.68 ? 0.04 : overallSample.luminance < 0.28 ? -0.02 : 0;
  const saturationBoost = overallSample.saturation > 0.42 ? 0.02 : 0;

  const topAlpha = clamp(topAlphaBase + brightnessBoost, isTransparentStyle ? 0.2 : 0.32, isTransparentStyle ? 0.34 : 0.5);
  const bottomAlpha = clamp(bottomAlphaBase + brightnessBoost * 0.45, isTransparentStyle ? 0.08 : 0.12, isTransparentStyle ? 0.18 : 0.24);
  const tintAlpha = clamp(tintAlphaBase + brightnessBoost * 0.5 + saturationBoost, isTransparentStyle ? 0.1 : 0.14, isTransparentStyle ? 0.2 : 0.26);
  const borderAlpha = clamp(0.34 + brightnessBoost * 0.7 + saturationBoost * 0.4, 0.28, 0.54);
  const buttonFillAlpha = clamp((isTransparentStyle ? 0.14 : 0.18) + brightnessBoost * 0.35, 0.12, 0.24);

  return {
    "--adaptive-hero-text-primary": heroNeedsDarkText ? rgbToCss(mixRgb(heroSample.rgb, deepInk, 0.88), 0.96) : "rgba(255, 255, 255, 0.98)",
    "--adaptive-hero-text-secondary": heroNeedsDarkText ? rgbToCss(mixRgb(heroSample.rgb, mediumInk, 0.84), 0.88) : "rgba(246, 248, 252, 0.88)",
    "--adaptive-hero-eyebrow-color": heroNeedsDarkText ? rgbToCss(mixRgb(heroSample.rgb, softInk, 0.82), 0.78) : "rgba(255, 245, 232, 0.74)",
    "--adaptive-control-text-primary": rgbToCss(mixRgb(panelSample.rgb, deepInk, 0.94), 0.96),
    "--adaptive-control-text-secondary": rgbToCss(mixRgb(panelSample.rgb, mediumInk, 0.9), 0.88),
    "--adaptive-control-text-muted": rgbToCss(mixRgb(panelSample.rgb, softInk, 0.9), 0.76),
    "--adaptive-recent-eyebrow-color": rgbToCss(mixRgb(panelSample.rgb, mediumInk, 0.82), 0.66),
    "--adaptive-search-placeholder": rgbToCss(mixRgb(panelSample.rgb, placeholderInk, 0.88), 0.82),
    "--adaptive-surface-border": rgbToCss(clearWhite, borderAlpha),
    "--adaptive-surface-shadow": isTransparentStyle ? "0 16px 30px rgba(17, 22, 33, 0.06), 0 6px 14px rgba(17, 22, 33, 0.03), inset 0 1px 0 rgba(255, 255, 255, 0.74)" : "0 22px 44px rgba(17, 22, 33, 0.1), 0 8px 20px rgba(17, 22, 33, 0.05), inset 0 1px 0 rgba(255, 255, 255, 0.84), inset 0 -1px 0 rgba(160, 177, 205, 0.16)",
    "--adaptive-surface-bg": `linear-gradient(180deg, ${rgbToCss(frostedTop, topAlpha)}, ${rgbToCss(frostedBottom, bottomAlpha)})`,
    "--adaptive-surface-highlight": `radial-gradient(136% 88% at 14% 0%, ${rgbToCss(accentGlow, isTransparentStyle ? 0.48 : 0.72)}, transparent 44%), radial-gradient(108% 74% at 90% 100%, ${rgbToCss(accentTint, isTransparentStyle ? 0.06 : 0.12)}, transparent 44%), linear-gradient(180deg, rgba(255, 255, 255, ${isTransparentStyle ? "0.46" : "0.78"}), rgba(255, 255, 255, ${isTransparentStyle ? "0.12" : "0.2"}) 40%, rgba(255, 255, 255, 0.03) 74%, ${rgbToCss(accentTint, isTransparentStyle ? 0.06 : 0.12)} 100%)`,
    "--adaptive-surface-stroke": rgbToCss(clearWhite, clamp(borderAlpha - 0.04, 0.24, 0.48)),
    "--adaptive-dock-bg": `linear-gradient(180deg, ${rgbToCss(frostedTop, clamp(topAlpha - 0.03, 0.16, 0.42))}, ${rgbToCss(frostedBottom, clamp(bottomAlpha - 0.02, 0.08, 0.2))})`,
    "--adaptive-dock-shadow": isTransparentStyle ? "0 16px 30px rgba(17, 22, 33, 0.06), 0 6px 14px rgba(17, 22, 33, 0.03), inset 0 1px 0 rgba(255, 255, 255, 0.72)" : "0 20px 40px rgba(17, 22, 33, 0.09), 0 8px 20px rgba(17, 22, 33, 0.05), inset 0 1px 0 rgba(255, 255, 255, 0.84), inset 0 -1px 0 rgba(160, 177, 205, 0.16)",
    "--adaptive-chip-active-bg": rgbToCss(clearWhite, clamp(buttonFillAlpha + 0.08, 0.18, 0.34)),
    "--adaptive-chip-active-border": rgbToCss(clearWhite, clamp(borderAlpha + 0.02, 0.3, 0.52)),
    "--adaptive-backdrop-saturate": isTransparentStyle ? "1.14" : "1.24",
    "--adaptive-glass-tint": rgbToCss(frostedTop, tintAlpha),
    "--adaptive-glass-overlay": `radial-gradient(136% 88% at 14% 0%, ${rgbToCss(accentGlow, isTransparentStyle ? 0.54 : 0.78)}, transparent 44%), radial-gradient(108% 76% at 90% 100%, ${rgbToCss(accentTint, isTransparentStyle ? 0.08 : 0.14)}, transparent 44%), linear-gradient(180deg, rgba(255, 255, 255, ${isTransparentStyle ? "0.48" : "0.82"}), rgba(255, 255, 255, ${isTransparentStyle ? "0.12" : "0.22"}) 38%, rgba(255, 255, 255, 0.03) 72%, ${rgbToCss(accentTint, isTransparentStyle ? 0.06 : 0.12)} 100%)`,
    "--adaptive-glass-overlay-border": rgbToCss(clearWhite, borderAlpha),
    "--adaptive-glass-edge-shine": `radial-gradient(136% 74% at 50% -18%, ${rgbToCss(liquidEdge, isTransparentStyle ? 0.6 : 0.88)}, transparent 48%), linear-gradient(180deg, rgba(255, 255, 255, ${isTransparentStyle ? "0.22" : "0.4"}), rgba(255, 255, 255, 0.06) 30%, rgba(255, 255, 255, 0.02) 56%, ${rgbToCss(accentTint, isTransparentStyle ? 0.06 : 0.14)} 100%)`,
    "--adaptive-glass-shadow": isTransparentStyle ? "0 18px 34px rgba(17, 22, 33, 0.06), 0 6px 14px rgba(17, 22, 33, 0.03), inset 0 1px 0 rgba(255, 255, 255, 0.72)" : "0 26px 48px rgba(17, 22, 33, 0.1), 0 10px 22px rgba(17, 22, 33, 0.05), inset 0 1px 0 rgba(255, 255, 255, 0.88), inset 0 -1px 0 rgba(165, 182, 214, 0.18)",
    "--adaptive-glass-button-fill": rgbToCss(clearWhite, buttonFillAlpha),
    "--adaptive-glass-button-border": rgbToCss(clearWhite, clamp(borderAlpha - 0.1, 0.2, 0.38)),
    "--adaptive-wordmark-shadow": heroNeedsDarkText ? "0 6px 18px rgba(255, 255, 255, 0.38)" : "0 10px 28px rgba(0, 0, 0, 0.24)",
    "--adaptive-subtitle-shadow": heroNeedsDarkText ? "0 2px 10px rgba(255, 255, 255, 0.3)" : "0 4px 16px rgba(0, 0, 0, 0.2)"
  };
}

function syncAdaptiveDayAppearance() {
  if (!state.wallpaper) {
    adaptiveDayAppearanceToken += 1;
    clearAdaptiveDayAppearance();
    return;
  }

  const nextKey = `${state.style}:${state.wallpaper.length}:${state.wallpaper.slice(0, 48)}`;
  if (adaptiveDayAppearanceKey === nextKey) {
    return;
  }

  adaptiveDayAppearanceToken += 1;
  const token = adaptiveDayAppearanceToken;

  loadImage(state.wallpaper)
    .then((image) => {
      if (token !== adaptiveDayAppearanceToken) {
        return;
      }

      applyAdaptiveDayAppearance(buildAdaptiveDayPalette(image));
      adaptiveDayAppearanceKey = nextKey;
    })
    .catch((error) => {
      if (token !== adaptiveDayAppearanceToken) {
        return;
      }

      console.warn("Adaptive wallpaper analysis failed.", error);
      clearAdaptiveDayAppearance();
    });
}

function resolveLayoutMode() {
  return window.innerWidth >= 980 ? "desktop" : "mobile";
}

function syncLayoutMode() {
  body.dataset.layout = resolveLayoutMode();
}

function isWindowsChromiumBrowser() {
  const userAgent = navigator.userAgent || "";
  const platform = navigator.userAgentData?.platform || navigator.platform || "";
  const isWindows = /Windows|Win/i.test(`${platform} ${userAgent}`);
  const isChromium = /(?:Chrome|Chromium)\//i.test(userAgent);
  const isDifferentChromiumBrowser = /(?:Edg|OPR|Opera|SamsungBrowser)\//i.test(userAgent);

  return isWindows && isChromium && !isDifferentChromiumBrowser;
}

function shouldUseDesktopOverlayScrollbar() {
  return Boolean(overlayScrollbar && overlayScrollbarThumb && isDesktopLayout() && isWindowsChromiumBrowser());
}

function updateDesktopOverlayScrollbar() {
  overlayScrollbarFrame = 0;

  if (!shouldUseDesktopOverlayScrollbar()) {
    return;
  }

  const root = document.documentElement;
  const viewportHeight = root.clientHeight || window.innerHeight;
  const scrollHeight = Math.max(root.scrollHeight, body.scrollHeight);
  const maximumScroll = Math.max(0, scrollHeight - viewportHeight);
  const trackHeight = overlayScrollbar.clientHeight;
  const hasScrollRange = maximumScroll > 1 && trackHeight > 0;

  root.classList.toggle("has-overlay-scroll-range", hasScrollRange);
  if (!hasScrollRange) {
    return;
  }

  const thumbHeight = Math.min(trackHeight, Math.max(40, trackHeight * (viewportHeight / scrollHeight)));
  const thumbTravel = Math.max(0, trackHeight - thumbHeight);
  const scrollProgress = Math.min(1, Math.max(0, window.scrollY / maximumScroll));

  overlayScrollbarThumb.style.height = `${thumbHeight}px`;
  overlayScrollbarThumb.style.transform = `translate3d(0, ${thumbTravel * scrollProgress}px, 0)`;
}

function scheduleDesktopOverlayScrollbarUpdate() {
  if (overlayScrollbarFrame || !shouldUseDesktopOverlayScrollbar()) {
    return;
  }

  overlayScrollbarFrame = requestAnimationFrame(updateDesktopOverlayScrollbar);
}

function hideDesktopOverlayScrollbar() {
  if (overlayScrollbarDrag) {
    return;
  }

  document.documentElement.classList.remove("is-overlay-scrollbar-visible");
}

function showDesktopOverlayScrollbar(autoHideDelay = 900) {
  if (!shouldUseDesktopOverlayScrollbar()) {
    return;
  }

  scheduleDesktopOverlayScrollbarUpdate();
  document.documentElement.classList.add("is-overlay-scrollbar-visible");
  window.clearTimeout(overlayScrollbarHideTimer);

  if (autoHideDelay > 0 && !overlayScrollbarDrag) {
    overlayScrollbarHideTimer = window.setTimeout(hideDesktopOverlayScrollbar, autoHideDelay);
  }
}

function syncDesktopOverlayScrollbarMode() {
  const root = document.documentElement;
  const shouldEnable = shouldUseDesktopOverlayScrollbar();

  root.classList.toggle("uses-overlay-scrollbar", shouldEnable);
  overlayScrollbar.hidden = !shouldEnable;

  if (shouldEnable) {
    scheduleDesktopOverlayScrollbarUpdate();
    return;
  }

  root.classList.remove(
    "has-overlay-scroll-range",
    "is-overlay-scrollbar-visible",
    "is-overlay-scrollbar-dragging"
  );
  window.clearTimeout(overlayScrollbarHideTimer);
}

function hideSheetOverlayScrollbar(sheet) {
  if (!(sheet instanceof HTMLElement)) {
    return;
  }

  sheet.classList.remove("is-sheet-scrollbar-visible");
  window.clearTimeout(sheetScrollbarHideTimers.get(sheet));
  sheetScrollbarHideTimers.delete(sheet);
}

function showSheetOverlayScrollbar(sheet, autoHideDelay = 900) {
  if (
    !(sheet instanceof HTMLElement) ||
    !shouldUseDesktopOverlayScrollbar() ||
    sheet.hidden ||
    sheet.scrollHeight <= sheet.clientHeight + 1
  ) {
    return;
  }

  sheet.classList.add("is-sheet-scrollbar-visible");
  window.clearTimeout(sheetScrollbarHideTimers.get(sheet));

  if (autoHideDelay > 0) {
    const timer = window.setTimeout(() => hideSheetOverlayScrollbar(sheet), autoHideDelay);
    sheetScrollbarHideTimers.set(sheet, timer);
  }
}

function syncSheetOverlayScrollbarMode() {
  [tabsSheet, settingsSheet].forEach((sheet) => {
    if (!shouldUseDesktopOverlayScrollbar() || sheet.scrollHeight <= sheet.clientHeight + 1) {
      hideSheetOverlayScrollbar(sheet);
    }
  });
}

function initSheetOverlayScrollbars() {
  [tabsSheet, settingsSheet].forEach((sheet) => {
    if (!(sheet instanceof HTMLElement)) {
      return;
    }

    sheet.addEventListener("scroll", () => showSheetOverlayScrollbar(sheet), { passive: true });
    sheet.addEventListener("mousemove", (event) => {
      const rect = sheet.getBoundingClientRect();
      if (rect.right - event.clientX <= 24) {
        showSheetOverlayScrollbar(sheet);
      }
    }, { passive: true });
    sheet.addEventListener("pointerdown", (event) => {
      const rect = sheet.getBoundingClientRect();
      if (rect.right - event.clientX <= 24) {
        showSheetOverlayScrollbar(sheet, 1200);
      }
    }, { passive: true });
    sheet.addEventListener("mouseleave", () => {
      if (sheet.classList.contains("is-sheet-scrollbar-visible")) {
        showSheetOverlayScrollbar(sheet, 500);
      }
    }, { passive: true });
  });
}

function scrollFromDesktopOverlayPointer(clientY) {
  if (!overlayScrollbarDrag) {
    return;
  }

  const root = document.documentElement;
  const trackRect = overlayScrollbar.getBoundingClientRect();
  const thumbHeight = overlayScrollbarThumb.getBoundingClientRect().height;
  const thumbTravel = Math.max(0, trackRect.height - thumbHeight);
  const maximumScroll = Math.max(0, Math.max(root.scrollHeight, body.scrollHeight) - root.clientHeight);
  const thumbTop = Math.min(
    thumbTravel,
    Math.max(0, clientY - trackRect.top - overlayScrollbarDrag.offsetY)
  );

  window.scrollTo(0, thumbTravel ? (thumbTop / thumbTravel) * maximumScroll : 0);
}

function finishDesktopOverlayScrollbarDrag(event) {
  if (!overlayScrollbarDrag || (event && event.pointerId !== overlayScrollbarDrag.pointerId)) {
    return;
  }

  if (event && overlayScrollbar.hasPointerCapture(event.pointerId)) {
    overlayScrollbar.releasePointerCapture(event.pointerId);
  }

  overlayScrollbarDrag = null;
  document.documentElement.classList.remove("is-overlay-scrollbar-dragging");
  showDesktopOverlayScrollbar(700);
}

function initDesktopOverlayScrollbar() {
  if (!overlayScrollbar || !overlayScrollbarThumb) {
    return;
  }

  overlayScrollbar.addEventListener("pointerdown", (event) => {
    if (!shouldUseDesktopOverlayScrollbar()) {
      return;
    }

    const thumbRect = overlayScrollbarThumb.getBoundingClientRect();
    const isThumbTarget = event.target === overlayScrollbarThumb;
    overlayScrollbarDrag = {
      pointerId: event.pointerId,
      offsetY: isThumbTarget ? event.clientY - thumbRect.top : thumbRect.height / 2
    };

    overlayScrollbar.setPointerCapture(event.pointerId);
    document.documentElement.classList.add("is-overlay-scrollbar-dragging");
    window.clearTimeout(overlayScrollbarHideTimer);
    scrollFromDesktopOverlayPointer(event.clientY);
    event.preventDefault();
  });

  overlayScrollbar.addEventListener("pointermove", (event) => {
    if (overlayScrollbarDrag?.pointerId === event.pointerId) {
      scrollFromDesktopOverlayPointer(event.clientY);
    }
  });
  overlayScrollbar.addEventListener("pointerup", finishDesktopOverlayScrollbarDrag);
  overlayScrollbar.addEventListener("pointercancel", finishDesktopOverlayScrollbarDrag);

  window.addEventListener("scroll", () => {
    if (!shouldUseDesktopOverlayScrollbar()) {
      return;
    }

    scheduleDesktopOverlayScrollbarUpdate();
    showDesktopOverlayScrollbar();
  }, { passive: true });

  window.addEventListener("mousemove", (event) => {
    if (shouldUseDesktopOverlayScrollbar() && window.innerWidth - event.clientX <= 24) {
      showDesktopOverlayScrollbar();
    }
  }, { passive: true });

  if (typeof ResizeObserver === "function") {
    overlayScrollbarResizeObserver = new ResizeObserver(scheduleDesktopOverlayScrollbarUpdate);
    overlayScrollbarResizeObserver.observe(body);
  }

  syncDesktopOverlayScrollbarMode();
}

function isDesktopLayout() {
  return body.dataset.layout === "desktop";
}

function isMobileAppleWebKitBrowser() {
  const userAgent = navigator.userAgent || "";
  const platform = navigator.platform || "";
  const isIOSDevice =
    /iPad|iPhone|iPod/.test(userAgent) ||
    (platform === "MacIntel" && navigator.maxTouchPoints > 1);

  return isIOSDevice && /AppleWebKit/i.test(userAgent);
}

function shouldUseAdvancedGlass() {
  return isDesktopLayout();
}

function shouldUseMobileSafariGlass() {
  return (
    !isDesktopLayout() &&
    shouldUseGlassEffects() &&
    state.style === "liquid" &&
    !canUseDesktopSvgGlass() &&
    isMobileAppleWebKitBrowser()
  );
}

function shouldUseMobileCodepenGlass() {
  return (
    !isDesktopLayout() &&
    shouldUseGlassEffects() &&
    state.style === "liquid" &&
    !canUseDesktopSvgGlass() &&
    !shouldUseMobileSafariGlass() &&
    typeof window.html2canvas === "function"
  );
}

function hasSensorSupport() {
  return typeof window.DeviceOrientationEvent !== "undefined" || typeof window.DeviceMotionEvent !== "undefined";
}

function hasActiveOverlay() {
  return !tabsSheet.hidden || !settingsSheet.hidden || !cropper.hidden;
}

function syncParallaxControls() {
  if (!parallaxEnable || !parallaxStatus) {
    return;
  }

  if (isDesktopLayout()) {
    parallaxEnable.disabled = false;
    parallaxEnable.textContent = "重置桌面景深";
    parallaxStatus.textContent = "电脑端默认使用鼠标景深，不需要传感器授权。";
    return;
  }

  if (!hasSensorSupport()) {
    parallaxEnable.disabled = true;
    parallaxEnable.textContent = "当前不可用";
    parallaxStatus.textContent = "当前浏览器不支持运动传感器，所以没法启用重力景深。";
    return;
  }

  parallaxEnable.disabled = false;

  if (state.reduceMotion) {
    parallaxEnable.textContent = "启用景深";
    parallaxStatus.textContent = "当前已开启“降低动态效果”。点一下会先关闭它，再请求运动与方向权限。";
    return;
  }

  if (parallaxState.status === "pending") {
    parallaxEnable.textContent = "正在请求权限...";
    parallaxStatus.textContent = "等系统权限弹窗出现并点允许，然后回到首页轻轻倾斜手机。";
    return;
  }

  if (parallaxState.orientationAttached || parallaxState.motionAttached) {
    parallaxEnable.textContent = "重新校准景深";
    parallaxStatus.textContent = "景深已启用。点一下可以重置基准，然后回到首页轻轻倾斜手机试试。";
    return;
  }

  if (parallaxState.status === "denied") {
    parallaxEnable.textContent = "重新请求权限";
    parallaxStatus.textContent = "刚才没有拿到权限。再点一次试试；如果仍然没弹窗，请检查系统里 Safari 的“运动与方向访问”。";
    return;
  }

  parallaxEnable.textContent = "启用景深";
  parallaxStatus.textContent = "点一下这里，系统会请求运动与方向访问权限。";
}

function canUseParallax() {
  return !state.reduceMotion && !hasActiveOverlay() && document.visibilityState !== "hidden";
}

function writeParallaxVars(x, y) {
  body.style.setProperty("--depth-bg-x", `${(x * 14).toFixed(2)}px`);
  body.style.setProperty("--depth-bg-y", `${(y * 12).toFixed(2)}px`);
  body.style.setProperty("--depth-hero-x", `${(x * -4.8).toFixed(2)}px`);
  body.style.setProperty("--depth-hero-y", `${(y * -4.2).toFixed(2)}px`);
  body.style.setProperty("--depth-panel-x", `${(x * -3.2).toFixed(2)}px`);
  body.style.setProperty("--depth-panel-y", `${(y * -2.8).toFixed(2)}px`);
  body.style.setProperty("--depth-dock-x", `${(x * -2.1).toFixed(2)}px`);
  body.style.setProperty("--depth-dock-y", `${(y * -1.8).toFixed(2)}px`);
}

function queueParallaxFrame() {
  if (parallaxFrame) {
    return;
  }

  parallaxFrame = requestAnimationFrame(stepParallax);
}

function clearMobileLiquidSnapshot() {
  mobileLiquidSnapshotUrl = "";
  mobileLiquidSnapshotWidth = 0;
  mobileLiquidSnapshotHeight = 0;
  mobileLiquidViewportWidth = 0;
  mobileLiquidViewportHeight = 0;
  mobileLiquidCaptureSignature = "";
  mobileLiquidCaptureOffsetX = 0;
  mobileLiquidCaptureOffsetY = 0;
  mobileLiquidCaptureViewportOffsetLeft = 0;
  mobileLiquidCaptureViewportOffsetTop = 0;
  body.style.removeProperty("--mobile-liquid-image");
}

function getMobileLiquidRole(host) {
  if (!(host instanceof HTMLElement)) {
    return "secondary";
  }

  return host.classList.contains("search-shell") || host.classList.contains("dock-shell")
    ? "primary"
    : "secondary";
}

function buildMobileLiquidProfile(host) {
  const baseProfile = buildDesktopSvgGlassProfile(host);
  const isPrimary = getMobileLiquidRole(host) === "primary";

  return {
    ...baseProfile,
    inset: Math.max(3, Math.round(baseProfile.inset * 0.78)),
    blur: Math.max(4, Math.round(baseProfile.blur * 0.62)),
    scale: Math.round(baseProfile.scale * (isPrimary ? 0.76 : 0.7)),
    redOffset: Math.round(baseProfile.redOffset * 0.8),
    blueOffset: Math.round(baseProfile.blueOffset * 0.8),
    outputBlur: isPrimary ? 0.16 : 0.12
  };
}

function createMobileSafariSceneClone() {
  const sourceScene = document.querySelector(LIQUID_SNAPSHOT_TARGET);
  if (!(sourceScene instanceof HTMLElement)) {
    return null;
  }

  const clone = sourceScene.cloneNode(true);
  clone.classList.add("mobile-safari-liquid-scene");
  clone.removeAttribute("id");
  clone.querySelectorAll("[id]").forEach((element) => {
    element.removeAttribute("id");
  });

  const cloneWallpaper = clone.querySelector(".scene__wallpaper");
  if (cloneWallpaper instanceof HTMLElement && wallpaperLayer instanceof HTMLElement) {
    cloneWallpaper.style.backgroundImage = wallpaperLayer.style.backgroundImage;
  }

  return clone;
}

function clearMobileSafariGlassElement(lens) {
  if (!(lens instanceof HTMLElement)) {
    return;
  }

  lens.querySelectorAll(".mobile-safari-liquid-stage").forEach((element) => {
    element.remove();
  });
}

function clearMobileSafariGlass() {
  if (mobileSafariGlassFrame) {
    cancelAnimationFrame(mobileSafariGlassFrame);
    mobileSafariGlassFrame = 0;
  }

  body.classList.remove("mobile-safari-glass-enabled");
  document.querySelectorAll(MOBILE_LIQUID_TARGET_SELECTOR).forEach((lens) => {
    clearMobileSafariGlassElement(lens);
  });
}

function ensureMobileSafariGlassStage(lens) {
  let stage = lens.querySelector(".mobile-safari-liquid-stage");
  let scene = stage ? stage.querySelector(".mobile-safari-liquid-scene") : null;

  if (!(stage instanceof HTMLElement)) {
    stage = document.createElement("div");
    stage.className = "mobile-safari-liquid-stage";
    lens.appendChild(stage);
  }

  if (!(scene instanceof HTMLElement)) {
    scene = createMobileSafariSceneClone();
    if (!scene) {
      return null;
    }

    stage.textContent = "";
    stage.appendChild(scene);
  } else if (wallpaperLayer instanceof HTMLElement) {
    const cloneWallpaper = scene.querySelector(".scene__wallpaper");
    if (cloneWallpaper instanceof HTMLElement) {
      cloneWallpaper.style.backgroundImage = wallpaperLayer.style.backgroundImage;
    }
  }

  return { stage, scene };
}

function applyMobileSafariGlassLens(lens) {
  if (!(lens instanceof HTMLElement)) {
    return;
  }

  const host = lens.closest(".glass-shell") || lens.parentElement;
  if (!(host instanceof HTMLElement) || host.hidden) {
    clearMobileSafariGlassElement(lens);
    return;
  }

  const rect = host.getBoundingClientRect();
  if (rect.width < 2 || rect.height < 2) {
    clearMobileSafariGlassElement(lens);
    return;
  }

  const entry = ensureMobileSafariGlassStage(lens);
  if (!entry) {
    clearMobileSafariGlassElement(lens);
    return;
  }

  const { stage, scene } = entry;
  const role = getMobileLiquidRole(host);
  const computedStyle = window.getComputedStyle(host);
  const profile = buildMobileLiquidProfile(host);
  const filterId = getDesktopSvgGlassFilterId(profile);
  const expand = Math.max(
    role === "primary" ? 14 : 10,
    Math.round(Math.min(rect.width, rect.height) * (role === "primary" ? 0.08 : 0.06))
  );
  const radius = Math.max(
    expand + 2,
    Math.round((parseFloat(computedStyle.borderTopLeftRadius) || profile.radius || 0) + expand)
  );
  const sourceScene = document.querySelector(LIQUID_SNAPSHOT_TARGET);
  const sceneWidth = Math.max(1, Math.round(sourceScene?.clientWidth || window.innerWidth || 1));
  const sceneHeight = Math.max(1, Math.round(sourceScene?.clientHeight || window.innerHeight || 1));
  const sceneX = Math.round(expand - rect.left);
  const sceneY = Math.round(expand - rect.top);

  stage.style.inset = `${-expand}px`;
  stage.style.borderRadius = `${radius}px`;
  stage.style.opacity = role === "primary" ? "0.9" : "0.82";
  stage.style.setProperty("--mobile-liquid-filter", `url(#${filterId})`);

  scene.style.width = `${sceneWidth}px`;
  scene.style.height = `${sceneHeight}px`;
  scene.style.transform = `translate3d(${sceneX}px, ${sceneY}px, 0)`;
}

function refreshMobileSafariGlass() {
  mobileSafariGlassFrame = 0;

  if (!shouldUseMobileSafariGlass()) {
    clearMobileSafariGlass();
    return;
  }

  body.classList.add("mobile-safari-glass-enabled");
  document.querySelectorAll(MOBILE_LIQUID_TARGET_SELECTOR).forEach((lens) => {
    applyMobileSafariGlassLens(lens);
  });
}

function scheduleMobileSafariGlassRefresh() {
  if (mobileSafariGlassFrame) {
    return;
  }

  mobileSafariGlassFrame = requestAnimationFrame(refreshMobileSafariGlass);
}

function getMobileLiquidCaptureSignature() {
  const snapshotTarget = document.querySelector(LIQUID_SNAPSHOT_TARGET);
  const targetWidth = Math.round(snapshotTarget?.clientWidth || window.innerWidth || 0);
  const targetHeight = Math.round(snapshotTarget?.clientHeight || window.innerHeight || 0);
  const viewportWidth = Math.round(window.innerWidth || 0);
  const viewportHeight = Math.round(window.innerHeight || 0);
  const visualViewport = window.visualViewport;
  const visualScale = visualViewport ? Math.round(visualViewport.scale * 1000) : 1000;

  return [
    body.dataset.layout || resolveLayoutMode(),
    state.style,
    resolveTheme(),
    targetWidth,
    targetHeight,
    viewportWidth,
    viewportHeight,
    visualScale
  ].join(":");
}

function syncMobileLiquidGlassPositions() {
  if (!shouldUseMobileCodepenGlass() || !mobileLiquidSnapshotUrl) {
    return;
  }

  const lenses = document.querySelectorAll(MOBILE_LIQUID_TARGET_SELECTOR);
  if (!lenses.length) {
    return;
  }

  const currentOffsets = getCurrentMobileLiquidOffsets();
  const deltaX =
    (currentOffsets.depthX - mobileLiquidCaptureOffsetX) +
    (currentOffsets.viewportLeft - mobileLiquidCaptureViewportOffsetLeft);
  const deltaY =
    (currentOffsets.depthY - mobileLiquidCaptureOffsetY) +
    (currentOffsets.viewportTop - mobileLiquidCaptureViewportOffsetTop);
  const backgroundWidth = mobileLiquidViewportWidth || mobileLiquidSnapshotWidth || window.innerWidth;
  const backgroundHeight = mobileLiquidViewportHeight || mobileLiquidSnapshotHeight || window.innerHeight;

  lenses.forEach((lens) => {
    const host = lens.closest(".glass-shell") || lens.parentElement;
    if (!(host instanceof HTMLElement)) {
      return;
    }

    const rect = host.getBoundingClientRect();
    const role = getMobileLiquidRole(host);
    const geometrySignature = `${state.style}:${role}:${Math.round(rect.width)}:${Math.round(rect.height)}`;

    if (lens.dataset.mobileLiquidSignature !== geometrySignature) {
      const computedStyle = window.getComputedStyle(host);
      const profile = buildMobileLiquidProfile(host);
      const filterId = getDesktopSvgGlassFilterId(profile);
      const expand = Math.max(role === "primary" ? 14 : 10, Math.round(Math.min(rect.width, rect.height) * (role === "primary" ? 0.08 : 0.06)));
      const radius = Math.max(
        expand + 2,
        Math.round((parseFloat(computedStyle.borderTopLeftRadius) || profile.radius || 0) + expand)
      );

      lens.style.setProperty("--mobile-liquid-expand", `${expand}px`);
      lens.style.setProperty("--mobile-liquid-radius", `${radius}px`);
      lens.style.setProperty("--mobile-liquid-opacity", role === "primary" ? "0.9" : "0.82");
      lens.style.setProperty("--mobile-liquid-filter", `url(#${filterId})`);
      lens.dataset.mobileLiquidSignature = geometrySignature;
    }

    const expand = parseFloat(lens.style.getPropertyValue("--mobile-liquid-expand")) || 0;

    lens.style.setProperty("--mobile-liquid-bg-size", `${backgroundWidth}px ${backgroundHeight}px`);
    lens.style.setProperty(
      "--mobile-liquid-bg-position",
      `${deltaX - rect.left - expand}px ${deltaY - rect.top - expand}px`
    );
  });
}

async function captureMobileLiquidSnapshot(force = false) {
  if (!shouldUseMobileCodepenGlass()) {
    clearMobileLiquidSnapshot();
    return;
  }

  const signature = getMobileLiquidCaptureSignature();
  if (!force && mobileLiquidSnapshotUrl && mobileLiquidCaptureSignature === signature) {
    syncMobileLiquidGlassPositions();
    return;
  }

  if (typeof window.html2canvas !== "function") {
    return;
  }

  mobileLiquidCaptureToken += 1;
  const token = mobileLiquidCaptureToken;

  try {
    const snapshotTarget = document.querySelector(LIQUID_SNAPSHOT_TARGET);
    if (!snapshotTarget) {
      return;
    }

    const captureScale = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
    const snapshot = await window.html2canvas(snapshotTarget, {
      scale: captureScale,
      useCORS: true,
      allowTaint: true,
      backgroundColor: null,
      width: snapshotTarget.clientWidth || window.innerWidth,
      height: snapshotTarget.clientHeight || window.innerHeight,
      windowWidth: window.innerWidth,
      windowHeight: window.innerHeight,
      scrollX: 0,
      scrollY: 0
    });

    if (token !== mobileLiquidCaptureToken) {
      return;
    }

    mobileLiquidSnapshotUrl = snapshot.toDataURL("image/png");
    mobileLiquidSnapshotWidth = snapshot.width;
    mobileLiquidSnapshotHeight = snapshot.height;
    mobileLiquidViewportWidth = snapshot.width / captureScale;
    mobileLiquidViewportHeight = snapshot.height / captureScale;
    mobileLiquidCaptureSignature = signature;
    const captureOffsets = getCurrentMobileLiquidOffsets();
    mobileLiquidCaptureOffsetX = captureOffsets.depthX;
    mobileLiquidCaptureOffsetY = captureOffsets.depthY;
    mobileLiquidCaptureViewportOffsetLeft = captureOffsets.viewportLeft;
    mobileLiquidCaptureViewportOffsetTop = captureOffsets.viewportTop;
    body.style.setProperty("--mobile-liquid-image", `url("${mobileLiquidSnapshotUrl}")`);
    syncMobileLiquidGlassPositions();
  } catch (error) {
    console.warn("Mobile liquid snapshot capture failed.", error);
    clearMobileLiquidSnapshot();
  }
}

function scheduleMobileLiquidGlassPositionSync() {
  if (mobileLiquidPositionFrame) {
    return;
  }

  mobileLiquidPositionFrame = requestAnimationFrame(() => {
    mobileLiquidPositionFrame = 0;
    syncMobileLiquidGlassPositions();
  });
}

function stepParallax() {
  parallaxFrame = 0;

  if (!canUseParallax()) {
    parallaxState.targetX = 0;
    parallaxState.targetY = 0;
  }

  const easing = canUseParallax() ? 0.14 : 0.2;
  parallaxState.currentX += (parallaxState.targetX - parallaxState.currentX) * easing;
  parallaxState.currentY += (parallaxState.targetY - parallaxState.currentY) * easing;

  if (Math.abs(parallaxState.targetX - parallaxState.currentX) < 0.002) {
    parallaxState.currentX = parallaxState.targetX;
  }

  if (Math.abs(parallaxState.targetY - parallaxState.currentY) < 0.002) {
    parallaxState.currentY = parallaxState.targetY;
  }

  writeParallaxVars(parallaxState.currentX, parallaxState.currentY);

  if (shouldUseMobileSafariGlass()) {
    scheduleMobileSafariGlassRefresh();
  }

  if (shouldUseMobileCodepenGlass() && mobileLiquidSnapshotUrl) {
    scheduleMobileLiquidGlassPositionSync();
  }

  if (
    Math.abs(parallaxState.targetX - parallaxState.currentX) > 0.001 ||
    Math.abs(parallaxState.targetY - parallaxState.currentY) > 0.001 ||
    Math.abs(parallaxState.currentX) > 0.001 ||
    Math.abs(parallaxState.currentY) > 0.001
  ) {
    queueParallaxFrame();
  }
}

function setParallaxTarget(x, y) {
  if (!canUseParallax()) {
    return;
  }

  parallaxState.targetX = clamp(x, -1, 1);
  parallaxState.targetY = clamp(y, -1, 1);
  queueParallaxFrame();
}

function resetParallaxTarget() {
  parallaxState.targetX = 0;
  parallaxState.targetY = 0;
  queueParallaxFrame();
}

function resetParallaxBaseline() {
  parallaxState.baseBeta = null;
  parallaxState.baseGamma = null;
  parallaxState.baseMotionX = null;
  parallaxState.baseMotionY = null;
  parallaxState.sensorSource = "";
  syncParallaxControls();
}

function handlePointerParallax(event) {
  if (parallaxState.deviceActive || !canUseParallax() || !isDesktopLayout()) {
    return;
  }

  const width = window.innerWidth || 1;
  const height = window.innerHeight || 1;
  const x = ((event.clientX / width) * 2 - 1) * 0.72;
  const y = ((event.clientY / height) * 2 - 1) * 0.72;
  setParallaxTarget(x, y);
}

function attachPointerParallax() {
  if (parallaxState.pointerAttached) {
    return;
  }

  parallaxState.pointerAttached = true;
  window.addEventListener("mousemove", handlePointerParallax, { passive: true });
  window.addEventListener("mouseout", (event) => {
    if (!event.relatedTarget && !parallaxState.deviceActive) {
      resetParallaxTarget();
    }
  }, { passive: true });
}

function handleDeviceOrientation(event) {
  if (!canUseParallax() || isDesktopLayout()) {
    return;
  }

  if (typeof event.beta !== "number" || typeof event.gamma !== "number") {
    return;
  }

  if (parallaxState.baseBeta === null || parallaxState.baseGamma === null) {
    parallaxState.baseBeta = event.beta;
    parallaxState.baseGamma = event.gamma;
  }

  parallaxState.deviceActive = true;
  parallaxState.sensorSource = "orientation";
  const x = clamp((event.gamma - parallaxState.baseGamma) / 18, -1, 1);
  const y = clamp((event.beta - parallaxState.baseBeta) / 22, -1, 1);
  setParallaxTarget(x, y);
}

function attachDeviceOrientation() {
  if (parallaxState.orientationAttached || typeof window.DeviceOrientationEvent === "undefined") {
    return;
  }

  window.addEventListener("deviceorientation", handleDeviceOrientation, { passive: true });
  parallaxState.orientationAttached = true;
  parallaxState.status = "granted";
  syncParallaxControls();
}

function handleDeviceMotion(event) {
  if (!canUseParallax() || isDesktopLayout() || parallaxState.sensorSource === "orientation") {
    return;
  }

  const acceleration = event.accelerationIncludingGravity || event.acceleration;
  if (!acceleration || typeof acceleration.x !== "number" || typeof acceleration.y !== "number") {
    return;
  }

  if (parallaxState.baseMotionX === null || parallaxState.baseMotionY === null) {
    parallaxState.baseMotionX = acceleration.x;
    parallaxState.baseMotionY = acceleration.y;
  }

  parallaxState.deviceActive = true;
  parallaxState.sensorSource = "motion";
  const x = clamp((acceleration.x - parallaxState.baseMotionX) / 3.2, -1, 1);
  const y = clamp((acceleration.y - parallaxState.baseMotionY) / 4.2, -1, 1);
  setParallaxTarget(x, y);
}

function attachDeviceMotion() {
  if (parallaxState.motionAttached || typeof window.DeviceMotionEvent === "undefined") {
    return;
  }

  window.addEventListener("devicemotion", handleDeviceMotion, { passive: true });
  parallaxState.motionAttached = true;
  parallaxState.status = "granted";
  syncParallaxControls();
}

function getPermissionRequester(eventType) {
  const constructor = eventType === "motion" ? window.DeviceMotionEvent : window.DeviceOrientationEvent;
  if (!constructor || typeof constructor.requestPermission !== "function") {
    return null;
  }

  return () => constructor.requestPermission();
}

function requestMotionPermission(force = false) {
  if ((parallaxState.permissionRequested && !force) || !hasSensorSupport()) {
    return Promise.resolve(false);
  }

  parallaxState.permissionRequested = true;
  parallaxState.status = "pending";
  syncParallaxControls();
  const requestMotion = getPermissionRequester("motion");
  const requestOrientation = getPermissionRequester("orientation");

  if (!requestMotion && !requestOrientation) {
    attachDeviceMotion();
    attachDeviceOrientation();
    parallaxState.permissionRequested = false;
    parallaxState.status = "granted";
    syncParallaxControls();
    return Promise.resolve(true);
  }

  return Promise.allSettled([
    requestMotion ? requestMotion() : Promise.resolve("granted"),
    requestOrientation ? requestOrientation() : Promise.resolve("granted")
  ])
    .then(([motionResult, orientationResult]) => {
      const motionGranted = motionResult.status === "fulfilled" && motionResult.value === "granted";
      const orientationGranted = orientationResult.status === "fulfilled" && orientationResult.value === "granted";

      if (motionGranted || !requestMotion) {
        attachDeviceMotion();
      }

      if (orientationGranted || !requestOrientation) {
        attachDeviceOrientation();
      }

      parallaxState.permissionRequested = false;

      if (parallaxState.motionAttached || parallaxState.orientationAttached) {
        parallaxState.status = "granted";
        syncParallaxControls();
        return true;
      }

      parallaxState.status = "denied";
      syncParallaxControls();
      return false;
    })
    .catch((error) => {
      parallaxState.permissionRequested = false;
      parallaxState.status = "denied";
      syncParallaxControls();
      console.warn("Motion permission request failed.", error);
      return false;
    });
}

function primeMotionPermission() {
  if (
    isDesktopLayout() ||
    parallaxState.primerAttached ||
    parallaxState.permissionRequested ||
    (parallaxState.orientationAttached && parallaxState.motionAttached) ||
    !hasSensorSupport()
  ) {
    return;
  }

  if (!getPermissionRequester("motion") && !getPermissionRequester("orientation")) {
    attachDeviceMotion();
    attachDeviceOrientation();
    return;
  }

  const request = () => {
    if (typeof parallaxState.primerCleanup === "function") {
      parallaxState.primerCleanup();
      parallaxState.primerCleanup = null;
    }

    parallaxState.primerAttached = false;

    if (!canUseParallax()) {
      primeMotionPermission();
      return;
    }

    requestMotionPermission();
  };

  parallaxState.primerAttached = true;
  parallaxState.primerCleanup = () => {
    window.removeEventListener("pointerdown", request);
    window.removeEventListener("touchstart", request);
    window.removeEventListener("pointerup", request);
    window.removeEventListener("touchend", request);
    window.removeEventListener("click", request);
  };

  window.addEventListener("pointerdown", request, { passive: true });
  window.addEventListener("touchstart", request, { passive: true });
  window.addEventListener("pointerup", request, { passive: true });
  window.addEventListener("touchend", request, { passive: true });
  window.addEventListener("click", request, { passive: true });
}

function syncParallax() {
  attachPointerParallax();

  if (!isDesktopLayout()) {
    primeMotionPermission();
  } else {
    parallaxState.deviceActive = false;
    resetParallaxBaseline();
  }

  if (!canUseParallax()) {
    resetParallaxTarget();
    syncParallaxControls();
    return;
  }

  syncParallaxControls();
  queueParallaxFrame();
}

function resolveTheme() {
  if (state.themeMode === "system") {
    return systemThemeQuery && systemThemeQuery.matches ? "night" : "day";
  }

  return state.themeMode;
}

function shouldUseGlassEffects() {
  return resolveTheme() !== "night";
}

function syncThemeColor() {
  if (!themeColorMeta) {
    return;
  }

  themeColorMeta.setAttribute("content", body.dataset.theme === "day" ? "#f5f8fc" : "#1f1f21");
}

function applyState() {
  syncLayoutMode();
  body.dataset.themeMode = state.themeMode;
  body.dataset.theme = resolveTheme();
  body.dataset.browserMode = state.browserMode;
  body.dataset.style = state.style;
  body.classList.toggle("night-solid-mode", !shouldUseGlassEffects());
  body.classList.toggle("is-reduced-motion", state.reduceMotion);
  motionToggle.checked = state.reduceMotion;

  if (quickGrid) {
    quickGrid.hidden = !state.showQuickLinks;
  }

  if (recentShell) {
    recentShell.hidden = !state.showRecent;
  }

  document.querySelectorAll("[data-theme-mode-choice]").forEach((button) => {
    button.classList.toggle("is-active", button.dataset.themeModeChoice === state.themeMode);
  });

  document.querySelectorAll("[data-browser-mode-choice]").forEach((button) => {
    button.classList.toggle("is-active", button.dataset.browserModeChoice === state.browserMode);
  });

  document.querySelectorAll("[data-style-choice]").forEach((button) => {
    button.classList.toggle("is-active", button.dataset.styleChoice === state.style);
  });

  document.querySelectorAll("[data-engine-choice]").forEach((button) => {
    button.classList.toggle("is-active", button.dataset.engineChoice === state.engine);
  });

  document.querySelectorAll("[data-suggest-debug-choice]").forEach((button) => {
    const isEnabled = button.dataset.suggestDebugChoice === "on";
    button.classList.toggle("is-active", isEnabled === state.suggestDebug);
  });

  syncComponentPicker();
  syncThemeColor();
  syncAdaptiveDayAppearance();
  syncCropperPreset();
  syncCropLayout(true);
  syncWallpaperControls();
  syncLiquidGlass();
  syncParallax();
  syncParallaxControls();

  if (!canShowSearchSuggestions()) {
    closeSearchSuggestions();
  } else if (document.activeElement === searchInput) {
    refreshSearchSuggestions({ immediate: true });
  } else if (searchSuggestShell && !searchSuggestShell.hidden) {
    closeSearchSuggestions();
  }

  syncSearchSuggestionFocusState();
}

function getTrueGlassControls() {
  const theme = resolveTheme();
  const isTransparent = state.style === "transparent";

  if (theme === "day") {
    return {
      blurRadius: isTransparent ? 6.4 : 7.4,
      edgeIntensity: isTransparent ? 0.012 : 0.015,
      rimIntensity: isTransparent ? 0.055 : 0.075,
      baseIntensity: isTransparent ? 0.004 : 0.006,
      edgeDistance: 0.14,
      rimDistance: 0.92,
      baseDistance: 0.1,
      cornerBoost: isTransparent ? 0.012 : 0.016,
      rippleEffect: isTransparent ? 0.02 : 0.03
    };
  }

  return {
    blurRadius: isTransparent ? 6.6 : 7.8,
    edgeIntensity: isTransparent ? 0.011 : 0.014,
    rimIntensity: isTransparent ? 0.054 : 0.072,
    baseIntensity: isTransparent ? 0.0035 : 0.0048,
    edgeDistance: 0.13,
    rimDistance: 0.88,
    baseDistance: 0.1,
    cornerBoost: isTransparent ? 0.014 : 0.02,
    rippleEffect: isTransparent ? 0.018 : 0.028
  };
}

function getTrueGlassTintOpacity(role = "secondary") {
  const theme = resolveTheme();
  const isTransparent = state.style === "transparent";

  if (theme === "day") {
    if (role === "primary") {
      return isTransparent ? 0.12 : 0.17;
    }

    return isTransparent ? 0.09 : 0.13;
  }

  if (role === "primary") {
    return isTransparent ? 0.045 : 0.068;
  }

  return isTransparent ? 0.03 : 0.045;
}

function getTrueGlassTypeForElement(element) {
  if (element.classList.contains("hero-tool")) {
    return "pill";
  }

  return "rounded";
}

function canUseTrueGlass() {
  if (!shouldUseAdvancedGlass()) {
    return false;
  }

  if (typeof window.Container !== "function" || typeof window.html2canvas !== "function") {
    return false;
  }

  const testCanvas = document.createElement("canvas");
  return Boolean(
    testCanvas.getContext("webgl") ||
    testCanvas.getContext("experimental-webgl")
  );
}

function isChromiumBasedBrowser() {
  if (navigator.userAgentData && Array.isArray(navigator.userAgentData.brands)) {
    const brands = navigator.userAgentData.brands.map((brand) => brand.brand).join(" ");
    if (/(Chrom(e|ium)|Edg|Opera|OPR)/i.test(brands)) {
      return true;
    }
  }

  const userAgent = navigator.userAgent || "";
  return /\b(?:Chrome|Chromium|Edg|OPR)\//.test(userAgent) && !/\bFirefox\//.test(userAgent);
}

function canUseDesktopSvgGlass() {
  if (!shouldUseGlassEffects() || state.style !== "liquid") {
    return false;
  }

  if (!window.CSS || typeof window.CSS.supports !== "function") {
    return false;
  }

  const supportsBackdropFilter =
    window.CSS.supports("backdrop-filter: blur(1px)") ||
    window.CSS.supports("-webkit-backdrop-filter: blur(1px)");

  return supportsBackdropFilter && isChromiumBasedBrowser();
}

function ensureDesktopSvgGlassDefs() {
  if (desktopSvgGlassDefs) {
    return desktopSvgGlassDefs;
  }

  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  svg.setAttribute("width", "0");
  svg.setAttribute("height", "0");
  svg.style.position = "absolute";
  svg.style.width = "0";
  svg.style.height = "0";
  svg.style.pointerEvents = "none";
  svg.style.overflow = "hidden";

  const defs = document.createElementNS("http://www.w3.org/2000/svg", "defs");
  svg.appendChild(defs);
  document.body.appendChild(svg);
  desktopSvgGlassDefs = defs;
  return defs;
}

function getDesktopSvgGlassRole(element) {
  return element.classList.contains("search-shell") || element.classList.contains("dock-shell")
    ? "primary"
    : "secondary";
}

function getDesktopSvgGlassKind(element) {
  if (element.classList.contains("search-shell")) {
    return "search";
  }

  if (element.classList.contains("dock-shell")) {
    return "dock";
  }

  if (element.classList.contains("hero-tool")) {
    return "pill";
  }

  return "panel";
}

function getDesktopSvgGlassBackdropTuning(role) {
  const isMobile = !isDesktopLayout();

  if (role === "primary") {
    return {
      saturate: isMobile ? 1.14 : 1.18,
      brightness: isMobile ? 1.02 : 1.04
    };
  }

  return {
    saturate: isMobile ? 1.08 : 1.1,
    brightness: isMobile ? 1.01 : 1.02
  };
}

function buildDesktopSvgGlassProfile(element) {
  const rect = element.getBoundingClientRect();
  const role = getDesktopSvgGlassRole(element);
  const kind = getDesktopSvgGlassKind(element);
  const isMobile = !isDesktopLayout();
  const computedStyle = window.getComputedStyle(element);
  const radius = Math.max(0, Math.round(parseFloat(computedStyle.borderTopLeftRadius) || 0));
  const width = Math.max(1, Math.round(rect.width));
  const height = Math.max(1, Math.round(rect.height));
  const minDimension = Math.max(1, Math.min(width, height));

  let insetRatio;
  let blur;
  let scale;
  let redOffset;
  let blueOffset;
  let outputBlur;

  if (kind === "search") {
    insetRatio = isMobile ? 0.28 : 0.26;
    blur = isMobile ? Math.max(3, Math.round(minDimension * 0.055)) : Math.max(4, Math.round(minDimension * 0.065));
    scale = isMobile ? -10 : -14;
    redOffset = isMobile ? -2 : -3;
    blueOffset = isMobile ? 1 : 2;
    outputBlur = isMobile ? 0.06 : 0.1;
  } else if (kind === "dock") {
    insetRatio = isMobile ? 0.2 : 0.18;
    blur = isMobile ? Math.max(4, Math.round(minDimension * 0.075)) : Math.max(5, Math.round(minDimension * 0.085));
    scale = isMobile ? -16 : -22;
    redOffset = isMobile ? -4 : -5;
    blueOffset = isMobile ? 2 : 3;
    outputBlur = isMobile ? 0.1 : 0.14;
  } else if (kind === "pill") {
    insetRatio = isMobile ? 0.18 : 0.16;
    blur = isMobile ? Math.max(3, Math.round(minDimension * 0.07)) : Math.max(4, Math.round(minDimension * 0.075));
    scale = isMobile ? -14 : -20;
    redOffset = isMobile ? -4 : -5;
    blueOffset = isMobile ? 2 : 3;
    outputBlur = isMobile ? 0.1 : 0.14;
  } else {
    insetRatio = isMobile ? 0.18 : 0.16;
    blur = isMobile ? Math.max(4, Math.round(minDimension * 0.07)) : Math.max(5, Math.round(minDimension * 0.08));
    scale = isMobile ? -14 : -18;
    redOffset = isMobile ? -4 : -5;
    blueOffset = isMobile ? 2 : 3;
    outputBlur = isMobile ? 0.1 : 0.14;
  }

  return {
    role,
    kind,
    width,
    height,
    radius,
    inset: Math.max(4, Math.round(minDimension * insetRatio)),
    blur,
    alpha: role === "primary"
      ? (isMobile ? 0.88 : 0.9)
      : (isMobile ? 0.82 : 0.84),
    lightness: role === "primary" ? 56 : 52,
    scale,
    redOffset,
    greenOffset: 0,
    blueOffset,
    outputBlur
  };
}

function createDesktopSvgDisplacementMarkup(profile) {
  const innerWidth = Math.max(1, profile.width - profile.inset * 2);
  const innerHeight = Math.max(1, profile.height - profile.inset * 2);

  return `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${profile.width} ${profile.height}">
      <defs>
        <linearGradient id="red" x1="100%" y1="0%" x2="0%" y2="0%">
          <stop offset="0%" stop-color="#000"/>
          <stop offset="100%" stop-color="red"/>
        </linearGradient>
        <linearGradient id="blue" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#000"/>
          <stop offset="100%" stop-color="blue"/>
        </linearGradient>
      </defs>
      <rect x="0" y="0" width="${profile.width}" height="${profile.height}" fill="black"/>
      <rect x="0" y="0" width="${profile.width}" height="${profile.height}" rx="${profile.radius}" fill="url(#red)"/>
      <rect x="0" y="0" width="${profile.width}" height="${profile.height}" rx="${profile.radius}" fill="url(#blue)" style="mix-blend-mode:difference"/>
      <rect
        x="${profile.inset}"
        y="${profile.inset}"
        width="${innerWidth}"
        height="${innerHeight}"
        rx="${Math.max(0, profile.radius - Math.round(profile.inset * 0.75))}"
        fill="hsl(0 0% ${profile.lightness}% / ${profile.alpha})"
        style="filter:blur(${profile.blur}px)"
      />
    </svg>
  `;
}

function getDesktopSvgGlassFilterId(profile) {
  const cacheKey = [
    profile.role,
    profile.width,
    profile.height,
    profile.radius,
    profile.inset,
    profile.blur,
    profile.alpha,
    profile.lightness,
    profile.scale,
    profile.redOffset,
    profile.greenOffset,
    profile.blueOffset,
    profile.outputBlur
  ].join(":");

  const cachedFilterId = desktopSvgGlassFilters.get(cacheKey);
  if (cachedFilterId) {
    return cachedFilterId;
  }

  const defs = ensureDesktopSvgGlassDefs();
  const filterId = `desktop-svg-glass-${desktopSvgGlassFilters.size + 1}`;
  const mapSvg = createDesktopSvgDisplacementMarkup(profile);
  const encodedMap = encodeURIComponent(mapSvg).replace(/%0A/g, "");
  const dataUri = `data:image/svg+xml,${encodedMap}`;

  const filter = document.createElementNS("http://www.w3.org/2000/svg", "filter");
  filter.setAttribute("id", filterId);
  filter.setAttribute("x", "-20%");
  filter.setAttribute("y", "-20%");
  filter.setAttribute("width", "140%");
  filter.setAttribute("height", "140%");
  filter.setAttribute("color-interpolation-filters", "sRGB");
  filter.innerHTML = `
    <feImage x="0" y="0" width="100%" height="100%" preserveAspectRatio="none" href="${dataUri}" result="map"></feImage>
    <feDisplacementMap in="SourceGraphic" in2="map" scale="${profile.scale + profile.redOffset}" xChannelSelector="R" yChannelSelector="B" result="dispRed"></feDisplacementMap>
    <feColorMatrix
      in="dispRed"
      type="matrix"
      values="1 0 0 0 0
              0 0 0 0 0
              0 0 0 0 0
              0 0 0 1 0"
      result="red"
    ></feColorMatrix>
    <feDisplacementMap in="SourceGraphic" in2="map" scale="${profile.scale + profile.greenOffset}" xChannelSelector="R" yChannelSelector="B" result="dispGreen"></feDisplacementMap>
    <feColorMatrix
      in="dispGreen"
      type="matrix"
      values="0 0 0 0 0
              0 1 0 0 0
              0 0 0 0 0
              0 0 0 1 0"
      result="green"
    ></feColorMatrix>
    <feDisplacementMap in="SourceGraphic" in2="map" scale="${profile.scale + profile.blueOffset}" xChannelSelector="R" yChannelSelector="B" result="dispBlue"></feDisplacementMap>
    <feColorMatrix
      in="dispBlue"
      type="matrix"
      values="0 0 0 0 0
              0 0 0 0 0
              0 0 1 0 0
              0 0 0 1 0"
      result="blue"
    ></feColorMatrix>
    <feBlend in="red" in2="green" mode="screen" result="rg"></feBlend>
    <feBlend in="rg" in2="blue" mode="screen" result="output"></feBlend>
    <feGaussianBlur in="output" stdDeviation="${profile.outputBlur}"></feGaussianBlur>
  `;

  defs.appendChild(filter);
  desktopSvgGlassFilters.set(cacheKey, filterId);
  return filterId;
}

function clearDesktopSvgGlassElement(element) {
  if (!(element instanceof HTMLElement)) {
    return;
  }

  element.classList.remove("desktop-svg-glass");
  delete element.dataset.svgGlassRole;
  element.style.removeProperty("--displacement-scale");
  element.style.removeProperty("backdrop-filter");
  element.style.removeProperty("-webkit-backdrop-filter");
}

function clearDesktopSvgGlass() {
  if (desktopSvgGlassFrame) {
    cancelAnimationFrame(desktopSvgGlassFrame);
    desktopSvgGlassFrame = 0;
  }

  body.classList.remove("svg-displacement-glass-enabled");
  document.querySelectorAll(DESKTOP_SVG_GLASS_TARGET_SELECTOR).forEach((element) => {
    clearDesktopSvgGlassElement(element);
  });
}

function applyDesktopSvgGlassElement(element) {
  if (!(element instanceof HTMLElement) || element.hidden) {
    clearDesktopSvgGlassElement(element);
    return;
  }

  const rect = element.getBoundingClientRect();
  if (rect.width < 2 || rect.height < 2) {
    clearDesktopSvgGlassElement(element);
    return;
  }

  const role = getDesktopSvgGlassRole(element);
  const profile = buildDesktopSvgGlassProfile(element);
  const filterId = getDesktopSvgGlassFilterId(profile);
  const tuning = getDesktopSvgGlassBackdropTuning(role);
  const backdropValue = `url(#${filterId}) saturate(${tuning.saturate}) brightness(${tuning.brightness})`;

  element.classList.add("desktop-svg-glass");
  element.dataset.svgGlassRole = role;
  element.style.setProperty("--displacement-scale", String(profile.scale));
  element.style.setProperty("backdrop-filter", backdropValue, "important");
  element.style.setProperty("-webkit-backdrop-filter", backdropValue, "important");
}

function refreshDesktopSvgGlass() {
  desktopSvgGlassFrame = 0;

  const targets = Array.from(document.querySelectorAll(DESKTOP_SVG_GLASS_TARGET_SELECTOR));
  const shouldEnable = canUseDesktopSvgGlass();
  if (!shouldEnable) {
    clearDesktopSvgGlass();
    return;
  }

  body.classList.add("svg-displacement-glass-enabled");

  targets.forEach((element) => {
    applyDesktopSvgGlassElement(element);
  });
}

function scheduleDesktopSvgGlassRefresh() {
  if (desktopSvgGlassFrame) {
    return;
  }

  desktopSvgGlassFrame = requestAnimationFrame(refreshDesktopSvgGlass);
}

function initDesktopSvgGlass() {
  if (desktopSvgGlassReady || !canUseDesktopSvgGlass()) {
    return desktopSvgGlassReady;
  }

  const targets = Array.from(document.querySelectorAll(DESKTOP_SVG_GLASS_TARGET_SELECTOR));
  if (!targets.length) {
    return false;
  }

  ensureDesktopSvgGlassDefs();

  if ("ResizeObserver" in window && !desktopSvgGlassResizeObserver) {
    desktopSvgGlassResizeObserver = new ResizeObserver(() => {
      scheduleDesktopSvgGlassRefresh();
    });
  }

  if (desktopSvgGlassResizeObserver) {
    targets.forEach((element) => {
      desktopSvgGlassResizeObserver.observe(element);
    });
  }

  desktopSvgGlassReady = true;
  scheduleDesktopSvgGlassRefresh();
  return true;
}

function syncDesktopSvgGlass() {
  if (!desktopSvgGlassReady && !canUseDesktopSvgGlass()) {
    clearDesktopSvgGlass();
    return false;
  }

  if (!desktopSvgGlassReady) {
    initDesktopSvgGlass();
  }

  if (!desktopSvgGlassReady) {
    clearDesktopSvgGlass();
    return false;
  }

  scheduleDesktopSvgGlassRefresh();
  return canUseDesktopSvgGlass();
}

function getTrueGlassRoleForElement(element) {
  return element.classList.contains("search-shell") || element.classList.contains("dock-shell")
    ? "primary"
    : "secondary";
}

function applyTrueGlassUniforms(container) {
  if (!container || !container.gl_refs || !container.gl_refs.gl) {
    return;
  }

  const controls = window.glassControls || getTrueGlassControls();
  const gl = container.gl_refs.gl;

  if (container.gl_refs.blurRadiusLoc) {
    gl.uniform1f(container.gl_refs.blurRadiusLoc, controls.blurRadius);
  }

  if (container.gl_refs.edgeIntensityLoc) {
    gl.uniform1f(container.gl_refs.edgeIntensityLoc, controls.edgeIntensity);
  }

  if (container.gl_refs.rimIntensityLoc) {
    gl.uniform1f(container.gl_refs.rimIntensityLoc, controls.rimIntensity);
  }

  if (container.gl_refs.baseIntensityLoc) {
    gl.uniform1f(container.gl_refs.baseIntensityLoc, controls.baseIntensity);
  }

  if (container.gl_refs.edgeDistanceLoc) {
    gl.uniform1f(container.gl_refs.edgeDistanceLoc, controls.edgeDistance);
  }

  if (container.gl_refs.rimDistanceLoc) {
    gl.uniform1f(container.gl_refs.rimDistanceLoc, controls.rimDistance);
  }

  if (container.gl_refs.baseDistanceLoc) {
    gl.uniform1f(container.gl_refs.baseDistanceLoc, controls.baseDistance);
  }

  if (container.gl_refs.cornerBoostLoc) {
    gl.uniform1f(container.gl_refs.cornerBoostLoc, controls.cornerBoost);
  }

  if (container.gl_refs.rippleEffectLoc) {
    gl.uniform1f(container.gl_refs.rippleEffectLoc, controls.rippleEffect);
  }

  if (container.gl_refs.tintOpacityLoc) {
    gl.uniform1f(container.gl_refs.tintOpacityLoc, container.tintOpacity);
  }

  if (typeof container.render === "function") {
    container.render();
  }
}

function startTrueGlassRealtimeLoop() {
  if (trueGlassRealtimeFrame) {
    cancelAnimationFrame(trueGlassRealtimeFrame);
  }

  const roundMetric = (value) => Math.round(value * 2) / 2;

  const tick = () => {
    if (!trueGlassReady) {
      trueGlassRealtimeFrame = 0;
      return;
    }

    if (!shouldUseGlassEffects() || !shouldUseAdvancedGlass()) {
      trueGlassRealtimeFrame = requestAnimationFrame(tick);
      return;
    }

    if (document.visibilityState !== "hidden") {
      trueGlassContainers.forEach((container) => {
        if (!container || typeof container.render !== "function" || !container.element) {
          return;
        }

        if (container.element.dataset.trueGlassRole !== "primary") {
          return;
        }

        const rect = container.element.getBoundingClientRect();
        const visualViewport = window.visualViewport;
        const signature = [
          roundMetric(rect.top),
          roundMetric(rect.left),
          roundMetric(rect.width),
          roundMetric(rect.height),
          roundMetric(window.innerWidth),
          roundMetric(window.innerHeight),
          roundMetric(visualViewport ? visualViewport.offsetTop : 0),
          roundMetric(visualViewport ? visualViewport.offsetLeft : 0),
          roundMetric(visualViewport ? visualViewport.width : 0),
          roundMetric(visualViewport ? visualViewport.height : 0)
        ].join(":");

        if (container.lastRealtimeSignature !== signature) {
          container.lastRealtimeSignature = signature;
          container.render();
        }
      });
    }

    trueGlassRealtimeFrame = requestAnimationFrame(tick);
  };

  trueGlassRealtimeFrame = requestAnimationFrame(tick);
}

function initTrueGlassForElement(element) {
  if (!(element instanceof HTMLElement)) {
    return null;
  }

  const computedStyle = window.getComputedStyle(element);
  const borderRadius = parseFloat(computedStyle.borderTopLeftRadius) || 24;
  const role = getTrueGlassRoleForElement(element);
  const type = getTrueGlassTypeForElement(element);

  element.classList.add("glass-container", "true-glass-host");
  element.dataset.trueGlassRole = role;

  if (computedStyle.position === "static") {
    element.style.position = "relative";
  }

  const container = new window.Container({
    borderRadius,
    type,
    tintOpacity: getTrueGlassTintOpacity(role),
    useViewportTexture: true
  });
  const detachedHost = container.element;
  const canvas = container.canvas;

  if (canvas && canvas.parentNode) {
    canvas.parentNode.removeChild(canvas);
  }

  if (canvas) {
    canvas.classList.add("true-glass-canvas");
    canvas.setAttribute("aria-hidden", "true");
    canvas.style.zIndex = "0";
    canvas.style.pointerEvents = "none";
    canvas.style.boxShadow = "none";
    element.insertBefore(canvas, element.firstChild);
  }

  container.element = element;

  if (detachedHost && detachedHost.isConnected) {
    detachedHost.remove();
  }

  requestAnimationFrame(() => {
    container.updateSizeFromDOM();
    applyTrueGlassUniforms(container);
  });

  return container;
}

function syncTrueGlass() {
  if (!trueGlassReady || !shouldUseGlassEffects() || !shouldUseAdvancedGlass()) {
    return;
  }

  window.glassControls = getTrueGlassControls();

  trueGlassContainers.forEach((container) => {
    if (!container || !container.element) {
      return;
    }

    container.tintOpacity = getTrueGlassTintOpacity(container.element.dataset.trueGlassRole || "secondary");
    container.updateSizeFromDOM();
    applyTrueGlassUniforms(container);
  });
}

async function captureTrueGlassSnapshot() {
  if (
    !trueGlassReady ||
    trueGlassSnapshotPending ||
    typeof window.html2canvas !== "function" ||
    !shouldUseGlassEffects() ||
    !shouldUseAdvancedGlass()
  ) {
    return;
  }

  trueGlassSnapshotPending = true;

  try {
    const snapshotTarget = getTrueGlassSnapshotTarget();
    const snapshotOptions = {
      scale: 1,
      useCORS: true,
      allowTaint: true,
      backgroundColor: null,
      ignoreElements(element) {
        return Boolean(
          element.classList &&
          (
            element.classList.contains("glass-container") ||
            element.classList.contains("glass-button") ||
            element.classList.contains("glass-button-text")
          )
        );
      }
    };

    if (snapshotTarget !== document.body) {
      snapshotOptions.width = snapshotTarget.clientWidth || window.innerWidth;
      snapshotOptions.height = snapshotTarget.clientHeight || window.innerHeight;
      snapshotOptions.windowWidth = window.innerWidth;
      snapshotOptions.windowHeight = window.innerHeight;
      snapshotOptions.scrollX = 0;
      snapshotOptions.scrollY = 0;
    }

    const snapshot = await window.html2canvas(snapshotTarget, snapshotOptions);
    const image = await loadImage(snapshot.toDataURL("image/png"));

    window.glassSnapshotTarget = snapshotTarget;
    window.Container.pageSnapshot = snapshot;

    trueGlassContainers.forEach((container) => {
      if (!container || !container.gl_refs || !container.gl_refs.gl || !container.gl_refs.texture) {
        return;
      }

      const gl = container.gl_refs.gl;
      gl.bindTexture(gl.TEXTURE_2D, container.gl_refs.texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);

      if (container.gl_refs.textureSizeLoc) {
        gl.uniform2f(container.gl_refs.textureSizeLoc, image.width, image.height);
      }

      applyTrueGlassUniforms(container);
    });
  } catch (error) {
    console.warn("True glass snapshot refresh failed.", error);
  } finally {
    trueGlassSnapshotPending = false;
  }
}

function refreshTrueGlassSnapshot() {
  if (!trueGlassReady || !shouldUseGlassEffects() || !shouldUseAdvancedGlass()) {
    return;
  }

  if (trueGlassSnapshotFrame) {
    cancelAnimationFrame(trueGlassSnapshotFrame);
  }

  trueGlassSnapshotFrame = requestAnimationFrame(() => {
    trueGlassSnapshotFrame = requestAnimationFrame(() => {
      captureTrueGlassSnapshot();
    });
  });
}

function initTrueGlass() {
  if (trueGlassReady || !canUseTrueGlass() || !shouldUseGlassEffects()) {
    return false;
  }

  window.glassSnapshotTarget = getTrueGlassSnapshotTarget();
  window.glassControls = getTrueGlassControls();
  trueGlassContainers = Array.from(document.querySelectorAll(TRUE_GLASS_HOST_SELECTOR))
    .map((element) => initTrueGlassForElement(element))
    .filter(Boolean);

  trueGlassReady = trueGlassContainers.length > 0;

  if (!trueGlassReady) {
    return false;
  }

  body.classList.add("true-glass-enabled");

  requestAnimationFrame(() => {
    syncTrueGlass();
    refreshTrueGlassSnapshot();
    startTrueGlassRealtimeLoop();
  });

  return true;
}

function getLiquidPreset() {
  if (state.style === "transparent") {
    return {
      refraction: 0.002,
      bevelDepth: 0.012,
      bevelWidth: 0.05,
      frost: 0.02,
      shadow: false,
      specular: false,
      magnify: 1.0008
    };
  }

  return {
    refraction: 0.006,
    bevelDepth: 0.018,
    bevelWidth: 0.075,
    frost: 0.08,
    shadow: false,
    specular: !state.reduceMotion,
    magnify: 1.0016
  };
}

function refreshLiquidGlassSnapshot() {
  if (syncDesktopSvgGlass()) {
    clearMobileSafariGlass();
    body.classList.remove("mobile-codepen-glass-enabled");
    clearMobileLiquidSnapshot();
    scheduleDesktopSvgGlassRefresh();
    return;
  }

  clearDesktopSvgGlass();

  if (shouldUseMobileSafariGlass()) {
    body.classList.remove("mobile-codepen-glass-enabled");
    clearMobileLiquidSnapshot();
    body.classList.add("mobile-safari-glass-enabled");
    scheduleMobileSafariGlassRefresh();
    return;
  }

  clearMobileSafariGlass();

  if (shouldUseMobileCodepenGlass()) {
    body.classList.add("mobile-codepen-glass-enabled");
    captureMobileLiquidSnapshot();
    scheduleMobileLiquidGlassPositionSync();
    return;
  }

  body.classList.remove("mobile-codepen-glass-enabled");
  clearMobileLiquidSnapshot();
}

function syncLiquidGlass() {
  const glassEnabled = shouldUseGlassEffects();
  const svgGlassEnabled = glassEnabled && syncDesktopSvgGlass();
  const mobileSafariEnabled = glassEnabled && shouldUseMobileSafariGlass();
  const mobileCodepenEnabled = glassEnabled && !mobileSafariEnabled && shouldUseMobileCodepenGlass();

  body.classList.toggle("night-solid-mode", !glassEnabled);
  body.classList.toggle("svg-displacement-glass-enabled", svgGlassEnabled);
  body.classList.toggle("mobile-safari-glass-enabled", mobileSafariEnabled);
  body.classList.toggle("mobile-codepen-glass-enabled", mobileCodepenEnabled);
  body.classList.remove("true-glass-enabled", "liquid-gl-enabled");
  liquidGlassReady = false;
  trueGlassReady = false;
  if (!mobileCodepenEnabled) {
    clearMobileLiquidSnapshot();
  }
  if (!mobileSafariEnabled) {
    clearMobileSafariGlass();
  }
  if (trueGlassRealtimeFrame) {
    cancelAnimationFrame(trueGlassRealtimeFrame);
    trueGlassRealtimeFrame = 0;
  }
  if (trueGlassSnapshotFrame) {
    cancelAnimationFrame(trueGlassSnapshotFrame);
    trueGlassSnapshotFrame = 0;
  }
  if (liquidSnapshotFrame) {
    cancelAnimationFrame(liquidSnapshotFrame);
    liquidSnapshotFrame = 0;
  }

  if (svgGlassEnabled) {
    scheduleDesktopSvgGlassRefresh();
  } else {
    clearDesktopSvgGlass();
  }

  if (mobileSafariEnabled) {
    scheduleMobileSafariGlassRefresh();
  }

  if (mobileCodepenEnabled) {
    requestAnimationFrame(() => {
      captureMobileLiquidSnapshot(true);
      scheduleMobileLiquidGlassPositionSync();
    });
  }
}

function initLiquidGlass() {
  syncLiquidGlass();
}

function looksLikeUrl(value) {
  return /^(https?:\/\/|[\w-]+\.[\w.-]{2,})(\/.*)?$/i.test(value);
}

function normalizeUrl(value) {
  return /^https?:\/\//i.test(value) ? value : `https://${value}`;
}

function submitSearch(rawValue, source = {}) {
  closeSearchSuggestions();

  const value = rawValue.trim();
  if (!value) {
    searchInput.focus();
    return;
  }

  if (looksLikeUrl(value)) {
    const normalizedUrl = normalizeUrl(value);
    addRecentEntry({
      title: getHostLabel(normalizedUrl),
      url: normalizedUrl,
      meta: "网址直达",
      type: "link",
      providerType: source.providerType || "direct",
      badge: source.badge || "直达",
      query: source.query || value
    });
    window.location.href = normalizedUrl;
    return;
  }

  const engineUrl = SEARCH_ENGINES[state.engine] || SEARCH_ENGINES.google;
  const searchUrl = `${engineUrl}${encodeURIComponent(value)}`;
  const engineLabel = getSearchEngineLabel(state.engine);

  addRecentEntry({
    title: value,
    url: searchUrl,
    meta: "搜索记录",
    type: "search",
    engineLabel,
    providerType: source.providerType || "typed_search",
    badge: source.badge || "搜索",
    query: source.query || value
  });

  window.location.href = searchUrl;
}

function closeSheets() {
  closeSearchSuggestions();

  if (!cropper.hidden) {
    closeCropper();
    setWallpaperMessage("");
  }

  closeQuickLinkForm();

  tabsSheet.hidden = true;
  settingsSheet.hidden = true;
  sheetBackdrop.hidden = true;
  hideSheetOverlayScrollbar(tabsSheet);
  hideSheetOverlayScrollbar(settingsSheet);
  syncParallax();
}

function openSheet(sheet) {
  closeSearchSuggestions();

  if (sheet !== settingsSheet && !cropper.hidden) {
    closeCropper();
    setWallpaperMessage("");
  }

  if (sheet !== tabsSheet) {
    closeQuickLinkForm();
  }

  tabsSheet.hidden = true;
  settingsSheet.hidden = true;
  sheet.hidden = false;
  sheetBackdrop.hidden = false;
  if (sheet === tabsSheet) {
    renderQuickLinks();
  }
  requestAnimationFrame(syncSheetOverlayScrollbarMode);
  syncParallax();
}

function loadImage(source) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("图片加载失败，请换一张试试。"));
    image.src = source;
  });
}

function renderImageToCanvas(canvas, image, width, height) {
  canvas.width = width;
  canvas.height = height;

  const context = canvas.getContext("2d", { alpha: false });
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.clearRect(0, 0, width, height);
  context.drawImage(image, 0, 0, width, height);
}

function closeCropper() {
  if (cropState && cropState.objectUrl) {
    URL.revokeObjectURL(cropState.objectUrl);
  }

  cropState = null;
  cropper.hidden = true;
  cropperImage.removeAttribute("src");
  cropperImage.style.width = "";
  cropperImage.style.height = "";
  cropperImage.style.transform = "";
  cropperSurface.classList.remove("is-dragging");
  cropperZoom.value = "1";
  cropperApply.disabled = false;
  cropperCancel.disabled = false;
  syncParallax();
}

function getCropScale() {
  return cropState ? cropState.baseScale * cropState.zoom : 1;
}

function clampCropOffsets() {
  if (!cropState) {
    return;
  }

  const scale = getCropScale();
  const renderedWidth = cropState.image.naturalWidth * scale;
  const renderedHeight = cropState.image.naturalHeight * scale;
  const limitX = Math.max(0, (renderedWidth - cropState.frameWidth) / 2);
  const limitY = Math.max(0, (renderedHeight - cropState.frameHeight) / 2);

  cropState.offsetX = clamp(cropState.offsetX, -limitX, limitX);
  cropState.offsetY = clamp(cropState.offsetY, -limitY, limitY);
}

function renderCropPreview() {
  if (!cropState) {
    return;
  }

  const scale = getCropScale();
  cropperImage.style.width = `${cropState.image.naturalWidth * scale}px`;
  cropperImage.style.height = `${cropState.image.naturalHeight * scale}px`;
  cropperImage.style.transform = `translate3d(${cropState.offsetX}px, ${cropState.offsetY}px, 0) translate(-50%, -50%)`;
}

function syncCropLayout(preserveOffset = false) {
  if (!cropState || cropper.hidden) {
    return;
  }

  const frameRect = cropperFrame.getBoundingClientRect();
  if (!frameRect.width || !frameRect.height) {
    return;
  }

  const previousScale = getCropScale();
  const previousFrameWidth = cropState.frameWidth || frameRect.width;
  const previousFrameHeight = cropState.frameHeight || frameRect.height;

  cropState.frameWidth = frameRect.width;
  cropState.frameHeight = frameRect.height;
  cropState.baseScale = Math.max(
    cropState.frameWidth / cropState.image.naturalWidth,
    cropState.frameHeight / cropState.image.naturalHeight
  );

  if (preserveOffset && previousScale > 0) {
    const nextScale = getCropScale();
    cropState.offsetX *= cropState.frameWidth / previousFrameWidth;
    cropState.offsetY *= cropState.frameHeight / previousFrameHeight;
    if (nextScale !== previousScale) {
      cropState.offsetX *= nextScale / previousScale;
      cropState.offsetY *= nextScale / previousScale;
    }
  } else {
    cropState.offsetX = 0;
    cropState.offsetY = 0;
  }

  clampCropOffsets();
  renderCropPreview();
}

async function openCropper(file) {
  closeCropper();
  const objectUrl = URL.createObjectURL(file);

  setWallpaperBusy(true);
  setWallpaperMessage("正在准备裁切...");
  openSheet(settingsSheet);

  try {
    const image = await loadImage(objectUrl);

    cropState = {
      objectUrl,
      image,
      zoom: 1,
      baseScale: 1,
      offsetX: 0,
      offsetY: 0,
      frameWidth: 0,
      frameHeight: 0,
      pointerId: null,
      startX: 0,
      startY: 0,
      startOffsetX: 0,
      startOffsetY: 0
    };

    cropperZoom.value = "1";
    cropperImage.src = objectUrl;
    cropper.hidden = false;

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        syncCropLayout();
        cropper.scrollIntoView({ block: "nearest", behavior: "smooth" });
      });
    });

    setWallpaperMessage("拖动并裁切后再确认。");
  } catch (error) {
    URL.revokeObjectURL(objectUrl);
    throw error;
  } finally {
    setWallpaperBusy(false);
  }
}

function canvasToSizedWallpaper(canvas, preset) {
  let currentCanvas = canvas;
  let quality = 0.9;
  let attempts = 0;

  while (attempts < 8) {
    const dataUrl = currentCanvas.toDataURL("image/jpeg", quality);
    if (dataUrl.length <= MAX_WALLPAPER_LENGTH) {
      return dataUrl;
    }

    if (quality > 0.62) {
      quality = Math.max(0.62, quality - 0.08);
    } else {
      const nextCanvas = document.createElement("canvas");
      nextCanvas.width = Math.max(720, Math.round(currentCanvas.width * 0.88));
      nextCanvas.height = Math.round(nextCanvas.width * (preset.height / preset.width));
      renderImageToCanvas(nextCanvas, currentCanvas, nextCanvas.width, nextCanvas.height);
      currentCanvas = nextCanvas;
      quality = 0.86;
    }

    attempts += 1;
  }

  throw new Error("这张图还是有点大，换一张更简单的试试。");
}

function exportCroppedWallpaper() {
  if (!cropState) {
    throw new Error("还没有可裁切的图片。");
  }

  const preset = getCropPreset();
  const scale = getCropScale();
  const image = cropState.image;
  const renderedWidth = image.naturalWidth * scale;
  const renderedHeight = image.naturalHeight * scale;
  const sourceWidth = Math.min(image.naturalWidth, cropState.frameWidth / scale);
  const sourceHeight = Math.min(image.naturalHeight, cropState.frameHeight / scale);
  const sourceX = clamp(
    ((renderedWidth - cropState.frameWidth) / 2 - cropState.offsetX) / scale,
    0,
    image.naturalWidth - sourceWidth
  );
  const sourceY = clamp(
    ((renderedHeight - cropState.frameHeight) / 2 - cropState.offsetY) / scale,
    0,
    image.naturalHeight - sourceHeight
  );

  const canvas = document.createElement("canvas");
  canvas.width = preset.width;
  canvas.height = preset.height;

  const context = canvas.getContext("2d", { alpha: false });
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.drawImage(
    image,
    sourceX,
    sourceY,
    sourceWidth,
    sourceHeight,
    0,
    0,
    canvas.width,
    canvas.height
  );

  return canvasToSizedWallpaper(canvas, preset);
}

async function renderWallpaper(dataUrl) {
  if (!dataUrl) {
    wallpaperLayer.style.backgroundImage = "none";
    body.classList.remove("has-custom-wallpaper");
    clearAdaptiveDayAppearance();
    clearMobileLiquidSnapshot();
    if (shouldUseMobileCodepenGlass()) {
      requestAnimationFrame(() => {
        captureMobileLiquidSnapshot(true);
      });
    }
    refreshLiquidGlassSnapshot();
    return;
  }

  await loadImage(dataUrl);
  wallpaperLayer.style.backgroundImage = `url("${dataUrl}")`;
  body.classList.add("has-custom-wallpaper");
  adaptiveDayAppearanceKey = "";
  syncAdaptiveDayAppearance();
  clearMobileLiquidSnapshot();
  if (shouldUseMobileCodepenGlass()) {
    requestAnimationFrame(() => {
      captureMobileLiquidSnapshot(true);
    });
  }
  refreshLiquidGlassSnapshot();
}

function persistWallpaper(dataUrl) {
  if (!stateStore.persist("wallpaper", dataUrl)) {
    throw new Error("当前浏览器没法保存这张壁纸，请换一张更小的，或检查浏览器存储权限。");
  }
}

async function setWallpaper(dataUrl) {
  persistWallpaper(dataUrl);
  stateStore.write("wallpaper", dataUrl, { persist: false });
  await renderWallpaper(dataUrl);
  syncWallpaperControls();
}

async function restoreWallpaper() {
  syncWallpaperControls();

  if (!state.wallpaper) {
    return;
  }

  try {
    await renderWallpaper(state.wallpaper);
  } catch (error) {
    console.warn("Saved wallpaper could not be restored.", error);
    stateStore.write("wallpaper", "", { persist: false });
    stateStore.persist("wallpaper", "");
    setWallpaperMessage("上次保存的壁纸失效了，已经恢复默认。");
  }
}

searchForm.addEventListener("submit", (event) => {
  event.preventDefault();
  submitSearch(searchInput.value);
});

pasteButton.addEventListener("click", async () => {
  try {
    const text = await navigator.clipboard.readText();
    if (text) {
      searchInput.value = text.trim();
      searchInput.focus();
      refreshSearchSuggestions({ immediate: true });
    }
  } catch (error) {
    searchInput.focus();
  }
});

searchInput.addEventListener("focus", () => {
  refreshSearchSuggestions({ immediate: true });
});

searchInput.addEventListener("input", () => {
  refreshSearchSuggestions();
});

searchInput.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && searchSuggestShell && !searchSuggestShell.hidden) {
    event.preventDefault();
    event.stopPropagation();
    closeSearchSuggestions();
    return;
  }

  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    event.preventDefault();
    if (searchSuggestShell?.hidden) {
      refreshSearchSuggestions({ immediate: true });
    }
    moveSearchSuggestion(event.key === "ArrowDown" ? 1 : -1);
    return;
  }

  if (event.key === "Enter" && searchSuggestionActiveIndex >= 0) {
    event.preventDefault();
    executeSearchSuggestion();
  }
});

searchInput.addEventListener("blur", () => {
  window.setTimeout(() => {
    if (!searchStack?.contains(document.activeElement)) {
      closeSearchSuggestions();
    }
  }, 0);
});

if (searchSuggestList) {
  searchSuggestList.addEventListener("pointerdown", (event) => {
    const option = event.target.closest("[data-search-suggest-index]");
    if (option) {
      event.preventDefault();
    }
  });

  searchSuggestList.addEventListener("click", (event) => {
    const option = event.target.closest("[data-search-suggest-index]");
    if (!option) {
      return;
    }

    const index = Number(option.getAttribute("data-search-suggest-index"));
    if (!Number.isInteger(index)) {
      return;
    }

    executeSearchSuggestion(index);
  });
}

document.querySelectorAll("[data-style-choice]").forEach((button) => {
  button.addEventListener("click", () => {
    stateStore.write("style", button.dataset.styleChoice);
    applyState();
  });
});

document.querySelectorAll("[data-browser-mode-choice]").forEach((button) => {
  button.addEventListener("click", () => {
    stateStore.write("browserMode", button.dataset.browserModeChoice);
    applyState();
  });
});

document.querySelectorAll("[data-theme-mode-choice]").forEach((button) => {
  button.addEventListener("click", () => {
    stateStore.write("themeMode", button.dataset.themeModeChoice);
    applyState();
  });
});

document.querySelectorAll("[data-engine-choice]").forEach((button) => {
  button.addEventListener("click", () => {
    stateStore.write("engine", button.dataset.engineChoice);
    applyState();
  });
});

document.querySelectorAll("[data-suggest-debug-choice]").forEach((button) => {
  button.addEventListener("click", () => {
    stateStore.write("suggestDebug", button.dataset.suggestDebugChoice === "on");
    applyState();
  });
});

document.querySelectorAll("[data-component-choice]").forEach((button) => {
  button.addEventListener("click", () => {
    toggleComponentVisibility(button.dataset.componentChoice);
  });
});

document.addEventListener("pointerdown", (event) => {
  if (!searchStack || searchStack.contains(event.target)) {
    return;
  }

  closeSearchSuggestions();
});

document.addEventListener("click", (event) => {
  const link = event.target.closest("[data-recent-link]");
  if (!link || !(link instanceof HTMLAnchorElement)) {
    return;
  }

  addRecentEntry({
    title: (link.dataset.recentTitle || link.textContent || getHostLabel(link.href)).trim(),
    url: link.href,
    meta: link.dataset.recentMeta || getHostLabel(link.href),
    type: link.dataset.recentType || "link",
    providerType: link.dataset.recentProviderType || "link_click",
    badge: link.dataset.recentProviderType === "quick_link" ? "快捷" : "最近"
  });
});

wallpaperUpload.addEventListener("click", () => {
  wallpaperInput.click();
});

wallpaperReset.addEventListener("click", async () => {
  setWallpaperBusy(true);
  setWallpaperMessage("已恢复默认壁纸。");

  try {
    await setWallpaper("");
  } finally {
    setWallpaperBusy(false);
  }
});

wallpaperInput.addEventListener("change", async (event) => {
  const file = event.target.files && event.target.files[0];
  wallpaperInput.value = "";

  if (!file) {
    return;
  }

  if (!file.type.startsWith("image/")) {
    setWallpaperMessage("这不是图片文件，换一张照片试试。");
    return;
  }

  try {
    await openCropper(file);
  } catch (error) {
    console.warn("Wallpaper upload failed.", error);
    setWallpaperMessage(error.message || "壁纸上传失败，请换一张试试。");
  }
});

cropperCancel.addEventListener("click", () => {
  closeCropper();
  setWallpaperMessage("");
});

cropperZoom.addEventListener("input", () => {
  if (!cropState) {
    return;
  }

  cropState.zoom = Number(cropperZoom.value);
  clampCropOffsets();
  renderCropPreview();
});

function startCropDrag(clientX, clientY, pointerId = null) {
  if (!cropState) {
    return;
  }

  cropState.pointerId = pointerId;
  cropState.startX = clientX;
  cropState.startY = clientY;
  cropState.startOffsetX = cropState.offsetX;
  cropState.startOffsetY = cropState.offsetY;
  cropperSurface.classList.add("is-dragging");
}

function moveCropDrag(clientX, clientY, pointerId = null) {
  if (!cropState) {
    return;
  }

  if (cropState.pointerId !== null && pointerId !== null && cropState.pointerId !== pointerId) {
    return;
  }

  cropState.offsetX = cropState.startOffsetX + (clientX - cropState.startX);
  cropState.offsetY = cropState.startOffsetY + (clientY - cropState.startY);
  clampCropOffsets();
  renderCropPreview();
}

function endCropDrag(pointerId = null) {
  if (!cropState) {
    return;
  }

  if (cropState.pointerId !== null && pointerId !== null && cropState.pointerId !== pointerId) {
    return;
  }

  cropState.pointerId = null;
  cropperSurface.classList.remove("is-dragging");
}

cropperSurface.addEventListener("pointerdown", (event) => {
  startCropDrag(event.clientX, event.clientY, event.pointerId);
  if (typeof cropperSurface.setPointerCapture === "function") {
    cropperSurface.setPointerCapture(event.pointerId);
  }
});

cropperSurface.addEventListener("pointermove", (event) => {
  moveCropDrag(event.clientX, event.clientY, event.pointerId);
});

cropperSurface.addEventListener("pointerup", (event) => {
  endCropDrag(event.pointerId);
  if (typeof cropperSurface.hasPointerCapture === "function" && cropperSurface.hasPointerCapture(event.pointerId)) {
    cropperSurface.releasePointerCapture(event.pointerId);
  }
});

cropperSurface.addEventListener("pointercancel", (event) => {
  endCropDrag(event.pointerId);
});

cropperSurface.addEventListener("touchstart", (event) => {
  if (cropState && cropState.pointerId !== null) {
    return;
  }

  const touch = event.touches[0];
  if (!touch) {
    return;
  }

  event.preventDefault();
  startCropDrag(touch.clientX, touch.clientY);
}, { passive: false });

cropperSurface.addEventListener("touchmove", (event) => {
  if (cropState && cropState.pointerId !== null) {
    return;
  }

  const touch = event.touches[0];
  if (!touch) {
    return;
  }

  event.preventDefault();
  moveCropDrag(touch.clientX, touch.clientY);
}, { passive: false });

cropperSurface.addEventListener("touchend", () => {
  endCropDrag();
}, { passive: false });

cropperSurface.addEventListener("touchcancel", () => {
  endCropDrag();
}, { passive: false });

cropperApply.addEventListener("click", async () => {
  if (!cropState) {
    return;
  }

  setWallpaperBusy(true);
  setWallpaperMessage("正在生成壁纸...");
  cropperApply.disabled = true;
  cropperCancel.disabled = true;

  try {
    const croppedWallpaper = exportCroppedWallpaper();
    closeCropper();
    await setWallpaper(croppedWallpaper);
    setWallpaperMessage("自定义壁纸已更新，只保存在当前浏览器。");
  } catch (error) {
    console.warn("Wallpaper crop failed.", error);
    setWallpaperMessage(error.message || "壁纸裁切失败，请换一张试试。");
    cropperApply.disabled = false;
    cropperCancel.disabled = false;
  } finally {
    setWallpaperBusy(false);
  }
});

if (quickGrid) {
  quickGrid.addEventListener("click", (event) => {
    const addButton = event.target.closest("#quick-link-grid-add");
    if (!addButton) {
      return;
    }

    openSheet(tabsSheet);
    openQuickLinkForm();
  });
}

if (tabsGrid) {
  tabsGrid.addEventListener("click", (event) => {
    const addButton = event.target.closest("#quick-link-sheet-add");
    if (!addButton) {
      return;
    }

    openQuickLinkForm();
  });
}

if (quickLinkAdd) {
  quickLinkAdd.addEventListener("click", () => {
    openQuickLinkForm();
  });
}

if (quickLinkCancel) {
  quickLinkCancel.addEventListener("click", () => {
    closeQuickLinkForm();
  });
}

if (quickLinkForm) {
  quickLinkForm.addEventListener("submit", (event) => {
    event.preventDefault();

    try {
      saveQuickLink(normalizeQuickLinkInput());
    } catch (error) {
      if (quickLinkMeta) {
        quickLinkMeta.textContent = error.message || "保存快捷入口失败。";
      }
    }
  });
}

if (quickLinkManager) {
  quickLinkManager.addEventListener("click", (event) => {
    const button = event.target.closest("[data-shortcut-action]");
    if (!button) {
      return;
    }

    const index = Number(button.dataset.shortcutIndex);
    if (!Number.isInteger(index)) {
      return;
    }

    if (button.dataset.shortcutAction === "edit") {
      openQuickLinkForm(index);
      return;
    }

    if (button.dataset.shortcutAction === "delete") {
      removeQuickLink(index);
    }
  });
}

document.getElementById("nav-back").addEventListener("click", () => window.history.back());
document.getElementById("nav-forward").addEventListener("click", () => window.history.forward());
document.getElementById("nav-search").addEventListener("click", () => searchInput.focus());
document.getElementById("nav-tabs").addEventListener("click", () => openSheet(tabsSheet));
document.getElementById("nav-menu").addEventListener("click", () => openSheet(settingsSheet));
document.getElementById("chrome-tabs").addEventListener("click", () => openSheet(tabsSheet));
document.getElementById("chrome-settings").addEventListener("click", () => openSheet(settingsSheet));
if (desktopTabs) {
  desktopTabs.addEventListener("click", () => openSheet(tabsSheet));
}
if (desktopSettings) {
  desktopSettings.addEventListener("click", () => openSheet(settingsSheet));
}
if (desktopCustomize) {
  desktopCustomize.addEventListener("click", () => openSheet(settingsSheet));
}
if (parallaxEnable) {
  parallaxEnable.addEventListener("click", async () => {
    if (isDesktopLayout()) {
      parallaxState.deviceActive = false;
      resetParallaxBaseline();
      resetParallaxTarget();
      syncParallax();
      return;
    }

    if (state.reduceMotion) {
      stateStore.write("reduceMotion", false);
      applyState();
    }

    parallaxState.deviceActive = false;
    resetParallaxBaseline();
    resetParallaxTarget();
    await requestMotionPermission(true);
    syncParallax();
  });
}
sheetBackdrop.addEventListener("click", closeSheets);

motionToggle.addEventListener("change", () => {
  stateStore.write("reduceMotion", motionToggle.checked);
  applyState();
});

recentClear.addEventListener("click", () => {
  stateStore.clearRecent();
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    if (!cropper.hidden) {
      closeCropper();
      setWallpaperMessage("");
      return;
    }

    closeSheets();
  }
});

function handleViewportResize() {
  syncLayoutMode();
  syncViewportHeight();
  syncDesktopOverlayScrollbarMode();
  syncSheetOverlayScrollbarMode();
  syncCropLayout(true);
  syncLiquidGlass();
  syncParallax();
  scheduleMobileSafariGlassRefresh();
  scheduleMobileLiquidGlassPositionSync();

  if (!isDesktopLayout()) {
    closeSearchSuggestions();
  } else if (document.activeElement === searchInput) {
    refreshSearchSuggestions({ immediate: true });
  }

  if (mobileLiquidCaptureFrame) {
    cancelAnimationFrame(mobileLiquidCaptureFrame);
  }

  if (shouldUseMobileCodepenGlass()) {
    mobileLiquidCaptureFrame = requestAnimationFrame(() => {
      mobileLiquidCaptureFrame = 0;
      captureMobileLiquidSnapshot();
    });
  }
}

function handleMobileViewportShift() {
  scheduleMobileSafariGlassRefresh();
  scheduleMobileLiquidGlassPositionSync();
}

function shouldTrackMobileGlassMotionTarget(target) {
  return Boolean(
    target instanceof HTMLElement &&
    target.closest(".reveal, .glass-shell, .hero-copy, .hero-tools, .quick-grid, .page-shell")
  );
}

function handleMobileGlassMotionEvent(event) {
  if (!shouldTrackMobileGlassMotionTarget(event.target)) {
    return;
  }

  scheduleMobileSafariGlassRefresh();
  scheduleMobileLiquidGlassPositionSync();
}

window.addEventListener("resize", handleViewportResize);
window.addEventListener("scroll", handleMobileViewportShift, { passive: true });
window.addEventListener("orientationchange", () => {
  resetParallaxBaseline();
  resetParallaxTarget();
});

if (window.visualViewport) {
  window.visualViewport.addEventListener("resize", handleViewportResize);
  window.visualViewport.addEventListener("scroll", handleMobileViewportShift);
}

document.addEventListener("animationstart", handleMobileGlassMotionEvent, true);
document.addEventListener("animationend", handleMobileGlassMotionEvent, true);
document.addEventListener("animationcancel", handleMobileGlassMotionEvent, true);
document.addEventListener("transitionrun", handleMobileGlassMotionEvent, true);
document.addEventListener("transitionend", handleMobileGlassMotionEvent, true);
document.addEventListener("transitioncancel", handleMobileGlassMotionEvent, true);

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") {
    resetParallaxTarget();
    return;
  }

  syncParallax();
});

if (systemThemeQuery) {
  const handleSystemThemeChange = () => {
    if (state.themeMode === "system") {
      applyState();
    }
  };

  if (typeof systemThemeQuery.addEventListener === "function") {
    systemThemeQuery.addEventListener("change", handleSystemThemeChange);
  } else if (typeof systemThemeQuery.addListener === "function") {
    systemThemeQuery.addListener(handleSystemThemeChange);
  }
}

initDesktopOverlayScrollbar();
initSheetOverlayScrollbars();
handleViewportResize();
closeCropper();
applyState();
renderQuickLinks();
renderRecentEntries();

const wallpaperReady = restoreWallpaper();

if (document.readyState === "complete") {
  wallpaperReady.finally(initLiquidGlass);
} else {
  window.addEventListener("load", () => {
    wallpaperReady.finally(initLiquidGlass);
  }, { once: true });
}
