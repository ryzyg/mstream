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
    key: "zh",
    label: "华语电影",
    params: {
      with_original_language: "zh",
      with_origin_country: "CN|HK|TW",
    },
  },
  {
    key: "western",
    label: "欧美电影",
    params: { with_original_language: "en" },
  },
  {
    key: "jpkr",
    label: "日韩电影",
    params: { with_original_language: "ja|ko" },
  },
  { key: "anime", label: "动漫电影", params: {}, genreId: "16" },
];

const Movies = () => {
  const [movies, setMovies] = useState([]);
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
    include_video: searchParams.get("include_video") === "true" || false,
    language: searchParams.get("language") || "zh-CN",
    page: parseInt(searchParams.get("page")) || 1,
    year: searchParams.get("year")
      ? parseInt(searchParams.get("year"))
      : undefined,
    with_genres: searchParams.get("with_genres") || undefined,
    "vote_average.gte": searchParams.get("vote_average.gte")
      ? parseFloat(searchParams.get("vote_average.gte"))
      : undefined,
  });

  const { movieGenres, fetchDiscoverMovies, fetchCredits } = useTMDB();

  useEffect(() => {
    fetchMovies();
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

  const fetchMovies = async () => {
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

      const results = await fetchDiscoverMovies(requestParams);
      setMovies(results);
    } catch (error) {
      console.error("Failed to fetch movies:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleItemClick = async (item) => {
    const type = "movie";
    const genreMap = movieGenres;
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
      include_video: false,
      language: "zh-CN",
      page: 1,
    });
  };

  return (
    <div className="movies-page">
      <div className="page-header">
        <h1>发现电影</h1>
        <p>
          探索数千部大片、获奖佳作与影史经典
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

      <div className="category-tabs" role="tablist" aria-label="电影分类">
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
            <label htmlFor="sortBySelect">排序方式</label>
            <select
              id="sortBySelect"
              value={filters.sort_by}
              onChange={(e) => handleFilterChange({ sort_by: e.target.value })}
            >
              <option value="popularity.desc">热度（从高到低）</option>
              <option value="popularity.asc">热度（从低到高）</option>
              <option value="vote_average.desc">评分（从高到低）</option>
              <option value="vote_average.asc">评分（从低到高）</option>
              <option value="primary_release_date.desc"> 上映日期（最新） </option>
              <option value="primary_release_date.asc"> 上映日期（最早） </option>
              <option value="revenue.desc">票房（最高）</option>
              <option value="title.asc">片名（A - Z）</option>
              <option value="title.desc">片名（Z - A）</option>
            </select>
          </div>

          <div className="filter-group">
            <label htmlFor="yearSelect">上映年份</label>
            <select
              id="yearSelect"
              value={filters.year || ""}
              onChange={(e) =>
                handleFilterChange({
                  year: e.target.value ? parseInt(e.target.value) : undefined,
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
            <label htmlFor="genreSelect">类型</label>
            <select
              id="genreSelect"
              value={filters.with_genres || ""}
              onChange={(e) =>
                handleFilterChange({
                  with_genres: e.target.value || undefined,
                })
              }
            >
              <option value="">全部类型</option>
              {Array.from(movieGenres.entries()).map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </div>

          <div className="filter-group">
            <label htmlFor="ratingSelect">最低评分</label>
            <select
              id="ratingSelect"
              value={filters["vote_average.gte"] || ""}
              onChange={(e) =>
                handleFilterChange({
                  "vote_average.gte": e.target.value
                    ? parseFloat(e.target.value)
                    : undefined,
                })
              }
            >
              <option value="">不限评分</option>
              <option value="8">8.0 分以上 · 佳作</option>
              <option value="7">7.0 分以上 · 优秀</option>
              <option value="6">6.0 分以上 · 良好</option>
              <option value="5">5.0 分以上 · 一般</option>
            </select>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="loading-screen" style={{ minHeight: "350px" }}>
          <div className="loading-spinner"></div>
          <p>正在加载精选电影…</p>
        </div>
      ) : (
        <>
          <div className="content-rows">
            <MovieRow
              title={`${CATEGORIES.find((item) => item.key === category)?.label || "电影"}（第 ${filters.page} 页）`}
              items={movies}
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

export default Movies;
