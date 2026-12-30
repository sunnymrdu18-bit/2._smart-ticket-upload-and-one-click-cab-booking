import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";

const app = express();
const PORT = process.env.PORT || 5000;
app.use(helmet());
app.use(cors({ origin: process.env.CLIENT_ORIGIN || "http://localhost:5173" }));
app.use(express.json({ limit: "20kb" }));
app.use("/api/", rateLimit({ windowMs: 60_000, limit: 20, standardHeaders: "draft-7", legacyHeaders: false }));

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
let lastLookup = 0;
async function osmFetch(url) {
  const wait = Math.max(0, 1100 - (Date.now() - lastLookup));
  if (wait) await sleep(wait);
  lastLookup = Date.now();
  const response = await fetch(url, {
    headers: { "User-Agent": "SmartRouteAI-HackathonPrototype/1.0 (contact: add-your-email@example.com)" },
    signal: AbortSignal.timeout(15000)
  });
  if (!response.ok) throw new Error(`Map service returned ${response.status}`);
  return response.json();
}

app.get("/api/health", (_req, res) => res.json({ status: "ok", service: "SmartRoute AI API" }));

app.post("/api/stations/nearby", async (req, res) => {
  try {
    const destination = String(req.body?.destination || "").trim();
    if (destination.length < 3 || destination.length > 160) {
      return res.status(400).json({ error: "Enter a destination between 3 and 160 characters." });
    }

    const geoUrl = new URL("https://nominatim.openstreetmap.org/search");
    geoUrl.search = new URLSearchParams({ q: destination, format: "jsonv2", limit: "1", addressdetails: "1" }).toString();
    const places = await osmFetch(geoUrl);
    if (!places.length) return res.status(404).json({ error: "Destination could not be located. Include the city or region." });

    const { lat, lon, display_name } = places[0];
    const radius = 12000;
    const query = `[out:json][timeout:20];(node["amenity"="bus_station"](around:${radius},${lat},${lon});way["amenity"="bus_station"](around:${radius},${lat},${lon});relation["amenity"="bus_station"](around:${radius},${lat},${lon});node["highway"="bus_stop"](around:${radius},${lat},${lon}););out center tags;`;
    const overpassUrl = "https://overpass-api.de/api/interpreter?data=" + encodeURIComponent(query);
    const result = await osmFetch(overpassUrl);

    const stations = (result.elements || []).map(el => {
      const pointLat = el.lat ?? el.center?.lat;
      const pointLon = el.lon ?? el.center?.lon;
      if (pointLat == null || pointLon == null) return null;
      const tags = el.tags || {};
      const name = tags.name || tags["name:en"] || (tags.highway === "bus_stop" ? "Bus stop (name unavailable)" : "Bus station");
      return {
        id: `${el.type}-${el.id}`,
        name,
        type: tags.amenity === "bus_station" ? "Bus station" : "Bus stop",
        lat: Number(pointLat),
        lon: Number(pointLon),
        distanceKm: haversine(Number(lat), Number(lon), Number(pointLat), Number(pointLon)).toFixed(1)
      };
    }).filter(Boolean);

    const unique = [...new Map(stations.map(s => [`${s.name}-${s.lat.toFixed(4)}-${s.lon.toFixed(4)}`, s])).values()]
      .sort((a, b) => Number(a.distanceKm) - Number(b.distanceKm)).slice(0, 8);

    res.json({
      destination: display_name,
      destinationCoordinates: { lat: Number(lat), lon: Number(lon) },
      radiusMeters: radius,
      stations: unique
    });
  } catch (error) {
    console.error("Station lookup failed:", error.message);
    res.status(502).json({ error: "Map lookup is temporarily unavailable. Please retry in a moment." });
  }
});

function haversine(lat1, lon1, lat2, lon2) {
  const rad = d => d * Math.PI / 180;
  const dLat = rad(lat2 - lat1), dLon = rad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

app.listen(PORT, () => console.log(`SmartRoute API listening on http://localhost:${PORT}`));