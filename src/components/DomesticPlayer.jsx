import { useEffect, useRef, useState } from "react";
import {
  DOMESTIC_STATIONS,
  chooseAutoCandidate,
  loadHls,
  prepareCandidates,
  searchDomesticSource,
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

  const [stationKey, setStationKey] = useState(() =>
    DOMESTIC_STATIONS.some((station) => station.key === initialStation)
      ? initialStation
      : DOMESTIC_STATIONS[0].key,
  );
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
    if (nextQuery === query) {
      setSearchNonce((value) => value + 1);
    } else {
      setQuery(nextQuery);
    }
  };

  const handleSelectCandidate = (item) => {
    setSelected(item);
    setShowCandidates(false);
    const index = findInitialEpisodeIndex(item.episodes, type, initialEpisode);
    setCurrentEpisodeIndex(index);
    lastProgressRef.current = null;
    onEpisodeChange?.(episodeNumberOf(item.episodes[index], index));
  };

  const handleSelectEpisode = (episode, index) => {
    setCurrentEpisodeIndex(index);
    lastProgressRef.current = null;
    lastSaveAtRef.current = 0;
    onEpisodeChange?.(episodeNumberOf(episode, index));
  };

  const handleStationChange = (key) => {
    setStationKey(key);
    onStationChange?.(key);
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
            {loading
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

          <button
            type="button"
            className="domestic-retry-btn"
            onClick={() => setSearchNonce((value) => value + 1)}
          >
            重新搜索
          </button>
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
