import { copyFile, mkdir } from "node:fs/promises";
import { pathToFileURL } from "node:url";

export const publicFiles = ["index.html", "share.html", "planner.js", "share.js", "schedule.css", "planner.css",
  "tripView.js", "tripCovers.js", "tripCoordinates.js", "checklist.js", "demo.js", "offline.js", "offline-worker.js"];

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await mkdir(new URL("../public/", import.meta.url), { recursive: true });
  await Promise.all(publicFiles.map(file => copyFile(new URL("../" + file, import.meta.url),
    new URL("../public/" + file, import.meta.url))));
}
