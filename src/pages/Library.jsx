import { useState, useMemo } from "react";
import { Link } from "react-router-dom";
import { useLibrary } from "../context/LibraryContext";
import MovieCard from "../components/MovieCard";
import Modal from "../components/Modal";
import {
  BookmarkIcon,
  SearchIcon,
  CloseIcon,
  TrashIcon,
  FilmIcon,
  TvIcon,
} from "../components/Icons";
import "./Library.css";

const Library = () => {
  const { library, clearLibrary, removeFromLibrary } = useLibrary();
  const [activeTab, setActiveTab] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedItem, setSelectedItem] = useState(null);

  // Filter library by media type
  const filteredByType = useMemo(() => {
    if (activeTab === "movie") {
      return library.filter(
        (item) =>
          item.media_type === "movie" ||
          item.type === "movie" ||
          (!item.first_air_date && item.release_date),
      );
    }
    if (activeTab === "tv") {
      return library.filter(
        (item) =>
          item.media_type === "tv" ||
          item.type === "tv" ||
          Boolean(item.first_air_date),
      );
    }
    return library;
  }, [library, activeTab]);

  // Filter by search query
  const displayedItems = useMemo(() => {
    if (!searchQuery.trim()) return filteredByType;
    const query = searchQuery.toLowerCase().trim();
    return filteredByType.filter((item) => {
      const title = (item.title || item.name || "").toLowerCase();
      const overview = (item.overview || "").toLowerCase();
      return title.includes(query) || overview.includes(query);
    });
  }, [filteredByType, searchQuery]);

  const moviesCount = useMemo(
    () =>
      library.filter(
        (item) =>
          item.media_type === "movie" ||
          item.type === "movie" ||
          (!item.first_air_date && item.release_date),
      ).length,
    [library],
  );

  const tvCount = useMemo(
    () =>
      library.filter(
        (item) =>
          item.media_type === "tv" ||
          item.type === "tv" ||
          Boolean(item.first_air_date),
      ).length,
    [library],
  );

  const handleItemClick = (item) => {
    setSelectedItem(item);
  };

  const handleCloseModal = () => {
    setSelectedItem(null);
  };

  const handleClearAll = () => {
    if (
      window.confirm(
        "确定要清空收藏中的全部影视吗？",
      )
    ) {
      clearLibrary();
    }
  };

  return (
    <div className="library-page">
      <div className="page-header catalog-header">
        <h1>我的收藏</h1>
        <p>
          你收藏的电影、电视剧与动漫都在这里，无需账号，安全保存在浏览器中。
        </p>

        {/* Centered Tab Filter Pill */}
        <div className="library-tabs-container">
          <div
            className="library-tabs"
            role="tablist"
            aria-label="筛选收藏影视"
          >
            <button
              type="button"
              className={`library-tab ${activeTab === "all" ? "active" : ""}`}
              onClick={() => setActiveTab("all")}
              role="tab"
              aria-selected={activeTab === "all"}
            > 全部（{library.length}） </button>
            <button
              type="button"
              className={`library-tab ${activeTab === "movie" ? "active" : ""}`}
              onClick={() => setActiveTab("movie")}
              role="tab"
              aria-selected={activeTab === "movie"}
            >
              <FilmIcon size={16} /> 电影（{moviesCount}） </button>
            <button
              type="button"
              className={`library-tab ${activeTab === "tv" ? "active" : ""}`}
              onClick={() => setActiveTab("tv")}
              role="tab"
              aria-selected={activeTab === "tv"}
            >
              <TvIcon size={16} /> 电视剧（{tvCount}） </button>
          </div>
        </div>

        {/* Centered Action Controls (Search & Clear) */}
        {library.length > 0 && (
          <div className="library-actions-bar">
            <div className="library-search-box">
              <SearchIcon size={16} className="library-search-icon" />
              <input
                type="text"
                placeholder="筛选收藏的影视…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="library-search-input"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="library-search-clear"
                  aria-label="清除筛选"
                >
                  <CloseIcon size={14} />
                </button>
              )}
            </div>

            <button
              type="button"
              className="library-clear-btn"
              onClick={handleClearAll}
              title="清空全部收藏"
            >
              <TrashIcon size={16} /> 清空全部 </button>
          </div>
        )}
      </div>

      <div className="library-content">
        {library.length === 0 ? (
          <div className="library-empty-state">
            <div className="empty-icon-wrap">
              <BookmarkIcon size={44} />
            </div>
            <h2>收藏还是空的</h2>
            <p>
              点击任意电影、剧集或首页横幅上的书签图标，即可加入收藏，随时打开观看。
            </p>
            <Link to="/" className="btn btn-primary explore-btn">
              去看看热门影视
            </Link>
          </div>
        ) : displayedItems.length === 0 ? (
          <div className="library-empty-search">
            <p>没有与“{searchQuery}”匹配的收藏</p>
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="btn btn-secondary"
            > 清除筛选 </button>
          </div>
        ) : (
          <div className="grid-container">
            {displayedItems.map((item) => (
              <MovieCard
                key={`${item.id}-${item.media_type || "item"}`}
                item={item}
                onClick={() => handleItemClick(item)}
              />
            ))}
          </div>
        )}
      </div>

      {selectedItem && <Modal item={selectedItem} onClose={handleCloseModal} />}
    </div>
  );
};

export default Library;
