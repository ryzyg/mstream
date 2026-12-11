import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import MovieRow from "../components/MovieRow";
import Modal from "../components/Modal";
import { useTMDB } from "../hooks/useTMDB";
import {
  CloseIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
} from "../components/Icons";

const CATEGORIES = [
  { key: "all", label: "全部", params: {} },
  {
    key: "cn",
    label: "国产剧",
    params: { with_original_language: "zh", with_origin_country: "CN" },
  },
  {
    key: "us",
    label: "美剧",
    params: { with_original_language: "en", with_origin_country: "US" },
  },
  {
    key: "jp",
    label: "日剧",
    params: { with_original_language: "ja", with_origin_country: "JP" },
  },
  {
    key: "kr",
    label: "韩剧",
    params: { with_original_language: "ko", with_origin_country: "KR" },
  },
  { key: "anime", label: "动漫", params: {}, genreId: "16" },
];

const TVShows = () => {
  const [tvShows, setTvShows] = useState([]);
  const [selectedItem, setSelectedItem] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [searchParams, setSearchParams] = useSearchParams();
  const [category, setCategory] = useState(() =>
    CATEGORIES.some((item) => item.key === searchParams.get("category"))
      ? searchParams.get("category")
      : "all",
  );

  const totalPages = 300;

  const [filters, setFilters] = useState({
    sort_by: searchParams.get("sort_by") || "popularity.desc",
    include_adult: searchParams.get("include_adult") === "true" || false,
    include_null_first_air_dates:
      searchParams.get("include_null_first_air_dates") === "true" || false,
    language: searchParams.get("language") || "zh-CN",
    page: parseInt(searchParams.get("page")) || 1,
    first_air_date_year: searchParams.get("first_air_date_year")
      ? parseInt(searchParams.get("first_air_date_year"))
      : undefined,
    with_genres: searchParams.get("with_genres") || undefined,
    with_status: searchParams.get("with_status") || undefined,
  });

  const { tvGenres, fetchDiscoverTV, fetchCredits } = useTMDB();

  useEffect(() => {
    fetchTVShows();
  }, [filters, category]);

  useEffect(() => {
    const params = new URLSearchParams();

    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "") {
        params.set(key, value.toString());
      }
    });

    if (category !== "all") {
      params.set("category", category);
    }

    setSearchParams(params);
  }, [filters, category, setSearchParams]);

  const fetchTVShows = async () => {
    try {
      setLoading(true);
      const activeCategory =
        CATEGORIES.find((item) => item.key === category) || CATEGORIES[0];
      const requestParams = { ...filters, ...activeCategory.params };

      if (activeCategory.genreId) {
        const genreIds = new Set(
          [activeCategory.genreId, filters.with_genres]
            .filter(Boolean)
            .flatMap((value) => String(value).split(",")),
        );
        requestParams.with_genres = [...genreIds].join(",");
      }

      const results = await fetchDiscoverTV(requestParams);
      setTvShows(results);
    } catch (error) {
      console.error("Failed to fetch TV shows:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleItemClick = async (item) => {
    const type = "tv";
    const genreMap = tvGenres;
    const genreNames =
      item.genre_ids?.map((id) => genreMap.get(id)).filter(Boolean) || [];

    const cast = await fetchCredits(type, item.id);

    setSelectedItem({
      ...item,
      type,
      genres: genreNames,
      cast: cast.join(", ") || "N/A",
    });
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setSelectedItem(null);
  };

  const handleFilterChange = (newFilters) => {
    setFilters((prev) => ({ ...prev, ...newFilters, page: 1 }));
  };

  const handlePageChange = (newPage) => {
    setFilters((prev) => ({ ...prev, page: newPage }));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleCategoryChange = (key) => {
    setCategory(key);
    setFilters((prev) => ({ ...prev, page: 1 }));
  };

  const clearFilters = () => {
    setCategory("all");
    setFilters({
      sort_by: "popularity.desc",
      include_adult: false,
      include_null_first_air_dates: false,
      language: "zh-CN",
      page: 1,
    });
  };

  return (
    <div className="tv-shows-page">
      <div className="page-header">
        <h1>电视剧</h1>
        <p>
          值得一追的好剧、动漫与热门国际剧集
        </p>
        <div className="clear-filters-container">
          <button
            type="button"
            className="clear-filters-btn"
            onClick={clearFilters}
          >
            <CloseIcon size={14} />
            清除全部筛选
          </button>
        </div>
      </div>

      <div className="category-tabs" role="tablist" aria-label="电视剧分类">
        {CATEGORIES.map((item) => (
          <button
            key={item.key}
            type="button"
            role="tab"
            aria-selected={category === item.key}
            className={`category-tab ${category === item.key ? "active" : ""}`}
            onClick={() => handleCategoryChange(item.key)}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="filters-section">
        <div className="filter-row">
          <div className="filter-group">
            <label htmlFor="tvSortBySelect">排序方式</label>
            <select
              id="tvSortBySelect"
              value={filters.sort_by}
              onChange={(e) => handleFilterChange({ sort_by: e.target.value })}
            >
              <option value="popularity.desc">热度（从高到低）</option>
              <option value="popularity.asc">热度（从低到高）</option>
              <option value="vote_average.desc">评分（从高到低）</option>
              <option value="vote_average.asc">评分（从低到高）</option>
              <option value="first_air_date.desc"> 首播日期（最新） </option>
              <option value="first_air_date.asc"> 首播日期（最早） </option>
            </select>
          </div>

          <div className="filter-group">
            <label htmlFor="tvYearSelect">首播年份</label>
            <select
              id="tvYearSelect"
              value={filters.first_air_date_year || ""}
              onChange={(e) =>
                handleFilterChange({
                  first_air_date_year: e.target.value
                    ? parseInt(e.target.value)
                    : undefined,
                })
              }
            >
              <option value="">全部年份</option>
              {Array.from(
                { length: new Date().getFullYear() - 1930 + 1 },
                (_, i) => new Date().getFullYear() - i,
              ).map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
            </select>
          </div>

          <div className="filter-group">
            <label htmlFor="tvGenreSelect">类型</label>
            <select
              id="tvGenreSelect"
              value={filters.with_genres || ""}
              onChange={(e) =>
                handleFilterChange({
                  with_genres: e.target.value || undefined,
                })
              }
            >
              <option value="">全部类型</option>
              {Array.from(tvGenres.entries()).map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </div>

          <div className="filter-group">
            <label htmlFor="tvStatusSelect">剧集状态</label>
            <select
              id="tvStatusSelect"
              value={filters.with_status || ""}
              onChange={(e) =>
                handleFilterChange({
                  with_status: e.target.value || undefined,
                })
              }
            >
              <option value="">全部状态</option>
              <option value="0">连载中</option>
              <option value="1">筹备中</option>
              <option value="2">制作中</option>
              <option value="3">已完结</option>
              <option value="4">已取消</option>
              <option value="5">试播集</option>
            </select>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="loading-screen" style={{ minHeight: "350px" }}>
          <div className="loading-spinner"></div>
          <p>正在加载电视剧…</p>
        </div>
      ) : (
        <>
          <div className="content-rows">
            <MovieRow
              title={`${CATEGORIES.find((item) => item.key === category)?.label || "电视剧"}（第 ${filters.page} 页）`}
              items={tvShows}
              onItemClick={handleItemClick}
            />
          </div>

          <div className="pagination">
            <button
              type="button"
              disabled={filters.page === 1}
              onClick={() => handlePageChange(filters.page - 1)}
              aria-label="上一页"
            >
              <ChevronLeftIcon size={16} /> 上一页 </button>

            <span>
              第 <strong>{filters.page}</strong> 页，共 {totalPages} 页
            </span>

            <button
              type="button"
              disabled={filters.page === totalPages}
              onClick={() => handlePageChange(filters.page + 1)}
              aria-label="下一页"
            > 下一页 <ChevronRightIcon size={16} /> </button>
          </div>
        </>
      )}

      {isModalOpen && selectedItem && (
        <Modal item={selectedItem} onClose={closeModal} />
      )}
    </div>
  );
};

export default TVShows;
