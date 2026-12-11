import { useEffect, useRef, useState } from "react";
import {
  DOMESTIC_STATIONS,
  chooseAutoCandidate,
  getSpeedTestCache,
  loadHls,
  prepareCandidates,
  runStationSpeedTest,
  searchDomesticSource,
  setSpeedTestCache,
  speedTestCacheKey,
} from "../services/domesticSource";
import { addSearchHistory } from "../services/history";

const candidateKey = (item) =>
  `${item.vod_id || ""}-${item.vod_name || ""}-${item.vod_year || ""}-${item.sourceId || ""}`;

const findInitialEpisodeIndex = (episodes, type, initialEpisode) => {
  if (type !== "tv" || !initialEpisode || episodes.length === 0) return 0;

  const byName = episodes.findIndex((episode) => {
    const match = String(episode.name).match(/\d+/);
    return match && Number(match[0]) === Number(initialEpisode);
  });
  if (byName >= 0) return byName;

  return Math.min(Math.max(Number(initialEpisode) - 1, 0), episodes.length - 1);
};

const episodeNumberOf = (episode, index) => {
  const match = String(episode?.name || "").match(/\d+/);
  return match ? Number(match[0]) : index + 1;
};

// 按实际高度显示清晰度：2160→4K、1440→2K、1080→1080P……
const formatQuality = (height) => {
  if (!height || !Number.isFinite(height)) return "";
  if (height >= 2160) return "4K";
  if (height >= 1440) return "2K";
  return `${height}P`;
};

const DomesticPlayer = ({
  title,
  year,
  type,
  initialEpisode = 1,
  initialStation,
  // 站点未被用户/观看记录指定时为 true，进入国内源自动测速选站。
  autoSelectStation = false,
  resumeEpisode,
  resumeTime = 0,
  onEpisodeChange,
  onStationChange,
  onProgress,
  overview,
  backdropPath,
}) => {
  const videoRef = useRef(null);
  const hlsRef = useRef(null);
  const recoveryCountRef = useRef(0);

  // 本次会话测速缓存：同一部片换集/切模式回来不重测；手动选站优先。
  const initialCache = title
    ? getSpeedTestCache(speedTestCacheKey({ type, keyword: title, year }))
    : null;
  const willAutoTest = Boolean(autoSelectStation && title && !initialCache);
  const [stationKey, setStationKey] = useState(() => {
    if (
      initialCache &&
      DOMESTIC_STATIONS.some((station) => station.key === initialCache.stationKey)
    ) {
      return initialCache.stationKey;
    }
    return DOMESTIC_STATIONS.some((station) => station.key === initialStation)
      ? initialStation
      : DOMESTIC_STATIONS[0].key;
  });
  const [keyword, setKeyword] = useState(title || "");
  const [query, setQuery] = useState(title || "");
  const [searchNonce, setSearchNonce] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [candidates, setCandidates] = useState([]);
  const [selected, setSelected] = useState(null);
  const [showCandidates, setShowCandidates] = useState(false);
  const [currentEpisodeIndex, setCurrentEpisodeIndex] = useState(0);
  const [playerLoading, setPlayerLoading] = useState(false);
  const [playerError, setPlayerError] = useState("");
  // 清晰度：levels 为 hls 多档列表（单档/原生 HLS 为空），
  // selectedQuality -1 表示自动（ABR），否则为锁定的 level 下标。
  const [qualityLevels, setQualityLevels] = useState([]);
  const [selectedQuality, setSelectedQuality] = useState(-1);
  const [actualHeight, setActualHeight] = useState(0);
  const [showQualityMenu, setShowQualityMenu] = useState(false);
  // 自动测速选站状态：results 按站点 key 记录各站进度。
  const [speedTest, setSpeedTest] = useState(() => {
    if (initialCache && !initialCache.manual) {
      const cachedName =
        DOMESTIC_STATIONS.find(
          (station) => station.key === initialCache.stationKey,
        )?.name || "";
      return {
        status: "done",
        results: {},
        chosenKey: initialCache.stationKey,
        message: cachedName ? `已选${cachedName}（最快）` : "",
      };
    }
    return { status: "idle", results: {}, chosenKey: "", message: "" };
  });
  const manualStationRef = useRef(Boolean(initialCache?.manual));
  const suppressSearchRef = useRef(willAutoTest);
  const preloadedRef = useRef(null);
  const testRunRef = useRef(0);
  const testControllerRef = useRef(null);

  const onProgressRef = useRef(onProgress);
  onProgressRef.current = onProgress;
  const lastSaveAtRef = useRef(0);
  const lastProgressRef = useRef(null);
  const resumeAppliedUrlRef = useRef("");

  useEffect(() => {
    setKeyword(title || "");
    setQuery(title || "");
  }, [title]);

  useEffect(() => {
    // 自动测速进行中：由测速结果直接应用，不再单站搜索。
    if (suppressSearchRef.current) return undefined;
    // 测速已拿到选中站的搜索结果，直接复用，不重复发搜索。
    const preloaded = preloadedRef.current;
    if (
      preloaded &&
      preloaded.stationKey === stationKey &&
      preloaded.query === query &&
      preloaded.nonce === searchNonce
    ) {
      preloadedRef.current = null;
      setCandidates(preloaded.candidates);
      setSelected(preloaded.selected);
      setShowCandidates(false);
      setCurrentEpisodeIndex(preloaded.episodeIndex);
      setError("");
      setLoading(false);
      return undefined;
    }

    if (!query.trim()) {
      setLoading(false);
      setCandidates([]);
      setSelected(null);
      setError("没有可搜索的片名。");
      return undefined;
    }

    const controller = new AbortController();

    const runSearch = async () => {
      setLoading(true);
      setError("");
      setPlayerError("");
      setCandidates([]);
      setSelected(null);
      setShowCandidates(false);
      setCurrentEpisodeIndex(0);

      try {
        const list = await searchDomesticSource(
          stationKey,
          query.trim(),
          controller.signal,
        );
        const prepared = prepareCandidates(list, query.trim(), year);
        const autoCandidate = chooseAutoCandidate(prepared);

        setCandidates(prepared);
        if (autoCandidate) {
          setSelected(autoCandidate);
          setCurrentEpisodeIndex(
            findInitialEpisodeIndex(
              autoCandidate.episodes,
              type,
              initialEpisode,
            ),
          );
        } else if (prepared.length > 0) {
          setShowCandidates(true);
        }
      } catch (searchError) {
        if (searchError.name !== "AbortError") {
          setError(searchError.message || "国内源搜索失败，请换一个站重试。");
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };

    runSearch();
    return () => controller.abort();
    // initialEpisode 只用于首次自动匹配，避免国外集数变化时重复搜索。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stationKey, query, year, type, searchNonce]);

  const currentEpisode = selected?.episodes?.[currentEpisodeIndex];
  const currentUrl = currentEpisode?.url || "";
  const currentEpisodeNumber = currentEpisode
    ? episodeNumberOf(currentEpisode, currentEpisodeIndex)
    : null;

  const cancelSpeedTest = () => {
    testRunRef.current += 1;
    testControllerRef.current?.abort();
    testControllerRef.current = null;
    suppressSearchRef.current = false;
    setSpeedTest((prev) =>
      prev.status === "running"
        ? { status: "idle", results: {}, chosenKey: "", message: "" }
        : prev,
    );
  };

  // 测速选定后直接应用该站的搜索结果（不重复搜索），并写入观看记录。
  const applyAutoResult = (result, keywordForSearch, episodeNumber) => {
    const candidate = result.candidate;
    const index = findInitialEpisodeIndex(
      candidate.episodes,
      type,
      episodeNumber,
    );
    preloadedRef.current = {
      stationKey: result.key,
      query: keywordForSearch,
      nonce: searchNonce,
      candidates: result.candidates || [candidate],
      selected: candidate,
      episodeIndex: index,
    };
    setCandidates(result.candidates || [candidate]);
    setSelected(candidate);
    setShowCandidates(false);
    setCurrentEpisodeIndex(index);
    setError("");
    setPlayerError("");
    setLoading(false);
    lastProgressRef.current = null;
    setStationKey(result.key);
    onStationChange?.(result.key, "auto");
    // 带上新站点，避免 Watch 用旧站点闭包覆盖刚写入的观看记录。
    onEpisodeChange?.(
      episodeNumberOf(candidate.episodes[index], index),
      result.key,
    );
  };

  // fallback: "search" 测速失败后回默认 360 手动流程；
  // "keep"（手动点自动选站重测）失败时继续用当前站，不打断播放。
  const startSpeedTest = async (keywordToTest, { fallback = "search" } = {}) => {
    const runId = testRunRef.current + 1;
    testRunRef.current = runId;
    testControllerRef.current?.abort();
    const controller = new AbortController();
    testControllerRef.current = controller;
    suppressSearchRef.current = true;
    const episodeNumber = currentEpisodeNumber || initialEpisode || 1;
    const keepCurrent = fallback === "keep" && Boolean(selected);

    setSpeedTest({
      status: "running",
      results: {},
      chosenKey: "",
      message: "正在测速选站…",
    });
    setError("");
    if (!keepCurrent) {
      setLoading(true);
      setPlayerError("");
      setCandidates([]);
      setSelected(null);
      setShowCandidates(false);
      setCurrentEpisodeIndex(0);
    }

    const failFallback = (resultsMap) => {
      suppressSearchRef.current = false;
      setSpeedTest({
        status: "failed",
        results: resultsMap,
        chosenKey: "",
        message: keepCurrent
          ? "自动测速未找到可用站，继续使用当前站点。"
          : "自动测速未找到可用站，已切换到手动选择。",
      });
      if (keepCurrent) return;
      // 回到现有手动流程：默认 360 搜索 + 候选列表/手动搜片名。
      if (stationKey !== DOMESTIC_STATIONS[0].key) {
        setStationKey(DOMESTIC_STATIONS[0].key);
        onStationChange?.(DOMESTIC_STATIONS[0].key, "auto");
      } else {
        setSearchNonce((value) => value + 1);
      }
    };

    try {
      const { chosen, results } = await runStationSpeedTest({
        keyword: keywordToTest,
        year,
        type,
        episodeNumber,
        signal: controller.signal,
        onUpdate: (result) => {
          if (testRunRef.current !== runId) return;
          setSpeedTest((prev) =>
            prev.status === "running"
              ? { ...prev, results: { ...prev.results, [result.key]: result } }
              : prev,
          );
        },
      });
      if (testRunRef.current !== runId) return;
      const resultsMap = Object.fromEntries(
        results.map((result) => [result.key, result]),
      );
      if (!chosen) {
        failFallback(resultsMap);
        return;
      }
      suppressSearchRef.current = false;
      manualStationRef.current = false;
      setSpeedTestCache(
        speedTestCacheKey({ type, keyword: keywordToTest, year }),
        { stationKey: chosen.key, manual: false },
      );
      setSpeedTest({
        status: "done",
        results: resultsMap,
        chosenKey: chosen.key,
        message: `已选${chosen.name}（最快，播放测速 ${Math.round(chosen.playMs)}ms）`,
      });
      applyAutoResult(chosen, keywordToTest, episodeNumber);
    } catch {
      if (testRunRef.current !== runId) return;
      failFallback({});
    }
  };

  // 首次进入国内源且站点未指定：自动测速选站。
  // 不加 started 守卫：StrictMode 开发环境重挂载时卸载清理会取消测速，
  // 重挂载后需要能重新开始；生产环境只跑一次，重复触发也会互相 abort。
  useEffect(() => {
    if (!willAutoTest) return;
    startSpeedTest(title, { fallback: "search" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 卸载时取消测速，避免回来后旧结果覆盖。
  useEffect(
    () => () => {
      testRunRef.current += 1;
      testControllerRef.current?.abort();
    },
    [],
  );

  const saveProgress = (progress, duration) => {
    if (!onProgressRef.current || !currentEpisode) return;
    if (!Number.isFinite(progress) || progress < 0) return;
    lastProgressRef.current = {
      episode: currentEpisodeNumber,
      station: stationKey,
      progress,
      duration: Number.isFinite(duration) ? duration : 0,
    };
    onProgressRef.current(lastProgressRef.current);
  };

  const handleTimeUpdate = (event) => {
    const video = event.currentTarget;
    const now = Date.now();
    // 先记最新位置（卸载时补存），落盘节流约每 5 秒一次。
    lastProgressRef.current = {
      episode: currentEpisodeNumber,
      station: stationKey,
      progress: video.currentTime || 0,
      duration: Number.isFinite(video.duration) ? video.duration : 0,
    };
    if (now - lastSaveAtRef.current >= 5000) {
      lastSaveAtRef.current = now;
      saveProgress(video.currentTime, video.duration);
    }
  };

  const handlePauseOrEnded = (event) => {
    const video = event.currentTarget;
    lastSaveAtRef.current = Date.now();
    saveProgress(video.currentTime, video.duration);
  };

  // 断点续播：同一地址只 seek 一次，进度太靠前/太靠结尾不跳。
  const maybeResume = (video) => {
    if (!video || !currentUrl || resumeAppliedUrlRef.current === currentUrl) {
      return;
    }
    const episodeMatches =
      type === "movie" || currentEpisodeNumber === resumeEpisode;
    if (!episodeMatches || !(resumeTime > 10)) return;
    const duration = video.duration;
    if (!Number.isFinite(duration) || duration - resumeTime <= 30) return;
    resumeAppliedUrlRef.current = currentUrl;
    try {
      video.currentTime = resumeTime;
    } catch {
      // 个别浏览器在元数据就绪前拒绝 seek，忽略即可。
    }
  };

  // 卸载时补存最后位置。
  useEffect(
    () => () => {
      if (onProgressRef.current && lastProgressRef.current) {
        onProgressRef.current(lastProgressRef.current);
      }
    },
    [],
  );

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return undefined;

    let cancelled = false;
    recoveryCountRef.current = 0;
    setPlayerError("");
    setQualityLevels([]);
    setSelectedQuality(-1);
    setActualHeight(0);
    setShowQualityMenu(false);

    const cleanup = () => {
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
      video.removeAttribute("src");
      video.load();
    };

    if (!currentUrl) {
      setPlayerLoading(false);
      cleanup();
      return undefined;
    }

    setPlayerLoading(true);

    const play = () => {
      video.play().catch(() => {
        // 浏览器可能拦截自动播放，用户点播放按钮即可。
      });
    };

    const setupNative = () => {
      video.src = currentUrl;
      play();
    };

    const setup = async () => {
      const isAppleMobile =
        /iPad|iPhone|iPod/.test(navigator.userAgent) ||
        (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
      const canNativePlay = Boolean(
        video.canPlayType("application/vnd.apple.mpegurl"),
      );

      if (canNativePlay && (isAppleMobile || !window.MediaSource)) {
        setupNative();
        return;
      }

      try {
        const Hls = await loadHls();
        if (cancelled) return;

        if (!Hls.isSupported()) {
          if (canNativePlay) {
            setupNative();
          } else {
            setPlayerLoading(false);
            setPlayerError("当前浏览器不支持 HLS 播放，请换 Chrome、Edge 或 Safari 重试。");
          }
          return;
        }

        const hls = new Hls({
          enableWorker: true,
          lowLatencyMode: false,
          // 最高画质起播：初始带宽估计拉高，ABR 一上来选最高档；
          // 不按播放器尺寸封顶。网络跟不上时 ABR 仍会自动降档，不硬锁。
          abrEwmaDefaultEstimate: 20000000,
          capLevelToPlayerSize: false,
        });
        hlsRef.current = hls;
        hls.loadSource(currentUrl);
        hls.attachMedia(video);
        hls.on(Hls.Events.MANIFEST_PARSED, (_event, data) => {
          if (cancelled) return;
          const levels = (data?.levels || hls.levels || []).map(
            (level, index) => ({
              index,
              height: level.height || 0,
              width: level.width || 0,
              bitrate: level.bitrate || 0,
            }),
          );
          // 只有多档才提供选档菜单；单档只显示分辨率徽标。
          setQualityLevels(levels.length > 1 ? levels : []);
          play();
        });
        hls.on(Hls.Events.LEVEL_SWITCHED, (_event, data) => {
          if (cancelled) return;
          const level = hls.levels?.[data.level];
          if (level?.height) setActualHeight(level.height);
        });
        hls.on(Hls.Events.ERROR, (_event, data) => {
          if (!data?.fatal || cancelled) return;

          if (
            data.type === Hls.ErrorTypes.NETWORK_ERROR &&
            recoveryCountRef.current < 2
          ) {
            recoveryCountRef.current += 1;
            hls.startLoad();
            return;
          }

          if (
            data.type === Hls.ErrorTypes.MEDIA_ERROR &&
            recoveryCountRef.current < 2
          ) {
            recoveryCountRef.current += 1;
            hls.recoverMediaError();
            return;
          }

          setPlayerLoading(false);
          setPlayerError("这一集播放失败，可能片源已失效，请换一集或换一个国内站。");
        });
      } catch {
        if (!cancelled) {
          setPlayerLoading(false);
          setPlayerError("播放器组件加载失败，请检查网络后重试。");
        }
      }
    };

    setup();

    return () => {
      cancelled = true;
      cleanup();
    };
  }, [currentUrl]);

  const handleSearchSubmit = (event) => {
    event.preventDefault();
    const nextQuery = keyword.trim();
    if (!nextQuery) return;
    // 手动搜的片名也记入搜索记录（自动匹配的片名不记）。
    addSearchHistory(nextQuery);
    // 手动选过站：本次观看手动优先，只在当前站搜索。
    if (manualStationRef.current) {
      cancelSpeedTest();
      if (nextQuery === query) {
        setSearchNonce((value) => value + 1);
      } else {
        setQuery(nextQuery);
      }
      return;
    }
    // 换片：有会话缓存直接用缓存站，否则重新测速选站。
    const cache = getSpeedTestCache(
      speedTestCacheKey({ type, keyword: nextQuery, year }),
    );
    if (cache) {
      cancelSpeedTest();
      manualStationRef.current = Boolean(cache.manual);
      if (cache.stationKey !== stationKey) {
        setStationKey(cache.stationKey);
        onStationChange?.(cache.stationKey, cache.manual ? "manual" : "auto");
      }
      if (nextQuery === query) {
        setSearchNonce((value) => value + 1);
      } else {
        setQuery(nextQuery);
      }
      return;
    }
    startSpeedTest(nextQuery, { fallback: "search" });
    if (nextQuery !== query) setQuery(nextQuery);
  };

  const handleSelectCandidate = (item) => {
    cancelSpeedTest();
    setSelected(item);
    setShowCandidates(false);
    const index = findInitialEpisodeIndex(item.episodes, type, initialEpisode);
    setCurrentEpisodeIndex(index);
    lastProgressRef.current = null;
    onEpisodeChange?.(episodeNumberOf(item.episodes[index], index));
  };

  const handleSelectEpisode = (episode, index) => {
    // 测速中手动选集：取消测速，不打断用户当前选择。
    cancelSpeedTest();
    setCurrentEpisodeIndex(index);
    lastProgressRef.current = null;
    lastSaveAtRef.current = 0;
    onEpisodeChange?.(episodeNumberOf(episode, index));
  };

  const handleStationChange = (key) => {
    // 手动选站优先：取消正在进行的测速，本次观看不再自动改站。
    cancelSpeedTest();
    manualStationRef.current = true;
    preloadedRef.current = null;
    setSpeedTestCache(speedTestCacheKey({ type, keyword: query, year }), {
      stationKey: key,
      manual: true,
    });
    setStationKey(key);
    onStationChange?.(key, "manual");
  };

  // 选档：-1 恢复自动 ABR，否则锁定该 level。
  const handleSelectQuality = (levelIndex) => {
    setSelectedQuality(levelIndex);
    setShowQualityMenu(false);
    if (hlsRef.current) {
      hlsRef.current.currentLevel = levelIndex;
    }
  };

  // 原生 HLS / 单档时靠 video 实际尺寸更新徽标。
  const syncActualHeight = (video) => {
    if (video?.videoHeight) setActualHeight(video.videoHeight);
  };

  const stationName =
    DOMESTIC_STATIONS.find((station) => station.key === stationKey)?.name ||
    "国内源";

  return (
    <div className="domestic-source">
      <div className="video-container">
        <video
          key={currentUrl || "domestic-empty"}
          ref={videoRef}
          className="video-player domestic-video"
          controls
          playsInline
          preload="metadata"
          poster={
            backdropPath
              ? `https://image.tmdb.org/t/p/w1280${backdropPath}`
              : undefined
          }
          onLoadedMetadata={(event) => {
            maybeResume(event.currentTarget);
            syncActualHeight(event.currentTarget);
          }}
          onResize={(event) => syncActualHeight(event.currentTarget)}
          onTimeUpdate={handleTimeUpdate}
          onPause={handlePauseOrEnded}
          onEnded={handlePauseOrEnded}
          onCanPlay={(event) => {
            maybeResume(event.currentTarget);
            syncActualHeight(event.currentTarget);
            setPlayerLoading(false);
          }}
          onPlaying={(event) => {
            syncActualHeight(event.currentTarget);
            setPlayerLoading(false);
          }}
          onWaiting={() => setPlayerLoading(true)}
          onError={() => {
            if (currentUrl) {
              setPlayerLoading(false);
              setPlayerError("这一集播放失败，可能片源已失效，请换一集或换一个国内站。");
            }
          }}
        />
        {(loading || playerLoading || !selected || playerError) && (
          <div className="domestic-player-status">
            {speedTest.status === "running" && !selected
              ? "正在测速选站…"
              : loading
                ? `正在${stationName}搜索《${query}》…`
                : playerError
                ? playerError
                : !selected
                  ? candidates.length > 0
                    ? "请选择下方匹配结果开始播放"
                    : "暂未找到可播放的国内源"
                  : "正在加载播放地址…"}
          </div>
        )}
        {actualHeight > 0 && (
          <div className="domestic-quality">
            {qualityLevels.length > 1 ? (
              <>
                <button
                  type="button"
                  className="domestic-quality-badge domestic-quality-btn"
                  onClick={() => setShowQualityMenu((value) => !value)}
                  aria-haspopup="listbox"
                  aria-expanded={showQualityMenu}
                  title="切换清晰度"
                >
                  {selectedQuality === -1
                    ? `自动 ${formatQuality(actualHeight)}`
                    : formatQuality(actualHeight)}{" "}
                  ▾
                </button>
                {showQualityMenu && (
                  <div className="domestic-quality-menu" role="listbox">
                    <button
                      type="button"
                      role="option"
                      aria-selected={selectedQuality === -1}
                      className={`domestic-quality-item ${
                        selectedQuality === -1 ? "active" : ""
                      }`}
                      onClick={() => handleSelectQuality(-1)}
                    >
                      自动（最高优先）
                    </button>
                    {[...qualityLevels]
                      .sort(
                        (a, b) =>
                          b.height - a.height || b.bitrate - a.bitrate,
                      )
                      .map((level) => (
                        <button
                          key={level.index}
                          type="button"
                          role="option"
                          aria-selected={selectedQuality === level.index}
                          className={`domestic-quality-item ${
                            selectedQuality === level.index ? "active" : ""
                          }`}
                          onClick={() => handleSelectQuality(level.index)}
                        >
                          {formatQuality(level.height) ||
                            `${level.width}×${level.height}`}
                          {level.bitrate
                            ? ` · ${(level.bitrate / 1000000).toFixed(1)} Mbps`
                            : ""}
                        </button>
                      ))}
                  </div>
                )}
              </>
            ) : (
              <span className="domestic-quality-badge">
                {formatQuality(actualHeight)}
              </span>
            )}
          </div>
        )}
      </div>

      <div className="controls-section domestic-controls">
        <div className="details-section">
          <h3 className="section-title">{title}</h3>
          <p className="content-overview">{overview || "暂无简介。"}</p>
          {selected && (
            <p className="domestic-match-info">
              已匹配《{selected.vod_name}》
              {selected.vod_year ? `（${selected.vod_year}）` : ""}，共{" "}
              {selected.episodes.length} 集，来源：{stationName}
              {candidates.length > 1 && (
                <button
                  type="button"
                  className="domestic-text-btn"
                  onClick={() => setShowCandidates((value) => !value)}
                >
                  {showCandidates ? "收起结果" : "换一个结果"}
                </button>
              )}
            </p>
          )}
        </div>

        <div className="server-dropdown-section domestic-search-section">
          <label htmlFor="domesticStation" className="section-title">
            国内源站点
          </label>
          <select
            id="domesticStation"
            value={stationKey}
            onChange={(event) => handleStationChange(event.target.value)}
            className="server-dropdown"
          >
            {DOMESTIC_STATIONS.map((station) => (
              <option key={station.key} value={station.key}>
                {station.name}
              </option>
            ))}
          </select>

          <form className="domestic-search-form" onSubmit={handleSearchSubmit}>
            <input
              value={keyword}
              onChange={(event) => setKeyword(event.target.value)}
              placeholder="输入片名搜索"
              aria-label="国内源搜索片名"
            />
            <button type="submit">搜索</button>
          </form>

          <div className="domestic-station-actions">
            <button
              type="button"
              className="domestic-auto-btn"
              disabled={speedTest.status === "running"}
              onClick={() => startSpeedTest(query, { fallback: "keep" })}
            >
              {speedTest.status === "running" ? "测速中…" : "自动选站"}
            </button>
            <button
              type="button"
              className="domestic-retry-btn"
              onClick={() => {
                cancelSpeedTest();
                setSearchNonce((value) => value + 1);
              }}
            >
              重新搜索
            </button>
          </div>

          {speedTest.status !== "idle" && (
            <div className="domestic-speedtest" aria-live="polite">
              <div className="domestic-speedtest-title">
                {speedTest.status === "running"
                  ? "正在测速选站…"
                  : speedTest.message}
              </div>
              {Object.keys(speedTest.results).length > 0 && (
                <div className="domestic-speedtest-list">
                  {DOMESTIC_STATIONS.map((station) => {
                    const result = speedTest.results[station.key];
                    let stateText = "等待";
                    let stateClass = "waiting";
                    if (result?.state === "searching") stateText = "搜索中";
                    else if (result?.state === "probing") stateText = "测速中";
                    else if (result?.state === "ok") {
                      stateText = `✓ ${Math.round(result.playMs)}ms`;
                      stateClass = "ok";
                    } else if (result?.state === "fail") {
                      stateText = result.reason?.includes("精确")
                        ? "✗ 无匹配"
                        : result.reason?.includes("超时")
                          ? "✗ 超时"
                          : "✗ 不可用";
                      stateClass = "fail";
                    }
                    return (
                      <span
                        key={station.key}
                        className={`domestic-speedtest-chip ${stateClass} ${
                          speedTest.chosenKey === station.key ? "chosen" : ""
                        }`}
                      >
                        {station.name} {stateText}
                      </span>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {error && <div className="domestic-message domestic-message-error">{error}</div>}

      {!loading && !error && candidates.length === 0 && (
        <div className="domestic-message">
          {stationName}没有搜到《{query}》的可播放结果，请换一个站，或修改片名再搜。
        </div>
      )}

      {showCandidates && candidates.length > 0 && (
        <div className="episode-section domestic-candidates">
          <h4 className="episodes-title">
            {selected ? "其他搜索结果" : "请选择匹配结果"}
          </h4>
          <div className="domestic-candidate-list">
            {candidates.map((item) => (
              <button
                key={candidateKey(item)}
                type="button"
                className={`episode-card ${
                  selected && candidateKey(selected) === candidateKey(item)
                    ? "active"
                    : ""
                }`}
                onClick={() => handleSelectCandidate(item)}
              >
                <div className="episode-content">
                  <div className="episode-title">{item.vod_name}</div>
                  <div className="episode-meta">
                    {item.vod_year && <span>{item.vod_year}</span>}
                    {item.type_name && <span>{item.type_name}</span>}
                    <span>共 {item.episodes.length} 集</span>
                    {item.vod_remarks && <span>{item.vod_remarks}</span>}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {selected && (
        <div className="episode-section domestic-episodes">
          <h4 className="episodes-title">
            {type === "movie" ? "播放" : "国内源剧集列表"}
          </h4>
          <div className="episodes-list domestic-episodes-list">
            {selected.episodes.map((episode, index) => (
              <button
                key={`${episode.name}-${index}`}
                type="button"
                className={`episode-card ${
                  index === currentEpisodeIndex ? "active" : ""
                }`}
                onClick={() => handleSelectEpisode(episode, index)}
              >
                <div className="episode-number">
                  {type === "movie" ? "播放" : `第 ${index + 1} 集`}
                </div>
                <div className="episode-content">
                  <div className="episode-title">{episode.name}</div>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default DomesticPlayer;
