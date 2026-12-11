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

const Popular = () => {
  const [movies, setMovies] = useState([]);
  const [selectedItem, setSelectedItem] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [searchParams, setSearchParams] = useSearchParams();

  const totalPages = 300;

  const [filters, setFilters] = useState({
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

  const { movieGenres, fetchCredits } = useTMDB();

  useEffect(() => {
    fetchMovies();
  }, [filters]);

  useEffect(() => {
    const params = new URLSearchParams();

    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "") {
        params.set(key, value.toString());
      }
    });

    setSearchParams(params);
  }, [filters, setSearchParams]);

  const buildUrl = (endpoint, params = {}) => {
    const url = new URL(`/api${endpoint}`, window.location.origin);
    Object.keys(params).forEach((key) => {
      if (params[key] !== undefined && params[key] !== null) {
        url.searchParams.append(key, params[key]);
      }
    });
    return url.toString();
  };

  const fetchMovies = async () => {
    try {
      setLoading(true);
      const url = buildUrl("/movie/popular", filters);

      const res = await fetch(url);

      if (!res.ok) {
        const errorText = await res.text();
        throw new Error(
          `HTTP error! status: ${res.status}, response: ${errorText}`,
        );
      }

      const data = await res.json();
      setMovies(data.results || []);
    } catch (error) {
      console.error("Failed to fetch popular movies:", error);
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

  const clearFilters = () => {
    setFilters({
      include_adult: false,
      include_video: false,
      language: "zh-CN",
      page: 1,
    });
  };

  return (
    <div className="movies-page">
      <div className="page-header">
        <h1>热门电影</h1>
        <p>看看全球观众此刻都在看什么</p>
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

      <div className="filters-section">
        <div className="filter-row">
          <div className="filter-group">
            <label htmlFor="popYearSelect">上映年份</label>
            <select
              id="popYearSelect"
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
            <label htmlFor="popGenreSelect">类型</label>
            <select
              id="popGenreSelect"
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
            <label htmlFor="popRatingSelect">最低评分</label>
            <select
              id="popRatingSelect"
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
          <p>正在加载热门影视…</p>
        </div>
      ) : (
        <>
          <div className="content-rows">
            <MovieRow
              title={`热门电影（第 ${filters.page} 页）`}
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

export default Popular;
