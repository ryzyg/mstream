export const DOMESTIC_STATIONS = [
{ key: "360", name: "360资源"},
{ key: "ruyi", name: "如意资源"},
{ key: "modu", name: "魔都资源"},
{ key: "jingyu", name: "鲸鱼资源"},
{ key: "ikun", name: "iKun资源"},
{ key: "hongniu", name: "红牛资源"},
{ key: "liangzi", name: "量子资源"},
];

const HLS_CDN_URLS = [
"https://cdn.bootcdn.net/ajax/libs/hls.js/1.5.18/hls.min.js",
"https://cdn.jsdelivr.net/npm/hls.js@1.5.18/dist/hls.min.js",
"https://cdnjs.cloudflare.com/ajax/libs/hls.js/1.5.18/hls.min.js",
];

let hlsLoadPromise = null;

export const normalizeTitle = (value = "") =>
String(value)
.toLowerCase()
.replace(/[\s\-_:：·・.,，。!！?？'"“”‘’()（）[\]《》<>]/g, "");

export const parsePlayableEpisodes = (item) => {
const sourceIds = String(item?.vod_play_from || "").split("$$$");
const groups = String(item?.vod_play_url || "").split("$$$");

const parsedGroups = groups
.map((group, groupIndex) => {
const episodes = group
.split("#")
.map((part) => {
const separatorIndex = part.indexOf("$");
if (separatorIndex < 0) return null;
const name = part.slice(0, separatorIndex).trim();
const url = part.slice(separatorIndex + 1).trim();
if (!/^https?:\/\//i.test(url) ||!url.includes(".m3u8")) {
return null;
}
return { name: name || "播放", url};
})
.filter(Boolean);

return {
sourceId: sourceIds[groupIndex] || "",
episodes,
};
})
.filter((group) => group.episodes.length > 0);

parsedGroups.sort((a, b) => {
const aIsM3u8 = a.sourceId.toLowerCase().includes("m3u8")? 1: 0;
const bIsM3u8 = b.sourceId.toLowerCase().includes("m3u8")? 1: 0;
if (aIsM3u8!== bIsM3u8) return bIsM3u8 - aIsM3u8;
return b.episodes.length - a.episodes.length;
});

return parsedGroups[0] || { sourceId: "", episodes: []};
};

const scoreCandidate = (item, title, year) => {
const normalizedName = normalizeTitle(item.vod_name);
const normalizedTitle = normalizeTitle(title);
const itemYear = String(item.vod_year || "").trim();
let score = 0;

if (normalizedName === normalizedTitle) score += 100;
else if (normalizedName.startsWith(normalizedTitle)) score += 45;
else if (normalizedName.includes(normalizedTitle)) score += 30;
else if (normalizedTitle.includes(normalizedName)) score += 15;

if (year && itemYear === String(year)) score += 35;
else if (year && itemYear) score -= 8;

// 避免预告、解说等同名衍生条目排在正片前面。
if (/预告|解说|花絮|特辑/.test(item.vod_name || "")) score -= 60;

return score;
};

export const prepareCandidates = (list, title, year) =>
(Array.isArray(list)? list: [])
.map((item) => {
const { sourceId, episodes} = parsePlayableEpisodes(item);
return {
...item,
sourceId,
episodes,
score: scoreCandidate(item, title, year),
isExactTitle:
normalizeTitle(item.vod_name) === normalizeTitle(title),
};
})
.filter((item) => item.episodes.length > 0)
.sort((a, b) => b.score - a.score);

export const chooseAutoCandidate = (candidates) =>
candidates.find((item) => item.isExactTitle) || null;

export const searchDomesticSource = async (stationKey, keyword, signal) => {
const params = new URLSearchParams({
site: stationKey,
wd: keyword,
});
const response = await fetch(`/vod?${params.toString()}`, { signal});
const data = await response.json().catch(() => null);

if (!response.ok) {
throw new Error(data?.message || "国内源搜索失败，请换一个站重试。");
}

return Array.isArray(data?.list)? data.list: [];
};

const loadScript = (src) =>
new Promise((resolve, reject) => {
const script = document.createElement("script");
script.src = src;
script.async = true;
script.onload = () => resolve();
script.onerror = () => {
script.remove();
reject(new Error(`加载失败：${src}`));
};
document.head.appendChild(script);
});

export const loadHls = async () => {
if (window.Hls) return window.Hls;
if (hlsLoadPromise) return hlsLoadPromise;

hlsLoadPromise = (async () => {
let lastError = null;
for (const url of HLS_CDN_URLS) {
try {
await loadScript(url);
if (window.Hls) return window.Hls;
} catch (error) {
lastError = error;
}
}
hlsLoadPromise = null;
throw lastError || new Error("播放器组件加载失败");
})();

return hlsLoadPromise;
};
