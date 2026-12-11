const STATIONS = {
  360: "https://360zy.com/api.php/provide/vod",
  ruyi: "https://cj.rycjapi.com/api.php/provide/vod",
  modu: "https://www.mdzyapi.com/api.php/provide/vod",
  jingyu: "https://jyzyapi.com/provide/vod",
  ikun: "https://ikunzyapi.com/api.php/provide/vod",
  hongniu: "https://www.hongniuzy2.com/api.php/provide/vod",
  liangzi: "https://cj.lziapi.com/api.php/provide/vod",
};

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Max-Age": "86400",
};

const jsonResponse = (data, status = 200, extraHeaders = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...CORS_HEADERS,
      ...extraHeaders,
    },
  });

const fetchStationPage = async (apiUrl, keyword, page) => {
  const url = new URL(apiUrl);
  url.searchParams.set("ac", "detail");
  url.searchParams.set("wd", keyword);
  url.searchParams.set("pg", String(page));

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);

  try {
    const response = await fetch(url.toString(), {
      headers: {
        Accept: "application/json, text/plain, */*",
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0 Safari/537.36",
      },
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`采集站返回 HTTP ${response.status}`);
    }

    const text = await response.text();
    return JSON.parse(text);
  } finally {
    clearTimeout(timeout);
  }
};

const pickFields = (item) => ({
  vod_id: item.vod_id,
  vod_name: item.vod_name,
  vod_year: item.vod_year,
  vod_remarks: item.vod_remarks,
  vod_play_from: item.vod_play_from,
  vod_play_url: item.vod_play_url,
  type_name: item.type_name,
});

export async function onRequest(context) {
  const { request } = context;

  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  if (request.method !== "GET") {
    return jsonResponse({ message: "只支持 GET 请求。" }, 405);
  }

  const url = new URL(request.url);
  const site = url.searchParams.get("site") || "";
  const keyword = (url.searchParams.get("wd") || "").trim();
  const apiUrl = STATIONS[site];

  if (!apiUrl) {
    return jsonResponse({ message: "不支持的国内源站点。" }, 400);
  }

  if (!keyword || keyword.length > 100) {
    return jsonResponse({ message: "搜索片名不能为空且不能过长。" }, 400);
  }

  try {
    const firstPage = await fetchStationPage(apiUrl, keyword, 1);
    const pageCount = Math.min(
      Math.max(Number(firstPage.pagecount) || 1, 1),
      4,
    );

    const restPages =
      pageCount > 1
        ? await Promise.allSettled(
            Array.from({ length: pageCount - 1 }, (_, index) =>
              fetchStationPage(apiUrl, keyword, index + 2),
            ),
          )
        : [];

    const pages = [
      firstPage,
      ...restPages
        .filter((result) => result.status === "fulfilled")
        .map((result) => result.value),
    ];

    const seen = new Set();
    const list = [];

    for (const page of pages) {
      for (const item of Array.isArray(page.list) ? page.list : []) {
        const key = [
          item.vod_id || "",
          item.vod_name || "",
          item.vod_year || "",
          item.vod_play_url || "",
        ].join("|");
        if (seen.has(key)) continue;
        seen.add(key);
        list.push(pickFields(item));
        if (list.length >= 80) break;
      }
      if (list.length >= 80) break;
    }

    return jsonResponse(
      {
        code: 1,
        site,
        total: Number(firstPage.total) || list.length,
        list,
      },
      200,
      { "Cache-Control": "public, max-age=300, s-maxage=300" },
    );
  } catch (error) {
    console.error("Domestic source proxy error:", error);
    return jsonResponse(
      { message: "国内源暂时无法连接，请换一个站重试。" },
      502,
    );
  }
}
