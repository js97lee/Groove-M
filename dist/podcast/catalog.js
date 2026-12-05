window.GrooveCatalog = (() => {
  const ENDPOINT = "https://itunes.apple.com/lookup?id=6819118467&entity=podcastEpisode&country=kr&limit=8";
  function validHttps(value) {
    try { return new URL(value).protocol === "https:"; } catch { return false; }
  }
  function validEpisode(e) {
    return e && typeof e.id === "string" && typeof e.title === "string" && Number.isFinite(Date.parse(e.date)) &&
      e.seconds > 0 && validHttps(e.audio) && validHttps(e.url) && Array.isArray(e.stories);
  }
  function normalize(data) {
    const items = [];
    for (const row of data.results || []) {
      if (row.collectionId !== 6819118467 || row.kind !== "podcast-episode") continue;
      const stories = Array.from((row.description || "").matchAll(/(?:^|\n)\s*\d+[.)]\s*([^\n]+)\s*\n\s*(https:\/\/(?:www\.)?aib\.vote\/news\/[^\s<>]+)/g),
        match => ({title:match[1].trim(),url:match[2]})).slice(0,15);
      const e = {id:String(row.trackId), title:row.trackName, date:row.releaseDate, seconds:Math.round(row.trackTimeMillis/1000), audio:row.episodeUrl, url:row.trackViewUrl, stories};
      if (validEpisode(e) && !items.some(other => other.id === e.id)) items.push(e);
    }
    return items.sort((a,b) => Date.parse(b.date)-Date.parse(a.date));
  }
  async function latest(signal) {
    const response = await fetch(ENDPOINT, {signal, cache:"no-store", credentials:"omit"});
    if (!response.ok) throw Error("catalog");
    const list = normalize(await response.json());
    if (!list.length) throw Error("empty catalog");
    return list;
  }
  return {validHttps, validEpisode, latest};
})();
