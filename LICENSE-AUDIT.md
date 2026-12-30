# Licence audit (2026-12-22) — before wider sharing

Status: OK = fine for free, non-commercial sharing with attribution. WATCH = fine today, needs action when the user base or revenue grows. ACTION = do before publishing widely.

| Item | Licence / terms | Status | What to do |
|---|---|---|---|
| Adhan sound (`adhan.ogg`, `adhan_fajr.ogg`) | Recorded by the muezzin Ihab ben Ridha ben Amer Ammamou and used with his permission (his spoken permission is published: `docs/muezzin-permission.ogg`) | OK | Also get a written, signed permission. |
| Cairo font | SIL OFL 1.1 | OK | Keep credit. |
| Leaflet, ZXing, Capacitor, emergency-numbers | BSD-2 / Apache-2.0 / MIT | OK | Keep credit. |
| Quran text (Tanzil via AlQuran.cloud) | CC BY 3.0; text must not be altered; credit + link to tanzil.net required | ACTION | Show credit and link inside the app (currently only on GitHub CREDITS.md). |
| Quran audio (cdn.islamic.network) | Free CDN for the community; reciters keep their rights; terms are non-commercial in spirit | WATCH | Fine free. Before any paid/ads version, get written permission or use licensed audio. Credit islamic.network in-app. |
| Tafsir (Muyassar, Jalalayn via AlQuran.cloud) | Classical texts served by AlQuran.cloud; publisher terms not explicit | WATCH | Keep attribution; confirm with AlQuran.cloud before monetising. |
| Aladhan API (prayer times, Hijri) | Free, no key; heavy use should be discussed with them | WATCH | Fine now. Offline calculation inside the app removes the dependency and the risk. |
| Open-Meteo (weather, marine) | Free for NON-commercial use, CC BY 4.0 attribution | WATCH | Attribute in-app. Needs their paid plan once the app earns money. |
| OpenStreetMap tiles (tile.openstreetmap.org) | Tile usage policy: no heavy use, no bulk, must identify the app; no SLA | ACTION/WATCH | OK for a few friends. Beyond that use a provider with a free tier and key (e.g. MapTiler/Stadia) or vector tiles. Credit "© OpenStreetMap contributors" is on the map. |
| Nominatim (city search) | Max 1 req/s, no autocomplete, identify the app | OK | Search runs only on submit. Keep it that way. |
| Overpass mirrors (places) | Fair use, no SLA | WATCH | Several mirrors are used, which spreads the load. |
| NASA GIBS | Public domain / NASA open data | OK | Credit. |
| OpenSeaMap | Open data, credit | OK | Credit. |
| RainViewer radar | Free API for personal/educational use; commercial use needs a licence | WATCH | Fine free. Replace or license before monetising. |
| Open Food Facts | ODbL (database) + CC BY-SA (images); credit required; send an identifying User-Agent | ACTION | Add in-app credit. Product halal/health notes stay "advisory only". |
| YouTube Makkah live stream | Embedded through YouTube's official player (allowed by YouTube ToS); the owner can disable embedding | WATCH | Keep the "open in YouTube" fallback. |
| App logo | Supplied by the owner (AI-generated image) | WATCH | Owner must confirm they may use it commercially; AI images may not be protected by copyright. |
| Name "مِشكاة" (Mishkat, renamed from "نور الإسلام") | Availability not checked | WATCH | Search the Play Store / App Store for a clash before publishing. |
| Store rules | Google Play and App Store accept religious content; need privacy policy (exists) and data-safety form | later | Complete when publishing. |

Summary: nothing blocks sharing a free, ad-free app with friends. Three things to do first: in-app credits (Tanzil, islamic.network, Open-Meteo, Open Food Facts), verify the logo rights, and stop treating OSM tiles / RainViewer / Open-Meteo / islamic.network audio as permanent once the project earns money.
