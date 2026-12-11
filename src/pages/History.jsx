import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  getWatchHistory,
  removeWatchHistory,
  clearWatchHistory,
} from "../services/history";
import { DOMESTIC_STATIONS } from "../services/domesticSource";
import { ClockIcon } from "../components/Icons";
import "./History.css";

const formatRelativeTime = (timestamp) => {
  if (!timestamp) return "";
  const diff = Date.now() - timestamp;
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "刚刚";
  if (minutes < 60) return `${minutes} 分钟前`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} 小时前`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} 天前`;
  return new Date(timestamp).toLocaleDateString("zh-CN");
};

const stationNameOf = (entry) => {
  if (entry.mode !== "domestic") return "国外线路";
  const station = DOMESTIC_STATIONS.find((item) => item.key === entry.station);
  return station ? `国内源 · ${station.name}` : "国内源";
};

const History = () => {
  const navigate = useNavigate();
  const [watchHistory, setWatchHistory] = useState(() => getWatchHistory());

  const handleEntryClick = (entry) => {
    const params = new URLSearchParams({
      type: entry.type,
      id: String(entry.id),
    });
    if (entry.type === "tv") {
      if (entry.season) params.set("season", String(entry.season));
      if (entry.episode) params.set("episode", String(entry.episode));
    }
    if (entry.mode) params.set("mode", entry.mode);
    if (entry.mode === "domestic" && entry.station) {
      params.set("station", entry.station);
    }
    navigate(`/watch?${params.toString()}`);
  };

  const handleRemove = (event, entry) => {
    event.stopPropagation();
    setWatchHistory(removeWatchHistory(entry.type, entry.id));
  };

  const handleClear = () => {
    setWatchHistory(clearWatchHistory());
  };

  return (
    <div className="history-page">
      <div className="history-header">
        <h1>
          <ClockIcon size={26} /> 观看记录
        </h1>
        {watchHistory.length > 0 && (
          <button
            type="button"
            className="history-clear-btn"
            onClick={handleClear}
          >
            全部清空
          </button>
        )}
      </div>
      <p className="history-subtitle">
        {watchHistory.length > 0
          ? `共 ${watchHistory.length} 条记录，点任意一条继续观看。记录保存在当前浏览器。`
          : "记录保存在当前浏览器。"}
      </p>

      {watchHistory.length === 0 ? (
        <div className="history-empty">
          <p>暂无观看记录</p>
          <Link to="/" className="history-home-btn">
            去首页看看
          </Link>
        </div>
      ) : (
        <div className="history-grid">
          {watchHistory.map((entry) => {
            const progressPercent =
              entry.duration > 0 && entry.progress > 0
                ? Math.min(
                    100,
                    Math.round((entry.progress / entry.duration) * 100),
                  )
                : 0;
            return (
              <div
                key={`${entry.type}-${entry.id}`}
                className="movie-card history-card"
                onClick={() => handleEntryClick(entry)}
                role="button"
                tabIndex={0}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    handleEntryClick(entry);
                  }
                }}
              >
                <div className="card-image-container">
                  {entry.posterPath ? (
                    <img
                      src={`https://image.tmdb.org/t/p/w500${entry.posterPath}`}
                      alt={entry.title}
                      loading="lazy"
                    />
                  ) : (
                    <div className="poster-placeholder">
                      <span>{entry.title}</span>
                    </div>
                  )}
                  <button
                    type="button"
                    className="history-remove-btn"
                    aria-label={`删除观看记录 ${entry.title}`}
                    title="删除记录"
                    onClick={(event) => handleRemove(event, entry)}
                  >
                    ×
                  </button>
                  {progressPercent > 0 && (
                    <div className="history-progress">
                      <div
                        className="history-progress-bar"
                        style={{ width: `${progressPercent}%` }}
                      />
                    </div>
                  )}
                </div>
                <div className="card-content">
                  <h3 className="card-title" title={entry.title}>
                    {entry.title}
                  </h3>
                  <div className="card-meta history-meta">
                    {entry.type === "tv" && entry.episode ? (
                      <span>
                        第 {entry.season || 1} 季第 {entry.episode} 集
                      </span>
                    ) : (
                      <span>电影</span>
                    )}
                    <span className="history-time">
                      {formatRelativeTime(entry.updatedAt)}
                    </span>
                  </div>
                  <div className="card-meta history-meta">
                    <span>{stationNameOf(entry)}</span>
                    {progressPercent > 0 && <span>已看 {progressPercent}%</span>}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default History;
