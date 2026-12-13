/* eslint-disable no-restricted-globals */
import { precacheAndRoute } from "workbox-precaching";

// CRA injects compiled bundles. Files copied directly from public need separate entries.
const metadata = ["manifest.json", "logo192.png", "logo512.png", "favicon.ico"]
  .map(url => ({ url, revision: "0.2.0" }));

// Keep active exams on the current version until all timer tabs close.
precacheAndRoute([...self.__WB_MANIFEST, ...metadata], { directoryIndex: "index.html" });
