import { useState, useEffect } from "react";
import BannerSlider from "../components/BannerSlider";
import MovieRow from "../components/MovieRow";
import Modal from "../components/Modal";
import SearchModal from "../components/SearchModal";
import { useTMDB } from "../hooks/useTMDB";
import "./Home.css";

const Home = () => {
  const [trendingMovies, setTrendingMovies] = useState([]);
  const [trendingTV, setTrendingTV] = useState([]);
  const [trendingAnime, setTrendingAnime] = useState([]);
  const [nowPlayingMovies, setNowPlayingMovies] = useState([]);
  const [chineseTV, setChineseTV] = useState([]);
  const [selectedItem, setSelectedItem] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchResults, setSearchResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [timeWindow, setTimeWindow] = useState("week");

  const {
    movieGenres,
    tvGenres,
    fetchTrending,
    fetchTrendingAnime,
    fetchNowPlaying,
    searchTMDB,
    fetchCredits,
  } = useTMDB();

  useEffect(() => {
    initializeData();
  }, []);

  useEffect(() => {
    if (!loading) {
      updateTrendingData();
    }
  }, [timeWindow]);

  useEffect(() => {
    let cancelled = false;

    const fetchChineseTV = async () => {
      try {
        const response = await fetch(
          "/api/discover/tv?language=zh-CN&with_original_language=zh&with_origin_country=CN&sort_by=popularity.desc&page=1",
        );
        if (!response.ok) return;
        const data = await response.json();
        if (!cancelled && Array.isArray(data.results)) {
          setChineseTV(data.results);
        }
      } catch (error) {
        console.error("Failed to fetch Chinese TV shows:", error);
      }
    };

    fetchChineseTV();
    return () => {
      cancelled = true;
    };
  }, []);

  const initializeData = async () => {
    try {
      setLoading(true);
      const [movies, tvShows, anime, nowPlaying] = await Promise.all([
        fetchTrending("movie", timeWindow),
        fetchTrending("tv", timeWindow),
        fetchTrendingAnime(),
        fetchNowPlaying(),
      ]);

      setTrendingMovies(movies);
      setTrendingTV(tvShows);
      setTrendingAnime(anime);
      setNowPlayingMovies(nowPlaying);
    } catch (error) {
      console.error("Failed to initialize data:", error);
    } finally {
      setLoading(false);
    }
  };

  const updateTrendingData = async () => {
    try {
      const [movies, tvShows] = await Promise.all([
        fetchTrending("movie", timeWindow),
        fetchTrending("tv", timeWindow),
      ]);

      setTrendingMovies(movies);
      setTrendingTV(tvShows);
    } catch (error) {
      console.error("Failed to update trending data:", error);
    }
  };

  const handleTimeWindowToggle = (window) => {
    setTimeWindow(window);
  };

  const handleSearch = async (query) => {
    if (!query.trim()) {
      setSearchResults([]);
      return;
    }

    try {
      const results = await searchTMDB(query);
      setSearchResults(results);
    } catch (error) {
      console.error("Search error:", error);
      setSearchResults([]);
    }
  };

  const handleItemClick = async (item) => {
    const type =
      item.media_type === "movie" || item.release_date ? "movie" : "tv";
    const genreMap = type === "movie" ? movieGenres : tvGenres;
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

  const closeSearch = () => {
    setIsSearchOpen(false);
    setSearchResults([]);
  };

  if (loading) {
    return (
      <div className="loading-screen">
        <div className="loading-spinner"></div>
        <p>正在加载精选影视…</p>
      </div>
    );
  }

  return (
    <div className="home-page">
      {/* Hero Banner with Now Playing Movies */}
      {nowPlayingMovies.length > 0 && (
        <BannerSlider
          movies={nowPlayingMovies.slice(0, 10)}
          onItemClick={handleItemClick}
        />
      )}

      {/* Tactile Segmented Time-Window Pill */}
      <div className="time-window-toggle-container">
        <div
          className="time-window-toggle"
          role="tablist"
          aria-label="热门榜单时间范围"
        >
          <button
            type="button"
            className={`toggle-segment-btn ${timeWindow === "week" ? "active" : ""}`}
            onClick={() => handleTimeWindowToggle("week")}
            role="tab"
            aria-selected={timeWindow === "week"}
          > 本周 </button>
          <button
            type="button"
            className={`toggle-segment-btn ${timeWindow === "day" ? "active" : ""}`}
            onClick={() => handleTimeWindowToggle("day")}
            role="tab"
            aria-selected={timeWindow === "day"}
          > 今日 </button>
        </div>
      </div>

      <div className="content-rows">
        {chineseTV.length > 0 && (
          <MovieRow
            title="国产剧"
            items={chineseTV}
            onItemClick={handleItemClick}
          />
        )}

        {/* Side-by-side trending movies and TV shows */}
        <div className="trending-side-by-side">
          {trendingMovies.length > 0 && (
            <div className="trending-column">
              <MovieRow
                title={`热门电影（${timeWindow === "day" ? "今日" : "本周"}）`}
                items={trendingMovies.slice(0, 15)}
                onItemClick={handleItemClick}
                columns={3}
              />
            </div>
          )}

          {trendingTV.length > 0 && (
            <div className="trending-column">
              <MovieRow
                title={`热门电视剧（${timeWindow === "day" ? "今日" : "本周"}）`}
                items={trendingTV.slice(0, 15)}
                onItemClick={handleItemClick}
                columns={3}
              />
            </div>
          )}
        </div>

        {/* Trending Anime Row */}
        {trendingAnime.length > 0 && (
          <MovieRow
            title="热门动漫"
            items={trendingAnime}
            onItemClick={handleItemClick}
          />
        )}
      </div>

      {isModalOpen && selectedItem && (
        <Modal item={selectedItem} onClose={closeModal} />
      )}

      {isSearchOpen && (
        <SearchModal
          searchResults={searchResults}
          onSearch={handleSearch}
          onClose={closeSearch}
          onItemClick={handleItemClick}
        />
      )}
    </div>
  );
};

export default Home;
