"use strict";

const { fetchRecentNews, getFreshnessScore } = require("./recent-news");

const MAX_QUERY_LENGTH = 96;
const MAX_ENGINE_SUGGESTIONS = 10;
const MAX_CONTENT_SUGGESTIONS = 4;
const MAX_RESULT_ITEMS = 10;
const REQUEST_TIMEOUT_MS = 1800;

const ENGINE_LABELS = {
  google: "Google",
  duck: "DuckDuckGo",
  bing: "Bing"
};

const PROVIDER_QUOTAS = {
  zero: 5,
  primary_engine: 8,
  secondary_engine: 4,
  fresh_content: 2,
  entity: 2,
  site: 2,
  content: 2,
  root: 1,
  spell: 1
};

const PROVIDER_DEMOTIONS = {
  zero: 0,
  primary_engine: 0,
  secondary_engine: 28,
  entity: 98,
  site: 12,
  content: 34,
  root: 56,
  spell: 18
};

const RANKER_FEATURE_WEIGHTS = {
  basePriority: 1,
  textMatchScore: 1,
  navigationScore: 1,
  sourceRankScore: 1,
  agreementScore: 1,
  freshnessScore: 1,
  providerDemotion: -1,
  typoPenalty: -1
};

const OMNIBOX_SITE_CATALOG = [
  {
    title: "Google",
    url: "https://www.google.com",
    aliases: ["google", "谷歌"],
    description: "搜索、图片、地图与常用 Google 服务入口",
    popularity: 96
  },
  {
    title: "YouTube",
    url: "https://www.youtube.com",
    aliases: ["youtube", "yt", "油管"],
    description: "视频、频道与创作者内容",
    popularity: 94
  },
  {
    title: "GitHub",
    url: "https://github.com",
    aliases: ["github", "git hub", "代码"],
    description: "代码仓库、Issues、Actions 与开发者协作",
    popularity: 90
  },
  {
    title: "ChatGPT",
    url: "https://chatgpt.com",
    aliases: ["chatgpt", "chat gpt", "gpt", "openai chat"],
    description: "AI 对话、写作、编程与多模态助手",
    popularity: 88
  },
  {
    title: "OpenAI",
    url: "https://openai.com",
    aliases: ["openai", "open ai", "gpt api", "openai api"],
    description: "OpenAI 产品、API、研究与文档入口",
    popularity: 84
  },
  {
    title: "Wikipedia",
    url: "https://www.wikipedia.org",
    aliases: ["wikipedia", "wiki", "维基百科", "百科"],
    description: "多语言百科内容与主题概览",
    popularity: 78
  },
  {
    title: "Bilibili",
    url: "https://www.bilibili.com",
    aliases: ["bilibili", "b站", "哔哩哔哩", "bili"],
    description: "视频、番剧、直播与中文社区内容",
    popularity: 76
  },
  {
    title: "Pixiv",
    url: "https://www.pixiv.net",
    aliases: ["pixiv", "p站", "插画"],
    description: "插画、漫画与创作者作品",
    popularity: 72
  }
];

const OMNIBOX_ENTITY_CATALOG = [
  {
    id: "entity:ai",
    title: "人工智能",
    value: "人工智能",
    aliases: ["ai", "人工智能", "机器学习", "大模型", "llm"],
    description: "模型、工具、论文与产业动态",
    typeLabel: "主题",
    popularity: 86
  },
  {
    id: "entity:iphone",
    title: "iPhone",
    value: "iPhone",
    aliases: ["iphone", "苹果手机", "ios", "iphone 17"],
    description: "设备、系统、配件与使用技巧",
    typeLabel: "实体",
    popularity: 82
  },
  {
    id: "entity:chrome",
    title: "Chrome Omnibox",
    value: "Chrome Omnibox",
    aliases: ["chrome", "omnibox", "地址栏", "搜索联想", "chrome 地址栏"],
    description: "多路召回、历史记录、站点直达与排序模型",
    typeLabel: "主题",
    popularity: 80
  },
  {
    id: "entity:vercel",
    title: "Vercel",
    value: "Vercel",
    aliases: ["vercel", "部署", "serverless", "edge functions"],
    description: "前端部署、Serverless Functions 与预览环境",
    typeLabel: "服务",
    popularity: 74
  },
  {
    id: "entity:javascript",
    title: "JavaScript",
    value: "JavaScript",
    aliases: ["javascript", "js", "前端", "nodejs", "node.js"],
    description: "浏览器脚本、Node.js、生态工具与工程实践",
    typeLabel: "技术",
    popularity: 78
  },
  {
    id: "entity:weather",
    title: "天气",
    value: "天气",
    aliases: ["天气", "weather", "气温", "下雨"],
    description: "当前位置或城市天气查询",
    typeLabel: "服务",
    popularity: 70
  }
];

const ZERO_INPUT_SUGGESTIONS = [
  {
    label: "Google",
    url: "https://www.google.com",
    badge: "常用",
    meta: "常用站点 · 搜索入口",
    priority: 850
  },
  {
    label: "YouTube",
    url: "https://www.youtube.com",
    badge: "常用",
    meta: "常用站点 · 视频",
    priority: 832
  },
  {
    label: "GitHub",
    url: "https://github.com",
    badge: "常用",
    meta: "常用站点 · 代码",
    priority: 810
  },
  {
    label: "ChatGPT",
    url: "https://chatgpt.com",
    badge: "常用",
    meta: "常用站点 · AI 助手",
    priority: 792
  }
];

function normalizeQuery(value) {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ").slice(0, MAX_QUERY_LENGTH) : "";
}

function unique(values) {
  return Array.from(new Set(values.filter(Boolean)));
}

function containsCjk(value) {
  return /[\u3400-\u9fff]/.test(value);
}

function decodeHtml(value) {
  return String(value || "")
    .replace(/&quot;/gi, "\"")
    .replace(/&#39;/gi, "'")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">");
}

function stripHtml(value) {
  return decodeHtml(value).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

function normalizeLoose(value) {
  return normalizeQuery(value)
    .toLocaleLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}\u3400-\u9fff]+/gu, " ")
    .trim();
}

function compactText(value) {
  return normalizeLoose(value).replace(/\s+/g, "");
}

function getEngineLabel(engine) {
  return ENGINE_LABELS[engine] || ENGINE_LABELS.google;
}

function getProviderIcon(provider) {
  return String(provider || "S").trim().charAt(0).toUpperCase() || "S";
}

function getHostLabel(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch (error) {
    return url;
  }
}

function isReadableSuggestionText(value, query) {
  const normalizedValue = normalizeQuery(value);
  if (!normalizedValue || normalizedValue.includes("\uFFFD")) {
    return false;
  }

  const normalizedQuery = normalizeQuery(query);
  if (containsCjk(normalizedQuery) && !containsCjk(normalizedValue)) {
    return false;
  }

  return true;
}

function collapseTrailingDoubleConsonant(value) {
  return /([bcdfghjklmnpqrstvwxyz])\1$/i.test(value) ? value.slice(0, -1) : value;
}

function stemEnglishToken(token) {
  const lower = token.toLowerCase();
  const suffixes = [
    "ization",
    "ations",
    "ation",
    "ments",
    "ment",
    "ingly",
    "lessly",
    "ness",
    "less",
    "able",
    "ible",
    "edly",
    "iest",
    "ies",
    "ing",
    "ers",
    "ied",
    "est",
    "er",
    "ed",
    "ly",
    "es",
    "s"
  ];

  if (lower.length <= 3) {
    return lower;
  }

  for (const suffix of suffixes) {
    if (!lower.endsWith(suffix) || lower.length - suffix.length < 3) {
      continue;
    }

    if (suffix === "ies" || suffix === "ied") {
      return `${lower.slice(0, -suffix.length)}y`;
    }

    if (suffix === "ers" || suffix === "s") {
      return lower.slice(0, -1);
    }

    const stem = lower.slice(0, -suffix.length);
    if (suffix === "es" && lower.endsWith("oes")) {
      return lower.slice(0, -1);
    }

    if (suffix === "ing" || suffix === "edly" || suffix === "ed" || suffix === "er" || suffix === "est") {
      return collapseTrailingDoubleConsonant(stem);
    }

    return stem;
  }

  return lower;
}

function buildQueryRoots(query) {
  const normalized = normalizeQuery(query);
  if (!normalized) {
    return [];
  }

  const roots = [normalized];
  const normalizedSpaced = normalized.replace(/\s+/g, " ").trim();
  const tokens = normalizedSpaced.split(" ").filter(Boolean);

  if (tokens.length) {
    const lastToken = tokens[tokens.length - 1];
    if (/^[a-z][a-z-]+$/i.test(lastToken)) {
      const head = tokens.slice(0, -1).join(" ");
      const stem = stemEnglishToken(lastToken);

      if (stem && stem !== lastToken.toLowerCase()) {
        roots.push(head ? `${head} ${stem}` : stem);
      }
    }
  }

  const compact = normalizedSpaced.replace(/\s+/g, "");
  if (containsCjk(compact) && compact.length >= 3) {
    roots.push(compact.slice(0, -1));
    if (compact.length >= 4) {
      roots.push(compact.slice(0, -2));
    }
  }

  return unique(roots).slice(0, 4);
}

async function fetchJson(url) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      headers: {
        accept: "application/json"
      },
      signal: controller.signal
    });

    if (!response.ok) {
      throw new Error(`Request failed with status ${response.status}`);
    }

    return await response.json();
  } finally {
    clearTimeout(timeoutId);
  }
}

async function fetchEngineSuggestions(engine, query) {
  const normalized = normalizeQuery(query);
  if (!normalized) {
    return [];
  }

  if (engine === "duck") {
    const payload = await fetchJson(`https://duckduckgo.com/ac/?q=${encodeURIComponent(normalized)}&kl=cn-zh`);
    return Array.isArray(payload)
      ? payload.map((entry) => (typeof entry === "string" ? entry : entry?.phrase)).filter((entry) => typeof entry === "string")
      : [];
  }

  if (engine === "bing") {
    const payload = await fetchJson(`https://api.bing.com/osjson.aspx?query=${encodeURIComponent(normalized)}&cc=cn&setlang=zh-Hans`);
    return Array.isArray(payload?.[1]) ? payload[1].filter((entry) => typeof entry === "string") : [];
  }

  const payload = await fetchJson(`https://suggestqueries.google.com/complete/search?client=firefox&hl=zh-CN&ie=UTF-8&oe=UTF-8&q=${encodeURIComponent(normalized)}`);
  return Array.isArray(payload?.[1]) ? payload[1].filter((entry) => typeof entry === "string") : [];
}

async function fetchWikipediaResults(query, locale) {
  const normalized = normalizeQuery(query);
  if (!normalized) {
    return [];
  }

  const payload = await fetchJson(
    `https://${locale}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(normalized)}&utf8=1&format=json&srlimit=${MAX_CONTENT_SUGGESTIONS}`
  );
  const results = Array.isArray(payload?.query?.search) ? payload.query.search : [];

  return results.map((entry) => ({
    title: stripHtml(entry.title),
    description: stripHtml(entry.snippet),
    url: entry.pageid
      ? `https://${locale}.wikipedia.org/?curid=${entry.pageid}`
      : `https://${locale}.wikipedia.org/wiki/${encodeURIComponent(stripHtml(entry.title).replace(/\s+/g, "_"))}`
  }));
}

function createSearchSuggestionItems(values, { provider, query, badge, priority, providerType }) {
  const normalizedQuery = normalizeQuery(query).toLowerCase();
  const providerLabel = getEngineLabel(provider);

  return unique(values)
    .filter((value) => isReadableSuggestionText(value, query))
    .slice(0, MAX_ENGINE_SUGGESTIONS)
    .map((value, index) => {
      const normalizedValue = normalizeQuery(value);
      const lowerValue = normalizedValue.toLowerCase();
      const exact = lowerValue === normalizedQuery;
      const prefix = lowerValue.startsWith(normalizedQuery);

      return {
        label: normalizedValue,
        value: normalizedValue,
        action: "search",
        badge,
        icon: getProviderIcon(providerLabel),
        meta: `${providerLabel} · ${badge}`,
        provider: providerLabel,
        providerType,
        sourceRank: index + 1,
        rankSource: badge === "词根" ? "root" : "engine",
        priority: priority + (exact ? 90 : prefix ? 42 : 0),
        matchText: normalizedValue
      };
    });
}

function createRootFallbackItems(roots, engine) {
  const engineLabel = getEngineLabel(engine);

  return roots.slice(1).map((root, index) => ({
    label: root,
    value: root,
    action: "search",
    badge: "词根",
    icon: getProviderIcon(engineLabel),
    meta: `${engineLabel} · 词根扩展`,
    provider: engineLabel,
    providerType: "root",
    priority: 690 - index * 18,
    matchText: root
  }));
}

function createContentSuggestionItems(entries, { query, badge, priority }) {
  const normalizedQuery = normalizeQuery(query).toLowerCase();

  return entries
    .filter((entry) => entry && entry.title && entry.url)
    .slice(0, MAX_CONTENT_SUGGESTIONS)
    .map((entry) => {
      const lowerTitle = entry.title.toLowerCase();
      const exact = lowerTitle === normalizedQuery;
      const prefix = lowerTitle.startsWith(normalizedQuery);
      const description = entry.description || "互联网内容结果";

      return {
        label: entry.title,
        value: entry.title,
        url: entry.url,
        action: "navigate",
        badge,
        icon: "W",
        meta: `Wikipedia · ${description}`,
        provider: "Wikipedia",
        providerType: "content",
        title: entry.title,
        description,
        recentMeta: "互联网内容",
        recentType: "link",
        priority: priority + (exact ? 70 : prefix ? 30 : 0),
        matchText: `${entry.title} ${description}`
      };
    });
}

function scoreCatalogEntry(entry, query) {
  const normalizedQuery = normalizeLoose(query);
  const compactQuery = compactText(query);
  if (!normalizedQuery || !compactQuery) {
    return {
      score: 0,
      matchType: "zero"
    };
  }

  const fields = unique([
    entry.title,
    entry.value,
    entry.url ? getHostLabel(entry.url) : "",
    ...(Array.isArray(entry.aliases) ? entry.aliases : [])
  ]);

  for (const field of fields) {
    const normalizedField = normalizeLoose(field);
    const compactField = compactText(field);

    if (!normalizedField || !compactField) {
      continue;
    }

    if (normalizedField === normalizedQuery || compactField === compactQuery) {
      return {
        score: 185,
        matchType: "exact"
      };
    }

    if (normalizedField.startsWith(normalizedQuery) || compactField.startsWith(compactQuery)) {
      return {
        score: 132,
        matchType: "prefix"
      };
    }

    if (normalizedField.includes(normalizedQuery) || compactField.includes(compactQuery)) {
      return {
        score: 74,
        matchType: "substring"
      };
    }
  }

  return {
    score: 0,
    matchType: "none"
  };
}

function getEditDistanceWithinLimit(left, right, limit) {
  if (!left || !right || Math.abs(left.length - right.length) > limit) {
    return limit + 1;
  }

  let previous = Array.from({ length: right.length + 1 }, (_, index) => index);

  for (let leftIndex = 1; leftIndex <= left.length; leftIndex += 1) {
    const current = [leftIndex];
    let rowMin = current[0];

    for (let rightIndex = 1; rightIndex <= right.length; rightIndex += 1) {
      const cost = left[leftIndex - 1] === right[rightIndex - 1] ? 0 : 1;
      const value = Math.min(
        previous[rightIndex] + 1,
        current[rightIndex - 1] + 1,
        previous[rightIndex - 1] + cost
      );
      current[rightIndex] = value;
      rowMin = Math.min(rowMin, value);
    }

    if (rowMin > limit) {
      return limit + 1;
    }

    previous = current;
  }

  return previous[right.length];
}

function createSiteSuggestionItems(query) {
  const normalizedQuery = normalizeQuery(query);
  if (!normalizedQuery) {
    return [];
  }

  return OMNIBOX_SITE_CATALOG
    .map((site) => {
      const match = scoreCatalogEntry(site, normalizedQuery);
      if (match.score <= 0) {
        return null;
      }

      return {
        label: site.title,
        value: site.title,
        url: site.url,
        action: "navigate",
        badge: "站点",
        icon: getProviderIcon(site.title),
        meta: `${getHostLabel(site.url)} · ${site.description}`,
        provider: "站点索引",
        providerType: "site",
        title: site.title,
        description: site.description,
        aliases: site.aliases,
        recentMeta: getHostLabel(site.url),
        recentType: "link",
        priority: 790 + Math.round(site.popularity * 0.52) + match.score,
        matchType: match.matchType,
        matchText: `${site.title} ${site.url} ${site.description} ${(site.aliases || []).join(" ")}`
      };
    })
    .filter(Boolean);
}

function createEntitySuggestionItems(query) {
  const normalizedQuery = normalizeQuery(query);
  if (!normalizedQuery) {
    return [];
  }

  return OMNIBOX_ENTITY_CATALOG
    .map((entity) => {
      const match = scoreCatalogEntry(entity, normalizedQuery);
      if (match.score <= 0) {
        return null;
      }

      return {
        label: entity.title,
        value: entity.value || entity.title,
        action: "search",
        badge: entity.typeLabel || "实体",
        icon: "E",
        meta: `${entity.typeLabel || "实体"} · ${entity.description}`,
        provider: "实体索引",
        providerType: "entity",
        entityId: entity.id,
        description: entity.description,
        aliases: entity.aliases,
        priority: 805 + Math.round(entity.popularity * 0.48) + match.score,
        matchType: match.matchType,
        matchText: `${entity.title} ${entity.value || ""} ${entity.description} ${(entity.aliases || []).join(" ")}`
      };
    })
    .filter(Boolean);
}

function createSpellingSuggestionItems(query) {
  const normalizedQuery = compactText(query);
  if (normalizedQuery.length < 4 || containsCjk(query)) {
    return [];
  }

  const candidates = [...OMNIBOX_SITE_CATALOG, ...OMNIBOX_ENTITY_CATALOG]
    .flatMap((entry) => unique([entry.title, entry.value, ...(entry.aliases || [])]).map((alias) => ({ entry, alias })));

  const best = candidates.reduce((currentBest, candidate) => {
    const normalizedAlias = compactText(candidate.alias);
    if (
      !normalizedAlias ||
      normalizedAlias === normalizedQuery ||
      Math.abs(normalizedAlias.length - normalizedQuery.length) > 2
    ) {
      return currentBest;
    }

    const distance = getEditDistanceWithinLimit(normalizedQuery, normalizedAlias, 2);
    if (distance > 2) {
      return currentBest;
    }

    const score = 760 - distance * 58 + Math.round((candidate.entry.popularity || 60) * 0.35);
    if (!currentBest || score > currentBest.score) {
      return {
        ...candidate,
        distance,
        score
      };
    }

    return currentBest;
  }, null);

  if (!best) {
    return [];
  }

  const isSite = Boolean(best.entry.url);
  const label = best.entry.title || best.alias;

  return [{
    label,
    value: best.entry.value || label,
    url: isSite ? best.entry.url : "",
    action: isSite ? "navigate" : "search",
    badge: "拼写",
    icon: isSite ? getProviderIcon(label) : "E",
    meta: `可能是 ${label} · ${best.entry.description || "拼写容错"}`,
    provider: "拼写容错",
    providerType: "spell",
    title: label,
    description: best.entry.description || "",
    recentMeta: isSite ? getHostLabel(best.entry.url) : "",
    recentType: isSite ? "link" : "search",
    priority: best.score,
    typoDistance: best.distance,
    matchText: `${label} ${best.alias} ${best.entry.description || ""}`
  }];
}

function createZeroSuggestionItems() {
  return ZERO_INPUT_SUGGESTIONS.map((entry, index) => ({
    label: entry.label,
    value: entry.label,
    url: entry.url,
    action: "navigate",
    badge: entry.badge,
    icon: getProviderIcon(entry.label),
    meta: entry.meta,
    provider: "零输入",
    providerType: "zero",
    title: entry.label,
    recentMeta: getHostLabel(entry.url),
    recentType: "link",
    priority: entry.priority - index * 10,
    matchText: `${entry.label} ${entry.url} ${entry.meta}`
  }));
}

function getTextMatchScore(item, query) {
  const normalizedQuery = normalizeLoose(query);
  const compactQuery = compactText(query);
  if (!normalizedQuery || !compactQuery) {
    return 0;
  }

  const fields = unique([
    item.label,
    item.value,
    item.url ? getHostLabel(item.url) : "",
    item.description,
    item.matchText,
    ...(Array.isArray(item.aliases) ? item.aliases : [])
  ]);

  let bestScore = 0;
  for (const field of fields) {
    const normalizedField = normalizeLoose(field);
    const compactField = compactText(field);

    if (!normalizedField || !compactField) {
      continue;
    }

    if (normalizedField === normalizedQuery || compactField === compactQuery) {
      bestScore = Math.max(bestScore, 230);
      continue;
    }

    if (normalizedField.startsWith(normalizedQuery) || compactField.startsWith(compactQuery)) {
      bestScore = Math.max(bestScore, 154);
      continue;
    }

    if (normalizedField.includes(normalizedQuery) || compactField.includes(compactQuery)) {
      bestScore = Math.max(bestScore, 86);
    }
  }

  return bestScore;
}

function normalizeCanonicalUrl(url) {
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

function getSuggestionCanonicalKey(item) {
  if (item.entityId) {
    return `entity:${item.entityId}`;
  }

  if (item.url) {
    return `url:${normalizeCanonicalUrl(item.url)}`;
  }

  return `${item.action || "search"}:${normalizeLoose(item.value || item.label)}`;
}

function rankSuggestionItem(item, query, index) {
  const providerType = item.providerType || "primary_engine";
  const features = createRankerFeatureVector(item, query, providerType);
  const relevance = scoreRankerFeatures(features);

  return {
    ...item,
    providerType,
    relevance,
    priority: relevance,
    _features: features,
    _index: index
  };
}

function createRankerFeatureVector(item, query, providerType) {
  return {
    basePriority: Number(item.priority) || 0,
    textMatchScore: getTextMatchScore(item, query),
    navigationScore: item.action === "navigate" ? 10 : 0,
    sourceRankScore: item.rankSource === "engine" && Number.isInteger(item.sourceRank) && item.sourceRank > 0
      ? Math.max(0, 154 - item.sourceRank * 14) : 0,
    agreementScore: Math.max(0, Math.min(2, (item.engineSources?.length || 0) - 1)) * 50,
    freshnessScore: item.providerType === "fresh_content" ? getFreshnessScore(item.publishedAt) : 0,
    providerDemotion: PROVIDER_DEMOTIONS[providerType] || 0,
    typoPenalty: Number(item.typoDistance || 0) * 26
  };
}

function scoreRankerFeatures(features) {
  return Math.round(Object.entries(RANKER_FEATURE_WEIGHTS).reduce((score, [featureName, weight]) => (
    score + (Number(features[featureName]) || 0) * weight
  ), 0));
}

function rankAndCullSuggestions(items, query, { debug = false } = {}) {
  const bestByKey = new Map();
  const enginesByKey = new Map();

  items.forEach((item) => {
    if (item?.rankSource !== "engine" || !item.provider) {
      return;
    }
    const key = getSuggestionCanonicalKey(item);
    const sources = enginesByKey.get(key) || new Set();
    sources.add(item.provider);
    enginesByKey.set(key, sources);
  });

  items.forEach((item, index) => {
    if (!item || !item.label || !item.action) {
      return;
    }

    const ranked = rankSuggestionItem({
      ...item,
      engineSources: Array.from(enginesByKey.get(getSuggestionCanonicalKey(item)) || [])
    }, query, index);
    const key = getSuggestionCanonicalKey(ranked);
    const previous = bestByKey.get(key);

    if (!previous || ranked.relevance > previous.relevance) {
      bestByKey.set(key, {
        ...ranked,
        key
      });
    }
  });

  const providerCounts = {};
  const results = [];
  const rankedItems = Array.from(bestByKey.values()).sort((left, right) => (
    right.relevance - left.relevance ||
    left._index - right._index
  ));

  rankedItems.forEach((item) => {
    const providerType = item.providerType || "primary_engine";
    const quota = PROVIDER_QUOTAS[providerType] || MAX_RESULT_ITEMS;
    const count = providerCounts[providerType] || 0;

    if (count >= quota) {
      return;
    }

    providerCounts[providerType] = count + 1;
    const {
      _index,
      _features,
      aliases,
      matchText,
      ...publicItem
    } = item;

    results.push(debug ? { ...publicItem, debugFeatures: _features, debugScore: item.relevance } : publicItem);
  });

  return results.slice(0, MAX_RESULT_ITEMS);
}

function buildSuggestionStats(suggestions, roots) {
  const providerCounts = suggestions.reduce((counts, item) => {
    const providerType = item.providerType || "primary_engine";
    counts[providerType] = (counts[providerType] || 0) + 1;
    return counts;
  }, {});

  return {
    searchCount: suggestions.filter((item) => item.action === "search").length,
    contentCount: suggestions.filter((item) => item.providerType === "content" || item.providerType === "fresh_content").length,
    freshCount: suggestions.filter((item) => item.providerType === "fresh_content").length,
    entityCount: suggestions.filter((item) => item.providerType === "entity").length,
    siteCount: suggestions.filter((item) => item.providerType === "site" || item.providerType === "zero").length,
    spellCount: suggestions.filter((item) => item.providerType === "spell").length,
    zeroCount: suggestions.filter((item) => item.providerType === "zero").length,
    rootCount: roots.length,
    providerCounts,
    model: "omnibox-freshness-ranker-v3"
  };
}

async function getRemoteSuggestions({ query, engine = "google", locale = "zh-CN", debug = false }) {
  const normalizedQuery = normalizeQuery(query);
  const roots = buildQueryRoots(normalizedQuery);
  const safeEngine = ENGINE_LABELS[engine] ? engine : "google";

  if (!normalizedQuery) {
    const suggestions = rankAndCullSuggestions(createZeroSuggestionItems(), "", { debug });

    return {
      query: "",
      roots: [],
      suggestions,
      stats: buildSuggestionStats(suggestions, [])
    };
  }

  const primaryLocale = containsCjk(normalizedQuery) || locale.toLowerCase().startsWith("zh") ? "zh" : "en";
  const secondaryLocale = primaryLocale === "zh" ? "en" : "zh";
  const searchTasks = [
    fetchEngineSuggestions(safeEngine, roots[0]).then((values) => createSearchSuggestionItems(values, {
      provider: safeEngine,
      query: roots[0],
      badge: "联网",
      priority: 840,
      providerType: "primary_engine"
    }))
  ];

  const secondaryEngine = safeEngine === "bing" ? "google" : "bing";
  searchTasks.push(
    fetchEngineSuggestions(secondaryEngine, roots[0]).then((values) => createSearchSuggestionItems(values, {
      provider: secondaryEngine,
      query: roots[0],
      badge: "扩展",
      priority: 810,
      providerType: "secondary_engine"
    }))
  );

  const contentTasks = [
    fetchRecentNews(normalizedQuery, locale),
    fetchWikipediaResults(roots[0], primaryLocale).then((entries) => createContentSuggestionItems(entries, {
      query: roots[0],
      badge: "内容",
      priority: 720
    })),
    fetchWikipediaResults(roots[0], secondaryLocale).then((entries) => createContentSuggestionItems(entries, {
      query: roots[0],
      badge: "内容",
      priority: 650
    }))
  ];

  if (roots[1] && roots[1] !== roots[0]) {
    searchTasks.push(
      fetchEngineSuggestions(safeEngine, roots[1]).then((values) => createSearchSuggestionItems(values, {
        provider: safeEngine,
        query: roots[0],
        badge: "词根",
        priority: 790,
        providerType: "primary_engine"
      }))
    );

    contentTasks.push(
      fetchWikipediaResults(roots[1], primaryLocale).then((entries) => createContentSuggestionItems(entries, {
        query: roots[0],
        badge: "词根",
        priority: 680
      }))
    );
  }

  const settled = await Promise.allSettled([...searchTasks, ...contentTasks]);
  const merged = [
    ...createSiteSuggestionItems(normalizedQuery),
    ...createEntitySuggestionItems(normalizedQuery),
    ...createSpellingSuggestionItems(normalizedQuery),
    ...createRootFallbackItems(roots, safeEngine)
  ];

  settled.forEach((result) => {
    if (result.status === "fulfilled" && Array.isArray(result.value)) {
      merged.push(...result.value);
      return;
    }

    if (result.status === "rejected") {
      if (result.reason?.name === "AbortError" || result.reason?.name === "TimeoutError") {
        return;
      }

      console.warn("Suggest provider failed.", result.reason);
    }
  });

  const suggestions = rankAndCullSuggestions(merged, normalizedQuery, { debug });

  return {
    query: normalizedQuery,
    roots,
    suggestions,
    stats: buildSuggestionStats(suggestions, roots)
  };
}

module.exports = {
  buildQueryRoots,
  getRemoteSuggestions,
  normalizeQuery,
  rankAndCullSuggestions
};
