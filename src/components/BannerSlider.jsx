import React, { useState, useEffect } from "react";
import { useTMDB } from "../hooks/useTMDB";
import { useLibrary } from "../context/LibraryContext";
import {
  PlayIcon,
  InfoIcon,
  StarIcon,
  BookmarkIcon,
  BookmarkCheckIcon,
} from "./Icons";

const BannerSlider = ({ movies, onItemClick }) => {
  const [currentSlide, setCurrentSlide] = useState(0);
  const [domesticItems, setDomesticItems] = useState([]);
  const { BACKDROP_URL } = useTMDB();
  const { isInLibrary, toggleLibrary } = useLibrary();

  // 国产热门（电影+电视剧）与全球热映混合轮播，国产占一半。
  // 直接走现有 TMDB 代理，不改 useTMDB；任一请求失败只用另一部分。
  useEffect(() => {
    let cancelled = false;

    const fetchDomestic = async (type) => {
      try {
        const response = await fetch(
          `/api/discover/${type}?language=zh-CN&with_original_language=zh&with_origin_country=CN&sort_by=popularity.desc&page=1`,
        );
        if (!response.ok) return [];
        const data = await response.json();
        return (Array.isArray(data.results) ? data.results : [])
          .filter((item) => item.backdrop_path)
          .map((item) => ({ ...item, media_type: type, isDomestic: true }));
      } catch {
        return [];
      }
    };

    const loadDomestic = async () => {
      const [domesticMovies, domesticTV] = await Promise.all([
        fetchDomestic("movie"),
        fetchDomestic("tv"),
      ]);
      if (cancelled) return;
      // 国产电影与国产剧交错，取 5 条。
      const mixed = [];
      const maxLength = Math.max(domesticMovies.length, domesticTV.length);
      for (let i = 0; i < maxLength && mixed.length < 5; i += 1) {
        if (domesticMovies[i]) mixed.push(domesticMovies[i]);
        if (mixed.length < 5 && domesticTV[i]) mixed.push(domesticTV[i]);
      }
      setDomesticItems(mixed.slice(0, 5));
    };

    loadDomestic();
    return () => {
      cancelled = true;
    };
  }, []);

  // 国产 5 + 全球 5 交错（国产在前），按 type+id 去重，总数最多 10。
  const slides = (() => {
    const globalItems = (movies || [])
      .filter((item) => item.backdrop_path)
      .map((item) => ({
        ...item,
        media_type:
          item.media_type || (item.first_air_date ? "tv" : "movie"),
      }));
    const merged = [];
    const seen = new Set();
    const push = (item) => {
      const key = `${item.media_type}-${item.id}`;
      if (seen.has(key) || merged.length >= 10) return;
      seen.add(key);
      merged.push(item);
    };
    const maxLength = Math.max(domesticItems.length, globalItems.length);
    for (let i = 0; i < maxLength; i += 1) {
      if (domesticItems[i]) push(domesticItems[i]);
      if (globalItems[i]) push(globalItems[i]);
    }
    // 国产请求失败时回退纯全球数据，横幅不空白。
    return merged.length > 0 ? merged : globalItems.slice(0, 10);
  })();

  useEffect(() => {
    if (slides.length <= 1) return undefined;

    const interval = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % slides.length);
    }, 6000);

    return () => clearInterval(interval);
  }, [slides.length]);

  useEffect(() => {
    if (currentSlide >= slides.length) setCurrentSlide(0);
  }, [currentSlide, slides.length]);

  const goToSlide = (index) => {
    setCurrentSlide(index);
  };

  if (!slides.length) return null;

  const currentMovie = slides[currentSlide];
  if (!currentMovie) return null;

  const inLib = isInLibrary(
    currentMovie.id,
    currentMovie.media_type || (currentMovie.first_air_date ? "tv" : "movie"),
  );

  const title = currentMovie.title || currentMovie.name;
  const year =
    currentMovie.release_date?.substring(0, 4) ||
    currentMovie.first_air_date?.substring(0, 4) ||
    "";
  const rating = currentMovie.vote_average
    ? currentMovie.vote_average.toFixed(1)
    : null;

  return (
    <div className="banner-slider">
      {slides.map((movie, index) => {
        const isCurrent = index === currentSlide;
        const bgUrl = movie.backdrop_path
          ? `${BACKDROP_URL}${movie.backdrop_path}`
          : "";

        return (
          <div
            key={`${movie.media_type}-${movie.id}`}
            className={`banner-slide ${isCurrent ? "active" : ""}`}
            style={{
              backgroundImage: bgUrl ? `url(${bgUrl})` : "none",
            }}
          >
            {isCurrent && (
              <div className="banner-content">
                <div className="now-playing-overlay">
                  <span className="now-playing-badge">
                    <span className="now-playing-dot" />
                    {currentMovie.isDomestic ? "国产热门" : "正在热映"}
                  </span>
                </div>

                <h1 className="banner-title">{title}</h1>

                <div className="banner-meta">
                  {rating && (
                    <span className="rating">
                      <StarIcon size={14} fill="currentColor" />
                      {rating}
                    </span>
                  )}
                  {year && <span className="year">{year}</span>}
                  <span className="year">HD</span>
                </div>

                <p className="banner-description">{currentMovie.overview}</p>

                <div className="banner-buttons">
                  <a
                    href={`/watch?type=${currentMovie.media_type || (currentMovie.first_air_date ? "tv" : "movie")}&id=${currentMovie.id}`}
                    className="btn btn-primary"
                  >
                    <PlayIcon size={18} /> 播放 </a>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => onItemClick(currentMovie)}
                  >
                    <InfoIcon size={18} /> 更多 </button>
                  <button
                    type="button"
                    className={`btn ${inLib ? "btn-primary" : "btn-secondary"}`}
                    onClick={() => toggleLibrary(currentMovie)}
                    title={inLib ? "取消收藏" : "加入收藏"}
                  >
                    {inLib ? (
                      <>
                        <BookmarkCheckIcon size={18} /> 已收藏 </>
                    ) : (
                      <>
                        <BookmarkIcon size={18} /> 收藏 </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        );
      })}

      <div className="banner-dots">
        {slides.map((_, index) => (
          <button
            key={index}
            type="button"
            className={`banner-dot ${index === currentSlide ? "active" : ""}`}
            onClick={() => goToSlide(index)}
            aria-label={`转到第 ${index + 1} 张`}
          />
        ))}
      </div>
    </div>
  );
};

export default BannerSlider;
