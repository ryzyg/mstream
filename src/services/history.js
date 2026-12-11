// 搜索记录与观看记录：全部存浏览器 localStorage，无账号。
// 读写全部容错：隐私模式 / 容量满 / 数据损坏都不抛错。

export const SEARCH_HISTORY_KEY = "mstream_search_history";
export const WATCH_HISTORY_KEY = "mstream_watch_history";

const SEARCH_HISTORY_LIMIT = 10;
const WATCH_HISTORY_LIMIT = 30;

const readList = (key) => {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const writeList = (key, list) => {
  try {
    localStorage.setItem(key, JSON.stringify(list));
  } catch {
    // 隐私模式或容量满时静默放弃，不影响播放与搜索。
  }
  return list;
};

/* ---------------- 搜索记录：string[]，最新在前 ---------------- */

export const getSearchHistory = () =>
  readList(SEARCH_HISTORY_KEY).filter(
    (item) => typeof item === "string" && item.trim(),
  );

export const addSearchHistory = (keyword) => {
  const term = String(keyword || "").trim();
  if (!term) return getSearchHistory();
  const next = [
    term,
    ...getSearchHistory().filter((item) => item !== term),
  ].slice(0, SEARCH_HISTORY_LIMIT);
  return writeList(SEARCH_HISTORY_KEY, next);
};

export const removeSearchHistory = (keyword) =>
  writeList(
    SEARCH_HISTORY_KEY,
    getSearchHistory().filter((item) => item !== keyword),
  );

export const clearSearchHistory = () => writeList(SEARCH_HISTORY_KEY, []);

/* ---------------- 观看记录 ----------------
 * 条目结构：
 * {
 *   type: "movie" | "tv",
 *   id: string,            // TMDB id
 *   title: string,         // 片名
 *   posterPath: string|null,
 *   season: number|null,   // 电影为 null
 *   episode: number|null,  // 电影为 null
 *   mode: "foreign" | "domestic",
 *   station: string|null,  // 国内源站点 id，国外线路为 null
 *   progress: number,      // 国内源播放进度（秒），国外线路为 0
 *   duration: number,      // 国内源总时长（秒），未知为 0
 *   updatedAt: number,     // 毫秒时间戳
 * }
 * 按 type+id 去重，最新观看在前。
 */

const isValidWatchEntry = (entry) =>
  entry &&
  (entry.type === "movie" || entry.type === "tv") &&
  entry.id !== undefined &&
  entry.id !== null &&
  String(entry.id) !== "";

export const getWatchHistory = () =>
  readList(WATCH_HISTORY_KEY).filter(isValidWatchEntry);

export const getWatchEntry = (type, id) =>
  getWatchHistory().find(
    (entry) => entry.type === type && String(entry.id) === String(id),
  ) || null;

// 合并写入：只更新传入字段，未传字段保留旧值；条目移到最前。
export const upsertWatchHistory = (patch) => {
  if (!isValidWatchEntry(patch)) return getWatchHistory();

  const list = getWatchHistory();
  const existing = list.find(
    (entry) =>
      entry.type === patch.type && String(entry.id) === String(patch.id),
  );

  const merged = {
    type: patch.type,
    id: String(patch.id),
    title: "",
    posterPath: null,
    season: null,
    episode: null,
    mode: "foreign",
    station: null,
    progress: 0,
    duration: 0,
    ...(existing || {}),
    ...patch,
    id: String(patch.id),
    updatedAt: Date.now(),
  };

  const next = [
    merged,
    ...list.filter(
      (entry) =>
        !(entry.type === patch.type && String(entry.id) === String(patch.id)),
    ),
  ].slice(0, WATCH_HISTORY_LIMIT);

  return writeList(WATCH_HISTORY_KEY, next);
};

export const removeWatchHistory = (type, id) =>
  writeList(
    WATCH_HISTORY_KEY,
    getWatchHistory().filter(
      (entry) => !(entry.type === type && String(entry.id) === String(id)),
    ),
  );

export const clearWatchHistory = () => writeList(WATCH_HISTORY_KEY, []);
