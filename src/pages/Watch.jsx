import { useState, useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useTMDB } from "../hooks/useTMDB";
import { useLibrary } from "../context/LibraryContext";
import DomesticPlayer from "../components/DomesticPlayer";
import { DOMESTIC_STATIONS } from "../services/domesticSource";
import { getWatchEntry, upsertWatchHistory } from "../services/history";
import {
  ArrowLeftIcon,
  StarIcon,
  ClockIcon,
  CalendarIcon,
  FilmIcon,
  TvIcon,
  BookmarkIcon,
  BookmarkCheckIcon,
} from "../components/Icons";

const SERVER_STORAGE_KEY = "mstream_selected_server";

const Watch = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const searchParams = new URLSearchParams(location.search);

  const type = searchParams.get("type");
  const id = searchParams.get("id");
  const { isInLibrary, toggleLibrary } = useLibrary();

  // 恢复位置：URL 参数优先，其次观看记录，最后默认第 1 季第 1 集 / 国外线路。
  const storedEntryRef = useRef({ key: "", entry: null });
  const watchKey = `${type || ""}-${id || ""}`;
  if (storedEntryRef.current.key !== watchKey) {
    storedEntryRef.current = {
      key: watchKey,
      entry: type && id ? getWatchEntry(type, id) : null,
    };
  }
  const storedEntry = storedEntryRef.current.entry;

  const paramSeason = parseInt(searchParams.get("season"), 10);
  const paramEpisode = parseInt(searchParams.get("episode"), 10);
  const paramMode = searchParams.get("mode");
  const paramStation = searchParams.get("station");
  const isValidStation = (key) =>
    DOMESTIC_STATIONS.some((station) => station.key === key);

  const initialSeason =
    paramSeason > 0 ? paramSeason : storedEntry?.season || 1;
  const initialEpisode =
    paramEpisode > 0
      ? paramEpisode
      : paramSeason > 0
        ? 1
        : storedEntry?.episode || 1;
  const initialMode =
    paramMode === "domestic" || paramMode === "foreign"
      ? paramMode
      : storedEntry?.mode === "domestic"
        ? "domestic"
        : "foreign";
  const initialStation = isValidStation(paramStation)
    ? paramStation
    : isValidStation(storedEntry?.station)
      ? storedEntry.station
      : DOMESTIC_STATIONS[0].key;
  // 站点已被链接参数或观看记录指定时优先恢复，不强制测速；
  // 未指定时进入国内源自动测速选最快的站。
  const stationSpecified =
    isValidStation(paramStation) || isValidStation(storedEntry?.station);


  const servers = [
    {
      name: "线路 1",
      defaultSandbox: true,
      getUrl: (s, e) =>
        `https://api.cinezo.net/${type}/${id}/${type === "tv" ? `/${s}/${e}` : ""}`,
    },
    {
      name: "线路 2",
      defaultSandbox: true,
      getUrl: (s, e) =>
        `https://vidzen.fun/${type}/${id}/${type === "tv" ? `/${s}/${e}` : ""}`,
    },
    {
      name: "线路 3",
      defaultSandbox: true,
      getUrl: (s, e) =>
        `https://player.vidzee.wtf/embed/${type}/${id}/${type === "tv" ? `/${s}/${e}` : ""}`,
    },
    {
      name: "线路 4",
      defaultSandbox: true,
      getUrl: (s, e) =>
        `https://zoryva.me/embed/${type}/${id}/${type === "tv" ? `/${s}/${e}` : ""}`,
    },
    {
      name: "线路 5",
      defaultSandbox: true,
      getUrl: (s, e) =>
        `https://player.cinezo.live/embed/${type}/${id}/${type === "tv" ? `/${s}/${e}` : ""}`,
    },
    {
      name: "线路 6",
      defaultSandbox: true,
      getUrl: (s, e) =>
        `https://web.nxsha.app/embed/${type}/${id}/${type === "tv" ? `/${s}/${e}` : ""}`,
    },
    {
      name: "线路 7",
      defaultSandbox: false,
      getUrl: (s, e) =>
        `https://vidnest.fun/${type}/${id}/${type === "tv" ? `/${s}/${e}` : ""}`,
    },
    {
      name: "线路 8",
      defaultSandbox: false,
      getUrl: (s, e) =>
        `https://www.vidy.st/${type}/${id}/${type === "tv" ? `/${s}/${e}` : ""}`,
    },
    {
      name: "线路 9",
      defaultSandbox: false,
      getUrl: (s, e) =>
        `https://vixsrc.to/${type}/${id}/${type === "tv" ? `/${s}/${e}` : ""}`,
    },
    {
      name: "线路 10",
      defaultSandbox: false,
      getUrl: (s, e) =>
        `https://vidcore.io/${type}/${id}/${type === "tv" ? `/${s}/${e}` : ""}`,
    }
  ];

  const [currentServer, setCurrentServer] = useState(() => {
    try {
      const saved = localStorage.getItem(SERVER_STORAGE_KEY);
      if (saved !== null) {
        const parsed = parseInt(saved, 10);
        if (!isNaN(parsed) && parsed >= 0 && parsed < servers.length) {
          return parsed;
        }
      }
    } catch (err) {
      console.warn("Failed to read server preference from localStorage:", err);
    }
    return 0;
  });

  const [isSandboxEnabled, setIsSandboxEnabled] = useState(() => {
    try {
      const saved = localStorage.getItem(SERVER_STORAGE_KEY);
      if (saved !== null) {
        const parsed = parseInt(saved, 10);
        if (!isNaN(parsed) && parsed >= 0 && parsed < servers.length) {
          return servers[parsed].defaultSandbox;
        }
      }
    } catch {
      // ignore
    }
    return servers[0].defaultSandbox;
  });

  const [currentSeason, setCurrentSeason] = useState(initialSeason);
  const [currentEpisode, setCurrentEpisode] = useState(initialEpisode);
  const [domesticStation, setDomesticStation] = useState(initialStation);
  const [seasons, setSeasons] = useState([]);
  const [episodes, setEpisodes] = useState([]);
  const [contentInfo, setContentInfo] = useState(null);
  const [recommendations, setRecommendations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [playMode, setPlayMode] = useState(initialMode);

  // 国内源断点续播：读最新记录，仅当集数与当前集一致时才传进度。
  const latestEntry = type && id ? getWatchEntry(type, id) : null;
  const resumeTime =
    latestEntry?.mode === "domestic" &&
    (type === "movie" || latestEntry?.episode === currentEpisode)
      ? latestEntry?.progress || 0
      : 0;

  const { fetchMovieRecommendations, fetchTVRecommendations } = useTMDB();

  const handleServerChange = (index) => {
    setCurrentServer(index);
    setIsSandboxEnabled(servers[index]?.defaultSandbox ?? true);
    try {
      localStorage.setItem(SERVER_STORAGE_KEY, index.toString());
    } catch (err) {
      console.warn("Failed to save server preference to localStorage:", err);
    }
  };

  // 观看记录写入（合并更新，容错在 history 服务里）。
  const recordWatch = (patch) => {
    if (!type || !id) return;
    upsertWatchHistory({
      type,
      id,
      ...(contentInfo
        ? {
            title: contentInfo.title || contentInfo.name || "",
            posterPath: contentInfo.poster_path || null,
          }
        : {}),
      season: type === "tv" ? currentSeason : null,
      episode: type === "tv" ? currentEpisode : null,
      mode: playMode,
      station: playMode === "domestic" ? domesticStation : null,
      ...patch,
    });
  };

  const handleModeChange = (mode) => {
    setPlayMode(mode);
    recordWatch({
      mode,
      station: mode === "domestic" ? domesticStation : null,
    });
  };

  const handleEpisodeSelect = (episodeNumber) => {
    setCurrentEpisode(episodeNumber);
    const sameEpisode = latestEntry?.episode === episodeNumber;
    recordWatch({
      episode: episodeNumber,
      ...(sameEpisode ? {} : { progress: 0, duration: 0 }),
    });
  };

  const handleDomesticEpisodeChange = (episodeNumber, stationKey) => {
    if (type === "tv" && episodeNumber > 0) {
      setCurrentEpisode(episodeNumber);
    }
    const sameEpisode =
      latestEntry?.mode === "domestic" &&
      (type === "movie" || latestEntry?.episode === episodeNumber);
    recordWatch({
      mode: "domestic",
      // 自动选站时 domesticStation 状态还没更新，用回调带过来的新站点。
      station: stationKey || domesticStation,
      episode: type === "tv" ? episodeNumber : null,
      ...(sameEpisode ? {} : { progress: 0, duration: 0 }),
    });
  };

  const handleDomesticStationChange = (stationKey) => {
    setDomesticStation(stationKey);
    recordWatch({ mode: "domestic", station: stationKey });
  };

  const handleDomesticProgress = ({ episode, station, progress, duration }) => {
    recordWatch({
      mode: "domestic",
      station: station || domesticStation,
      episode: type === "tv" ? episode : null,
      progress,
      duration,
    });
  };

  // 拿到片名后写入观看记录；恢复位置与旧记录不一致时清掉旧进度。
  const recordedRef = useRef("");
  useEffect(() => {
    if (!type || !id || !contentInfo || recordedRef.current === watchKey) {
      return;
    }
    recordedRef.current = watchKey;
    const positionChanged =
      storedEntry &&
      (storedEntry.season !== (type === "tv" ? initialSeason : null) ||
        storedEntry.episode !== (type === "tv" ? initialEpisode : null) ||
        storedEntry.mode !== initialMode);
    upsertWatchHistory({
      type,
      id,
      title: contentInfo.title || contentInfo.name || "",
      posterPath: contentInfo.poster_path || null,
      season: type === "tv" ? initialSeason : null,
      episode: type === "tv" ? initialEpisode : null,
      mode: initialMode,
      station: initialMode === "domestic" ? initialStation : null,
      ...(positionChanged ? { progress: 0, duration: 0 } : {}),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type, id, contentInfo]);

  useEffect(() => {
    setCurrentSeason(initialSeason);
    setCurrentEpisode(initialEpisode);
    setPlayMode(initialMode);
    setDomesticStation(initialStation);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type, id]);

  useEffect(() => {
    if (type && id) {
      fetchContentData();
    } else {
      setLoading(false);
    }
  }, [type, id]);

  const fetchContentData = async () => {
    try {
      setLoading(true);

      const contentRes = await fetch(`/api/${type}/${id}?language=zh-CN`);
      const contentData = await contentRes.json();
      setContentInfo(contentData);

      await fetchRecommendations();

      if (type === "tv") {
        await fetchSeasons();
      }
    } catch (error) {
      console.error("Failed to fetch content data:", error);
    } finally {
      setLoading(false);
    }
  };

  const fetchRecommendations = async () => {
    try {
      let recommendationsData = [];
      if (type === "movie") {
        recommendationsData = await fetchMovieRecommendations(id);
      } else if (type === "tv") {
        recommendationsData = await fetchTVRecommendations(id);
      }
      setRecommendations(recommendationsData.slice(0, 8));
    } catch (error) {
      console.error("Failed to fetch recommendations:", error);
      setRecommendations([]);
    }
  };

  const fetchSeasons = async () => {
    try {
      const res = await fetch(`/api/tv/${id}?language=zh-CN`);
      const data = await res.json();
      const validSeasons = data.seasons || [];
      setSeasons(validSeasons);

      if (validSeasons.length > 0) {
        const seasonToUse = validSeasons.some(
          (season) => season.season_number === initialSeason,
        )
          ? initialSeason
          : validSeasons[0].season_number;
        setCurrentSeason(seasonToUse);
        await fetchEpisodes(
          seasonToUse,
          seasonToUse === initialSeason ? initialEpisode : 1,
        );
      }
    } catch (error) {
      console.error("Failed to fetch seasons:", error);
    }
  };

  const fetchEpisodes = async (seasonNumber, keepEpisode = 1) => {
    try {
      const res = await fetch(`/api/tv/${id}/season/${seasonNumber}?language=zh-CN`);
      const data = await res.json();
      const episodeList = data.episodes || [];
      setEpisodes(episodeList);
      setCurrentEpisode(
        episodeList.some(
          (episode) => episode.episode_number === keepEpisode,
        )
          ? keepEpisode
          : 1,
      );
    } catch (error) {
      console.error("Failed to fetch episodes:", error);
    }
  };

  const handleSeasonChange = async (seasonNumber) => {
    setCurrentSeason(seasonNumber);
    setCurrentEpisode(1);
    recordWatch({ season: seasonNumber, episode: 1, progress: 0, duration: 0 });
    await fetchEpisodes(seasonNumber, 1);
  };

  const getVideoUrl = () => {
    return (
      servers[currentServer]?.getUrl(currentSeason, currentEpisode) ||
      servers[0].getUrl(currentSeason, currentEpisode)
    );
  };

  const handleRecommendationClick = (recType, recId) => {
    navigate(`/watch?type=${recType}&id=${recId}`);
    window.location.reload();
  };

  if (loading) {
    return (
      <div className="watch-page">
        <div className="loading-screen">
          <div className="loading-spinner"></div>
          <p>正在连接播放源…</p>
        </div>
      </div>
    );
  }

  if (!type || !id) {
    return (
      <div className="watch-page">
        <div className="error-page">
          <div className="error-content">
            <h1>未找到内容</h1>
            <p>无法加载所请求的影视内容。</p>
            <button className="back-home-btn" onClick={() => navigate("/")}>
              <ArrowLeftIcon size={18} /> 返回首页
            </button>
          </div>
        </div>
      </div>
    );
  }

  const title = contentInfo?.title || contentInfo?.name || "观看";
  const releaseYear = (
    contentInfo?.release_date ||
    contentInfo?.first_air_date ||
    ""
  ).slice(0, 4);
  const inLib = id ? isInLibrary(id, type) : false;

  return (
    <div className="watch-page">
      {/* Header Bar */}
      <div className="watch-header">
        <div className="watch-header-content">
          <button className="back-browse-btn" onClick={() => navigate("/")}>
            <ArrowLeftIcon size={16} /> 返回浏览
          </button>

          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <button
              type="button"
              className="back-browse-btn"
              onClick={() =>
                toggleLibrary({
                  id,
                  type,
                  media_type: type,
                  title,
                  name: title,
                  poster_path: contentInfo?.poster_path,
                  backdrop_path: contentInfo?.backdrop_path,
                  vote_average: contentInfo?.vote_average,
                  release_date:
                    contentInfo?.release_date || contentInfo?.first_air_date,
                  overview: contentInfo?.overview,
                })
              }
              style={{
                background: inLib ? "var(--brand-primary)" : undefined,
                borderColor: inLib ? "var(--brand-hover)" : undefined,
                color: inLib ? "#ffffff" : undefined,
              }}
              title={inLib ? "取消收藏" : "加入收藏"}
            >
              {inLib ? (
                <>
                  <BookmarkCheckIcon size={16} /> 已收藏 </>
              ) : (
                <>
                  <BookmarkIcon size={16} /> 加入收藏 </>
              )}
            </button>

            {type === "tv" && playMode === "foreign" && (
              <div className="season-episode-badge">
                第 {currentSeason} 季 • 第 {currentEpisode} 集
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Modern Breadcrumb */}
      <div className="breadcrumb">
        <span style={{ cursor: "pointer" }} onClick={() => navigate("/")}> 首页 </span>
        <span className="breadcrumb-separator">/</span>
        <span
          style={{ cursor: "pointer" }}
          onClick={() => navigate(type === "movie" ? "/movies" : "/tv-shows")}
        >
          {type === "movie" ? "电影" : "电视剧"}
        </span>
        <span className="breadcrumb-separator">/</span>
        <span className="breadcrumb-current">{title}</span>
      </div>

      <div className="watch-container">
        {/* Main Cinema Area */}
        <div className="main-content">
          <div className="play-mode-switch" role="tablist" aria-label="播放模式">
            <button
              type="button"
              role="tab"
              aria-selected={playMode === "foreign"}
              className={playMode === "foreign" ? "active" : ""}
              onClick={() => handleModeChange("foreign")}
            >
              国外线路
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={playMode === "domestic"}
              className={playMode === "domestic" ? "active" : ""}
              onClick={() => handleModeChange("domestic")}
            >
              国内源
            </button>
          </div>

          {playMode === "domestic" ? (
            <DomesticPlayer
              key={`${type}-${id}`}
              title={title}
              year={releaseYear}
              type={type}
              initialEpisode={currentEpisode}
              initialStation={domesticStation}
              autoSelectStation={!stationSpecified}
              resumeEpisode={currentEpisode}
              resumeTime={resumeTime}
              onEpisodeChange={handleDomesticEpisodeChange}
              onStationChange={handleDomesticStationChange}
              onProgress={handleDomesticProgress}
              overview={contentInfo?.overview}
              backdropPath={contentInfo?.backdrop_path}
            />
          ) : (
            <>
          <div className="video-player-section">
            <div className="video-container">
              <iframe
                src={getVideoUrl()}
                className="video-player"
                allowFullScreen
                title="视频播放器"
                key={`${currentServer}-${currentSeason}-${currentEpisode}-${isSandboxEnabled}`}
                sandbox={
                  isSandboxEnabled
                    ? "allow-scripts allow-same-origin allow-presentation"
                    : undefined
                }
              />
            </div>

            {/* Details and Server Controls */}
            <div className="controls-section">
              <div className="details-section">
                <h3 className="section-title">
                  {type === "movie" ? (
                    <FilmIcon size={20} />
                  ) : (
                    <TvIcon size={20} />
                  )}
                  {title}
                </h3>
                <p className="content-overview">
                  {contentInfo?.overview ||
                    "暂无简介。"}
                </p>
              </div>

              <div className="server-dropdown-section">
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: "8px",
                  }}
                >
                  <label
                    htmlFor="serverSelect"
                    className="section-title"
                    style={{ margin: 0, cursor: "pointer" }}
                  > 选择线路 </label>
                  <button
                    type="button"
                    onClick={() => setIsSandboxEnabled((prev) => !prev)}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "5px",
                      padding: "4px 9px",
                      borderRadius: "var(--radius-sm, 6px)",
                      fontSize: "0.76rem",
                      fontWeight: 600,
                      cursor: "pointer",
                      border: isSandboxEnabled
                        ? "1px solid rgba(34, 197, 94, 0.4)"
                        : "1px solid rgba(239, 68, 68, 0.4)",
                      background: isSandboxEnabled
                        ? "rgba(34, 197, 94, 0.12)"
                        : "rgba(239, 68, 68, 0.12)",
                      color: isSandboxEnabled ? "#15803d" : "#dc2626",
                      transition: "all var(--transition-fast, 0.2s ease)",
                    }}
                    title="沙盒可拦截弹窗与跳转；部分线路需要关闭沙盒才能播放。"
                  >
                    <span>
                      {isSandboxEnabled ? "🛡️ 沙盒：开" : "⚠️ 沙盒：关"}
                    </span>
                  </button>
                </div>

                <select
                  id="serverSelect"
                  value={currentServer}
                  onChange={(e) => handleServerChange(Number(e.target.value))}
                  className="server-dropdown"
                >
                  {servers.map((server, index) => (
                    <option key={server.name} value={index}>
                      {server.name}{" "}
                      {server.defaultSandbox ? "🛡️（沙盒）" : "⚠️（无沙盒）"}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* TV Show Episodes Section */}
          {type === "tv" && (
            <div className="episode-section">
              <div className="season-selector">
                <label htmlFor="seasonSelect">选择季</label>
                <select
                  id="seasonSelect"
                  value={currentSeason}
                  onChange={(e) => handleSeasonChange(Number(e.target.value))}
                  className="season-dropdown"
                >
                  {seasons.map((season) => (
                    <option
                      key={season.season_number}
                      value={season.season_number}
                    >
                      {season.name}（共 {season.episode_count} 集）
                    </option>
                  ))}
                </select>
              </div>

              <div className="episodes-grid">
                <h4 className="episodes-title">剧集列表</h4>
                <div className="episodes-list">
                  {episodes.map((episode) => {
                    const isCurrentEp =
                      currentEpisode === episode.episode_number;
                    return (
                      <button
                        key={episode.episode_number}
                        type="button"
                        className={`episode-card ${isCurrentEp ? "active" : ""}`}
                        onClick={() =>
                          handleEpisodeSelect(episode.episode_number)
                        }
                      >
                        <div className="episode-number">
                          第 {episode.episode_number} 集
                        </div>
                        <div className="episode-content">
                          <div className="episode-title">{episode.name}</div>
                          <div className="episode-meta">
                            {episode.runtime && (
                              <span
                                style={{
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: "3px",
                                }}
                              >
                                <ClockIcon size={12} />
                                {episode.runtime} 分钟
                              </span>
                            )}
                            {episode.air_date && (
                              <span
                                style={{
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: "3px",
                                }}
                              >
                                <CalendarIcon size={12} />
                                {new Date(episode.air_date).toLocaleDateString( "zh-CN",
                                  {
                                    year: "numeric",
                                    month: "short",
                                    day: "numeric",
                                  },
                                )}
                              </span>
                            )}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
            </>
          )}
        </div>

        {/* Visual Recommendations Sidebar */}
        <aside className="recommendations-sidebar">
          <h3 className="section-title">为你推荐</h3>
          <div className="recommendations-list">
            {recommendations.length > 0 ? (
              recommendations.map((rec) => (
                <div
                  key={rec.id}
                  className="recommendation-item"
                  onClick={() =>
                    handleRecommendationClick(rec.media_type || type, rec.id)
                  }
                  role="button"
                  tabIndex={0}
                >
                  {rec.poster_path ? (
                    <img
                      src={`https://image.tmdb.org/t/p/w92${rec.poster_path}`}
                      alt={rec.title || rec.name}
                      style={{
                        width: "40px",
                        height: "58px",
                        objectFit: "cover",
                        borderRadius: "var(--radius-sm)",
                        flexShrink: 0,
                        boxShadow: "0 2px 8px rgba(15,23,42,0.25)",
                      }}
                      loading="lazy"
                    />
                  ) : (
                    <div
                      style={{
                        width: "40px",
                        height: "58px",
                        background: "var(--bg-surface-elevated)",
                        borderRadius: "var(--radius-sm)",
                        flexShrink: 0,
                      }}
                    />
                  )}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="recommendation-title">
                      {rec.title || rec.name}
                    </div>
                    {rec.vote_average > 0 && (
                      <div
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "4px",
                          fontSize: "0.76rem",
                          color: "var(--accent-gold)",
                          marginTop: "2px",
                        }}
                      >
                        <StarIcon size={12} fill="currentColor" />
                        {rec.vote_average.toFixed(1)}
                      </div>
                    )}
                  </div>
                </div>
              ))
            ) : (
              <div className="no-recommendations">
                <p>暂无相似推荐</p>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
};

export default Watch;
