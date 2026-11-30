export function getTripCoordinates(link) {
  try {
    const url = new URL(link);
    if (!["http:", "https:"].includes(url.protocol)) return null;
    const pair = (url.searchParams.get("query") ?? url.searchParams.get("q") ?? "")
      .match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/);
    if (!pair) return null;
    const lat = Number(pair[1]), lng = Number(pair[2]);
    return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? [lat, lng] : null;
  } catch {
    return null;
  }
}
