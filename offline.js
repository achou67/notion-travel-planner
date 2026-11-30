const storageKey = "notion-travel-planner.offline.v1";

export function readOfflineTrips() {
  try {
    const rows = JSON.parse(localStorage.getItem(storageKey) ?? "[]");
    return Array.isArray(rows) ? rows.filter(row => row?.trip?.id && Array.isArray(row.trip.events)) : [];
  } catch {
    return [];
  }
}

export async function saveOfflineTrip(trip) {
  await navigator.serviceWorker.register("/offline-worker.js");
  await navigator.serviceWorker.ready;
  const trips = readOfflineTrips().filter(row => row.trip.id !== trip.id);
  const { notionUrl, expenseUrl, albumUrl, ...snapshot } = trip;
  localStorage.setItem(storageKey, JSON.stringify([...trips, { trip: snapshot }]));
}

export function removeOfflineTrip(id) {
  localStorage.setItem(storageKey, JSON.stringify(readOfflineTrips().filter(row => row.trip.id !== id)));
}
