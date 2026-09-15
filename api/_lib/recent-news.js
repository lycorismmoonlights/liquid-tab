"use strict";

const { XMLParser, XMLValidator } = require("fast-xml-parser");

const MAX_AGE_MS = 7 * 86400000;
const NEWS_SOURCE_HOSTS = [
  "reuters.com", "apnews.com", "bbc.com", "bbc.co.uk", "bloomberg.com",
  "theguardian.com", "nytimes.com", "ft.com", "wsj.com", "cnn.com",
  "theverge.com", "techcrunch.com", "arstechnica.com", "wired.com",
  "engadget.com", "9to5mac.com", "macrumors.com", "ign.com",
  "36kr.com", "ithome.com", "ithome.com.tw", "ifanr.com", "sspai.com",
  "thepaper.cn", "xinhuanet.com", "news.cn", "people.com.cn", "cctv.com",
  "chinanews.com.cn", "chinanews.com", "yicai.com", "caixin.com",
  "cna.com.tw", "pts.org.tw", "rthk.hk", "scmp.com",
  "github.blog", "blog.google", "apple.com", "microsoft.com", "openai.com"
];

function isKnownNewsSource(value) {
  try {
    const url = new URL(value);
    return /^https?:$/.test(url.protocol) && NEWS_SOURCE_HOSTS.some((host) => (
      url.hostname === host || url.hostname.endsWith(`.${host}`)
    ));
  } catch {
    return false;
  }
}

const parser = new XMLParser({
  ignoreAttributes: false,
  parseTagValue: false,
  trimValues: true,
  processEntities: true,
  isArray: (name) => name === "item"
});

function normalizeText(value) {
  return typeof value === "string" ? value.normalize("NFKC").toLowerCase().replace(/\s+/g, " ").trim() : "";
}

function matchesQuery(title, query) {
  const text = normalizeText(title);
  const tokens = normalizeText(query).match(/[\p{L}\p{N}]+/gu) || [];
  return tokens.length > 0 && tokens.every((token) => (
    /[\u3400-\u9fff]/.test(token)
      ? text.replace(/\s+/g, "").includes(token)
      : new RegExp(`(?:^|[^\\p{L}\\p{N}])${token}(?=$|[^\\p{L}]|[0-9])`, "u").test(text)
  ));
}

function getFreshnessScore(publishedAt, now = Date.now()) {
  const timestamp = Date.parse(publishedAt || "");
  const age = now - timestamp;
  if (!Number.isFinite(age) || age < -300000 || age > MAX_AGE_MS) {
    return 0;
  }
  return Math.round(420 * Math.pow(0.5, Math.max(0, age) / (2 * 86400000)));
}

function parseRecentNews(xml, query, now = Date.now()) {
  if (xml.length > 1000000 || XMLValidator.validate(xml) !== true) {
    return [];
  }
  const entries = parser.parse(xml)?.rss?.channel?.item;
  if (!Array.isArray(entries)) {
    return [];
  }

  const seen = new Set();
  return entries.slice(0, 100).flatMap((entry) => {
    if (!isKnownNewsSource(entry.source?.["@_url"])) {
      return [];
    }
    const source = typeof entry.source?.["#text"] === "string" ? entry.source["#text"].trim() : "Google News";
    let title = typeof entry.title === "string" ? entry.title.trim() : "";
    if (title.endsWith(` - ${source}`)) {
      title = title.slice(0, -source.length - 3);
    }
    if (!title || !matchesQuery(title, query) || !getFreshnessScore(entry.pubDate, now)) {
      return [];
    }
    let url;
    try {
      url = new URL(entry.link);
    } catch {
      return [];
    }
    if (url.protocol !== "https:" || url.hostname !== "news.google.com") {
      return [];
    }
    const key = normalizeText(title);
    if (seen.has(key)) {
      return [];
    }
    seen.add(key);
    const publishedAt = new Date(entry.pubDate).toISOString();
    return [{
      label: title,
      value: title,
      title,
      url: url.href,
      action: "navigate",
      badge: "近期",
      icon: source.charAt(0),
      meta: `${source} · ${publishedAt.slice(0, 10)}`,
      provider: source,
      providerType: "fresh_content",
      publishedAt,
      priority: 870,
      recentMeta: source,
      recentType: "link"
    }];
  }).sort((left, right) => Date.parse(right.publishedAt) - Date.parse(left.publishedAt)).slice(0, 4);
}

async function fetchRecentNews(query, locale = "zh-CN") {
  if (query.length < 2 || /^(?:https?:\/\/|www\.)/i.test(query) || /^[^\s]+\.[a-z]{2,}(?:\/|$)/i.test(query)) {
    return [];
  }
  const chinese = /[\u3400-\u9fff]/.test(query) || locale.toLowerCase().startsWith("zh");
  const traditional = /^zh-(?:TW|HK|Hant)/i.test(locale);
  const region = chinese ? (traditional ? "TW" : "CN") : "US";
  const language = chinese ? (traditional ? "zh-TW" : "zh-CN") : "en-US";
  const edition = chinese ? (traditional ? "TW:zh-Hant" : "CN:zh-Hans") : "US:en";
  const url = new URL("https://news.google.com/rss/search");
  url.search = new URLSearchParams({
    q: `"${query.replace(/"/g, " ")}" when:7d`,
    hl: language,
    gl: region,
    ceid: edition
  }).toString();
  const response = await fetch(url, { signal: AbortSignal.timeout(2200) });
  if (!response.ok) {
    throw new Error(`News provider returned ${response.status}`);
  }
  return parseRecentNews(await response.text(), query);
}

module.exports = { fetchRecentNews, getFreshnessScore, parseRecentNews };
