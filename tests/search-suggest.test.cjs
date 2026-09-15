"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const { getRemoteSuggestions, rankAndCullSuggestions } = require("../api/_lib/search-suggest");
const { parseRecentNews, getFreshnessScore } = require("../api/_lib/recent-news");
const handler = require("../api/suggest");

const now = Date.parse("2026-09-14T12:00:00Z");
const ago = (hours) => new Date(now - hours * 3600000).toISOString();
const rss = (entries) => `<rss><channel>${entries.map(([title, date, link = "https://news.google.com/rss/articles/abc"]) => (
  `<item><title>${title}</title><pubDate>${date}</pubDate><link>${link}</link><source url="https://www.bbc.com">Publisher</source></item>`
)).join("")}</channel></rss>`;
const candidate = (label, extra = {}) => ({
  label, value: label, action: "search", provider: "Google", providerType: "primary_engine",
  priority: 840, rankSource: "engine", sourceRank: 1, ...extra
});

function loadFrontend() {
  const source = fs.readFileSync(require.resolve("../script.js"), "utf8");
  const context = vm.createContext({
    state: { engine: "google", suggestDebug: true, history: [], recent: [], quickLinks: [] },
    MAX_SEARCH_SUGGESTIONS: 10, MAX_LOCAL_SEARCH_SUGGESTIONS: 8,
    DEFAULT_QUICK_LINKS: [], URL, navigator: { language: "zh-CN" },
    looksLikeUrl: (value) => /^https?:\/\//.test(value), normalizeUrl: (value) => value
  });
  vm.runInContext(source.slice(source.indexOf("function getHostLabel("), source.indexOf("function setSearchInputExpanded(")), context);
  return context;
}

test("engine order survives both rankers, even when the leading label is longer", () => {
  const remote = rankAndCullSuggestions([
    candidate("iphone 18 pro max"), candidate("iphone 16", { sourceRank: 2 })
  ], "iphone", { debug: true });
  assert.equal(remote[0].label, "iphone 18 pro max");
  assert.equal(remote[0].debugFeatures.sourceRankScore, 140);
  const frontend = loadFrontend();
  const items = frontend.buildSearchSuggestionItems("iphone", remote);
  assert.equal(items[0].providerType, "typed_search");
  assert.equal(items[1].label, remote[0].label);
  assert.equal(items[1].debugScore, remote[0].relevance);
  assert.equal(frontend.getHistorySignalFeatures(remote[0]).frequencyScore, 0);
});

test("independent engine agreement boosts a candidate; repeated root calls do not", () => {
  const result = rankAndCullSuggestions([
    candidate("iphone comparison"),
    candidate("iphone release", { sourceRank: 2 }),
    candidate("iphone release", { provider: "Bing", providerType: "secondary_engine", sourceRank: 3 }),
    candidate("iphone comparison", { rankSource: "root" })
  ], "iphone", { debug: true });
  assert.equal(result[0].label, "iphone release");
  assert.equal(result[0].engineSources.length, 2);
  assert.equal(result[0].debugFeatures.agreementScore, 50);
  assert.equal(result[1].debugFeatures.agreementScore, 0);
});

test("news requires a matching title and a valid source date within seven days", () => {
  const items = parseRecentNews(rss([
    ["iPhone launch - Publisher", ago(2)],
    ["iPhone archive", ago(200)],
    ["iPhone future", ago(-24)],
    ["iPhone missing date", "invalid"],
    ["Football final", ago(1)],
    ["iPhone invalid URL", ago(1), "javascript:alert(1)"]
  ]), "iphone", now);
  assert.equal(items.length, 1);
  assert.equal(items[0].label, "iPhone launch");
  assert.equal(items[0].publishedAt, ago(2));
  assert.equal(parseRecentNews(rss([["Train update", ago(1)]]), "ai", now).length, 0);
  assert.deepEqual(parseRecentNews("<html>Bad Gateway</html>", "iphone", now), []);
  const untrusted = rss([["iPhone promo", ago(1)]]).replace("www.bbc.com", "bbc.com.example.com");
  assert.equal(parseRecentNews(untrusted, "iphone", now).length, 0);
});

test("the newest news items are considered even if the feed lists older ones first", () => {
  const entries = Array.from({ length: 40 }, (_, i) => [`iPhone story ${i}`, ago(80 - i)]);
  entries.push(["iPhone newest &amp; current", ago(1)]);
  const items = parseRecentNews(rss(entries), "iphone", now);
  assert.equal(items[0].label, "iPhone newest & current");
  assert.equal(items.length, 4);
});

test("freshness decays from publication time, not the request time or title year", () => {
  assert.ok(getFreshnessScore(ago(1), now) > getFreshnessScore(ago(48), now));
  assert.ok(getFreshnessScore(ago(48), now) > getFreshnessScore(ago(144), now));
  assert.equal(getFreshnessScore(ago(200), now), 0);
  assert.equal(getFreshnessScore(ago(-24), now), 0);
  assert.equal(getFreshnessScore(undefined, now), 0);
  const recent = new Date(Date.now() - 3600000).toISOString();
  const older = new Date(Date.now() - 6 * 86400000).toISOString();
  const result = rankAndCullSuggestions([
    candidate("iphone older", { providerType: "fresh_content", rankSource: undefined, publishedAt: older }),
    candidate("iphone recent announcement", { providerType: "fresh_content", rankSource: undefined, publishedAt: recent })
  ], "iphone");
  assert.equal(result[0].label, "iphone recent announcement");
});

test("current real candidates displace templates; the original-query action remains", () => {
  const frontend = loadFrontend();
  const remote = rankAndCullSuggestions(Array.from({ length: 6 }, (_, i) => (
    candidate(`iphone release ${i}`, { sourceRank: i + 1 })
  )), "iphone");
  const items = frontend.buildSearchSuggestionItems("iphone", remote);
  assert.equal(items.filter((item) => item.providerType === "query_template").length, 0);
  const exact = frontend.buildSearchSuggestionItems("iphone", [candidate("iphone", { relevance: 9999 })]);
  assert.equal(exact[0].providerType, "typed_search");
  assert.equal(exact.filter((item) => item.value === "iphone").length, 1);
  assert.equal(frontend.buildSearchSuggestionItems("https://example.com")[0].providerType, "direct");
});

test("old frequent history decays, while recent activity still contributes", () => {
  const frontend = loadFrontend();
  const stale = frontend.getHistorySignalFeatures({ visitCount: 999, lastVisitedAt: Date.now() - 90 * 86400000 });
  const recent = frontend.getHistorySignalFeatures({ visitCount: 3, lastVisitedAt: Date.now() - 3600000 });
  assert.ok(recent.frequencyScore > stale.frequencyScore);
});

test("API integration retains Chinese UTF-8, uses both engines and merges fresh results", async (t) => {
  const requests = [];
  t.mock.method(global, "fetch", async (url) => {
    url = new URL(url);
    requests.push(url);
    if (url.hostname === "news.google.com") {
      return new Response(rss([["黑寡妇 新报道", new Date().toISOString()]]));
    }
    if (url.hostname.includes("wikipedia")) return Response.json({ query: { search: [] } });
    if (url.searchParams.get("q") === "黑寡") return Response.json(["黑寡", []]);
    return Response.json(["黑寡妇", ["黑寡妇 新片消息", "黑寡妇电影", "黑寡妇演员"]]);
  });
  const payload = await getRemoteSuggestions({ query: "黑寡妇", debug: true });
  assert.equal(payload.stats.model, "omnibox-freshness-ranker-v3");
  assert.ok(payload.suggestions.some((item) => item.providerType === "fresh_content"));
  assert.equal(payload.suggestions.find((item) => item.label === "黑寡妇 新片消息").engineSources.length, 2);
  const google = requests.find((url) => url.hostname.includes("suggestqueries"));
  assert.equal(google.searchParams.get("oe"), "UTF-8");
  assert.equal(google.searchParams.get("ie"), "UTF-8");
  requests.length = 0;
  await getRemoteSuggestions({ query: "iphone", engine: "bing" });
  assert.ok(requests.some((url) => url.hostname.includes("suggestqueries")));
});

test("provider outages preserve local search, and the API uses a short freshness cache", async (t) => {
  t.mock.method(global, "fetch", async () => { throw new DOMException("timeout", "AbortError"); });
  const payload = await getRemoteSuggestions({ query: "黑寡妇" });
  const items = loadFrontend().buildSearchSuggestionItems("黑寡妇", payload.suggestions);
  assert.equal(items[0].value, "黑寡妇");
  assert.ok(items.length > 0 && items.length <= 5);
  const headers = {};
  const response = { setHeader: (key, value) => { headers[key] = value; }, end() {} };
  await handler({ method: "GET", query: { q: "" } }, response);
  assert.match(headers["Cache-Control"], /s-maxage=60/);
  await handler({ method: "POST" }, response);
  assert.equal(headers["Cache-Control"], "no-store");
});
