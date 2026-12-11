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

// ---------- 自动测速选站 ----------
// 进入国内源时并行测全部站点：先搜片名（精确匹配才有资格），
// 再测当前集 m3u8 播放列表 + 首个分片首包时间，选最快的站。

export const SPEED_TEST_STATION_TIMEOUT_MS = 7000; // 单站上限（搜索+播放测速）
export const SPEED_TEST_DEADLINE_MS = 8000; // 整体上限，不让用户久等
export const SPEED_TEST_GRACE_MS = 1500; // 首个可用站出现后再等一小会儿

// 精确匹配分两档：1=片名精确且年份对得上，2=片名精确但年份对不上
// （如续集年份与 TMDB 首播年不同）。有 1 档时绝不选 2 档，避免选错版本；
// 只有 2 档时才用 2 档，与原单站自动匹配行为一致。无精确片名一律淘汰。
export const pickExactCandidate = (candidates, year) => {
  const exact = (Array.isArray(candidates) ? candidates : []).filter(
    (item) => item.isExactTitle,
  );
  if (exact.length === 0) return null;
  const yearOk = exact.find((item) => {
    const itemYear = String(item.vod_year || "").trim();
    return !year || !itemYear || itemYear === String(year);
  });
  if (yearOk) return { candidate: yearOk, tier: 1 };
  return { candidate: exact[0], tier: 2 };
};

// 评分：播放测速耗时为主，搜索耗时为辅（权重 0.2），越小越快。
export const scoreStationResult = ({ searchMs = 0, playMs = 0 } = {}) =>
  playMs + searchMs * 0.2;

export const chooseFastestStation = (results) => {
  const ok = (Array.isArray(results) ? results : []).filter(
    (result) => result && result.ok,
  );
  if (ok.length === 0) return null;
  const tier1 = ok.filter((result) => result.tier === 1);
  const pool = tier1.length > 0 ? tier1 : ok;
  return [...pool].sort(
    (a, b) => scoreStationResult(a) - scoreStationResult(b),
  )[0];
};

// 解析 m3u8：主列表取最高码率子列表，媒体列表取首个分片地址。
export const parsePlaylist = (text, baseUrl) => {
  const lines = String(text || "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (!lines.some((line) => line.startsWith("#EXTM3U"))) return null;
  const resolve = (uri) => {
    try {
      return new URL(uri, baseUrl).toString();
    } catch {
      return uri;
    }
  };
  let variantUrl = "";
  let bestBandwidth = -1;
  let segmentUrl = "";
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (line.startsWith("#EXT-X-STREAM-INF")) {
      const match = line.match(/BANDWIDTH=(\d+)/i);
      const bandwidth = match ? Number(match[1]) : 0;
      const uri = lines.slice(i + 1).find((item) => !item.startsWith("#"));
      if (uri && bandwidth >= bestBandwidth) {
        bestBandwidth = bandwidth;
        variantUrl = resolve(uri);
      }
    } else if (!line.startsWith("#") && !segmentUrl) {
      segmentUrl = resolve(line);
    }
  }
  if (variantUrl) return { isMaster: true, variantUrl, segmentUrl: "" };
  return { isMaster: false, variantUrl: "", segmentUrl };
};

// 按集号挑要测速的那一集（与选集逻辑一致：先按集名数字，再按序号）。
export const pickEpisodeForProbe = (episodes, type, episodeNumber) => {
  if (!Array.isArray(episodes) || episodes.length === 0) return null;
  if (type !== "tv" || !episodeNumber) return episodes[0];
  const byName = episodes.find((episode) => {
    const match = String(episode.name).match(/\d+/);
    return match && Number(match[0]) === Number(episodeNumber);
  });
  if (byName) return byName;
  const index = Math.min(
    Math.max(Number(episodeNumber) - 1, 0),
    episodes.length - 1,
  );
  return episodes[index];
};

// 播放测速：拉播放列表（主列表再拉子列表），再对首个分片发 Range 请求
// 测首包时间，拿到首包立即 abort，不下载整集。
export const probePlayableUrl = async (
  url,
  { signal, timeoutMs = 6000, fetchImpl } = {},
) => {
  const doFetch = fetchImpl || fetch;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const onParentAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) controller.abort();
    else signal.addEventListener("abort", onParentAbort, { once: true });
  }
  const startedAt = performance.now();
  try {
    const fetchPlaylist = async (playlistUrl) => {
      const response = await doFetch(playlistUrl, {
        signal: controller.signal,
        cache: "no-store",
      });
      if (!response.ok) {
        throw new Error(`播放列表不可达（${response.status}）`);
      }
      const text = await response.text();
      const parsed = parsePlaylist(text, playlistUrl);
      if (!parsed) throw new Error("播放列表无效");
      return parsed;
    };

    let parsed = await fetchPlaylist(url);
    if (parsed.isMaster) {
      parsed = await fetchPlaylist(parsed.variantUrl);
    }
    const playlistMs = performance.now() - startedAt;

    let segmentMs = 0;
    if (parsed.segmentUrl) {
      const segmentStartedAt = performance.now();
      const response = await doFetch(parsed.segmentUrl, {
        signal: controller.signal,
        cache: "no-store",
        headers: { Range: "bytes=0-65535" },
      });
      if (!response.ok) {
        throw new Error(`分片不可达（${response.status}）`);
      }
      if (response.body?.getReader) {
        const reader = response.body.getReader();
        await reader.read(); // 只等首包
        await reader.cancel().catch(() => {});
      } else {
        await response.arrayBuffer().catch(() => {});
      }
      segmentMs = performance.now() - segmentStartedAt;
    }
    return { playlistMs, segmentMs, playMs: playlistMs + segmentMs };
  } finally {
    clearTimeout(timer);
    if (signal) signal.removeEventListener("abort", onParentAbort);
  }
};

// 并行测全部站。searchStation/probeStation 可注入便于单测。
// 决策策略：全部测完、或整体到 deadline、或首个可用站出现满 grace
// 且当前最优已经够快（评分 <1500）时提前定案，剩余站 abort。
export const runStationSpeedTest = async ({
  stations = DOMESTIC_STATIONS,
  keyword,
  year,
  type,
  episodeNumber = 1,
  signal,
  onUpdate,
  searchStation,
  probeStation,
  stationTimeoutMs = SPEED_TEST_STATION_TIMEOUT_MS,
  deadlineMs = SPEED_TEST_DEADLINE_MS,
  graceMs = SPEED_TEST_GRACE_MS,
} = {}) => {
  const doSearch =
    searchStation ||
    (async (station, stationSignal) => {
      const list = await searchDomesticSource(
        station.key,
        keyword,
        stationSignal,
      );
      return prepareCandidates(list, keyword, year);
    });
  const doProbe =
    probeStation ||
    (async (candidate, stationSignal, remainingMs) => {
      const episode = pickEpisodeForProbe(
        candidate.episodes,
        type,
        episodeNumber,
      );
      if (!episode?.url) throw new Error("没有可播放地址");
      return probePlayableUrl(episode.url, {
        signal: stationSignal,
        timeoutMs: Math.max(remainingMs, 500),
      });
    });

  const startedAt = Date.now();
  const results = new Map(
    stations.map((station) => [
      station.key,
      { key: station.key, name: station.name, state: "waiting", ok: false },
    ]),
  );
  const controllers = new Map();
  let decided = false;
  let firstOkAt = 0;

  const emit = (result) => {
    results.set(result.key, result);
    if (result.ok && !firstOkAt) firstOkAt = Date.now();
    if (!decided) onUpdate?.(result);
  };

  const runOne = async (station) => {
    const controller = new AbortController();
    controllers.set(station.key, controller);
    const onParentAbort = () => controller.abort();
    if (signal) {
      if (signal.aborted) controller.abort();
      else signal.addEventListener("abort", onParentAbort, { once: true });
    }
    const timer = setTimeout(() => controller.abort(), stationTimeoutMs);
    const base = { key: station.key, name: station.name, ok: false };
    try {
      emit({ ...base, state: "searching" });
      const searchStartedAt = performance.now();
      const candidates = await doSearch(station, controller.signal);
      const searchMs = performance.now() - searchStartedAt;
      const picked = pickExactCandidate(candidates, year);
      if (!picked) {
        const result = {
          ...base,
          state: "fail",
          reason: "无精确匹配",
          searchMs,
          candidates,
        };
        emit(result);
        return result;
      }
      emit({ ...base, state: "probing", searchMs });
      const remainingMs =
        stationTimeoutMs - (Date.now() - startedAt);
      const probe = await doProbe(
        picked.candidate,
        controller.signal,
        remainingMs,
      );
      const result = {
        ...base,
        state: "ok",
        ok: true,
        tier: picked.tier,
        candidate: picked.candidate,
        candidates,
        searchMs,
        playlistMs: probe.playlistMs,
        segmentMs: probe.segmentMs,
        playMs: probe.playMs,
      };
      result.score = scoreStationResult(result);
      emit(result);
      return result;
    } catch (error) {
      const timedOut =
        controller.signal.aborted && Date.now() - startedAt >= stationTimeoutMs - 50;
      const result = {
        ...base,
        state: "fail",
        reason: timedOut
          ? "测速超时"
          : error?.name === "AbortError"
            ? "已取消"
            : error?.message || "不可用",
      };
      emit(result);
      return result;
    } finally {
      clearTimeout(timer);
      if (signal) signal.removeEventListener("abort", onParentAbort);
    }
  };

  const tasks = stations.map((station) => runOne(station));

  await new Promise((resolve) => {
    const check = () => {
      const settled = [...results.values()].filter(
        (result) => result.state === "ok" || result.state === "fail",
      ).length;
      const now = Date.now();
      const best = chooseFastestStation([...results.values()]);
      if (
        settled >= stations.length ||
        now - startedAt >= deadlineMs ||
        signal?.aborted ||
        (firstOkAt &&
          now - firstOkAt >= graceMs &&
          best &&
          scoreStationResult(best) < 1500)
      ) {
        clearInterval(interval);
        resolve();
      }
    };
    const interval = setInterval(check, 100);
    check();
    Promise.allSettled(tasks).then(() => {
      clearInterval(interval);
      resolve();
    });
  });

  decided = true;
  controllers.forEach((controller) => controller.abort());

  const finalResults = stations.map((station) => {
    const result = results.get(station.key);
    if (result && (result.state === "ok" || result.state === "fail")) {
      return result;
    }
    return {
      key: station.key,
      name: station.name,
      state: "fail",
      ok: false,
      reason: "测速超时",
    };
  });
  return { chosen: chooseFastestStation(finalResults), results: finalResults };
};

// 本次会话测速缓存：同一部片换集/切模式回来不重测，换片重新测。
// manual=true 表示用户手动选的站，自动测速不得覆盖。
const speedTestCache = new Map();

export const speedTestCacheKey = ({ type, keyword, year } = {}) =>
  `${type || ""}|${normalizeTitle(keyword || "")}|${year || ""}`;

export const getSpeedTestCache = (key) => speedTestCache.get(key) || null;

export const setSpeedTestCache = (key, value) => {
  speedTestCache.set(key, { ...value, at: Date.now() });
};

export const clearSpeedTestCache = () => speedTestCache.clear();
