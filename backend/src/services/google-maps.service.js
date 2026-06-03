const GOOGLE_MAPS_API_KEY = process.env.GOOGLE_MAPS_API_KEY;
const GOOGLE_MAPS_REGION = process.env.GOOGLE_MAPS_REGION || "id";

function ensureApiKey() {
  if (!GOOGLE_MAPS_API_KEY) {
    throw new Error("GOOGLE_MAPS_API_KEY is not configured");
  }
}

async function geocodeAddress(address) {
  ensureApiKey();

  const url = new URL("https://maps.googleapis.com/maps/api/geocode/json");

  url.searchParams.set("address", address);
  url.searchParams.set("region", GOOGLE_MAPS_REGION);
  url.searchParams.set("key", GOOGLE_MAPS_API_KEY);

  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`Geocoding API HTTP error: ${response.status}`);
  }

  const data = await response.json();

  if (data.status !== "OK" || !data.results || data.results.length === 0) {
    throw new Error(`Geocoding failed: ${data.status}`);
  }

  const result = data.results[0];

  return {
    name: result.formatted_address,
    formatted_address: result.formatted_address,
    place_id: result.place_id,
    location: {
      lat: result.geometry.location.lat,
      lng: result.geometry.location.lng,
    },
  };
}

async function getDirections({ origin, destinationPlaceId, travelMode = "driving" }) {
  ensureApiKey();

  const url = new URL("https://maps.googleapis.com/maps/api/directions/json");

  url.searchParams.set("origin", `${origin.lat},${origin.lng}`);
  url.searchParams.set("destination", `place_id:${destinationPlaceId}`);
  url.searchParams.set("mode", travelMode);
  url.searchParams.set("region", GOOGLE_MAPS_REGION);
  url.searchParams.set("key", GOOGLE_MAPS_API_KEY);

  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`Directions API HTTP error: ${response.status}`);
  }

  const data = await response.json();

  if (data.status !== "OK" || !data.routes || data.routes.length === 0) {
    throw new Error(`Directions failed: ${data.status}`);
  }

  const route = data.routes[0];
  const leg = route.legs[0];

  return {
    summary: route.summary,
    overview_polyline: route.overview_polyline?.points || null,
    bounds: route.bounds,
    distance: leg.distance,
    duration: leg.duration,
    start_address: leg.start_address,
    end_address: leg.end_address,
    start_location: leg.start_location,
    end_location: leg.end_location,
    steps: leg.steps.map((step) => ({
      instruction: step.html_instructions,
      distance: step.distance,
      duration: step.duration,
      start_location: step.start_location,
      end_location: step.end_location,
      polyline: step.polyline?.points || null,
      travel_mode: step.travel_mode,
    })),
  };
}

async function nearbySearch({ origin, query, radius = 1500 }) {
  ensureApiKey();

  const url = new URL("https://maps.googleapis.com/maps/api/place/nearbysearch/json");

  url.searchParams.set("location", `${origin.lat},${origin.lng}`);
  url.searchParams.set("radius", String(radius));
  url.searchParams.set("keyword", query);
  url.searchParams.set("key", GOOGLE_MAPS_API_KEY);

  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`Places Nearby Search HTTP error: ${response.status}`);
  }

  const data = await response.json();

  if (data.status !== "OK" || !data.results || data.results.length === 0) {
    throw new Error(`Nearby Search failed: ${data.status}`);
  }

  return data.results.slice(0, 5).map((place) => ({
    name: place.name,
    formatted_address: place.vicinity || "",
    place_id: place.place_id,
    rating: place.rating || null,
    user_ratings_total: place.user_ratings_total || 0,
    location: {
      lat: place.geometry.location.lat,
      lng: place.geometry.location.lng,
    },
  }));
}

async function textSearch({ query, origin = null }) {
  ensureApiKey();

  const url = new URL("https://maps.googleapis.com/maps/api/place/textsearch/json");

  url.searchParams.set("query", query);
  url.searchParams.set("region", GOOGLE_MAPS_REGION);
  url.searchParams.set("key", GOOGLE_MAPS_API_KEY);

  if (origin) {
    url.searchParams.set("location", `${origin.lat},${origin.lng}`);
    url.searchParams.set("radius", "50000");
  }

  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`Places Text Search HTTP error: ${response.status}`);
  }

  const data = await response.json();

  if (data.status !== "OK" || !data.results || data.results.length === 0) {
    throw new Error(`Text Search failed: ${data.status}`);
  }

  return data.results.slice(0, 5).map((place) => ({
    name: place.name,
    formatted_address: place.formatted_address || place.vicinity || "",
    place_id: place.place_id,
    rating: place.rating || null,
    user_ratings_total: place.user_ratings_total || 0,
    location: {
      lat: place.geometry.location.lat,
      lng: place.geometry.location.lng,
    },
  }));
}

async function placeDetails(placeId) {
  ensureApiKey();

  const url = new URL("https://maps.googleapis.com/maps/api/place/details/json");

  url.searchParams.set("place_id", placeId);
  url.searchParams.set(
    "fields",
    [
      "name",
      "formatted_address",
      "place_id",
      "geometry",
      "rating",
      "user_ratings_total",
      "formatted_phone_number",
      "international_phone_number",
      "opening_hours",
      "website",
      "url",
      "types",
    ].join(",")
  );
  url.searchParams.set("key", GOOGLE_MAPS_API_KEY);

  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`Place Details HTTP error: ${response.status}`);
  }

  const data = await response.json();

  if (data.status !== "OK" || !data.result) {
    throw new Error(`Place Details failed: ${data.status}`);
  }

  const place = data.result;

  return {
    name: place.name,
    formatted_address: place.formatted_address || "",
    place_id: place.place_id,
    rating: place.rating || null,
    user_ratings_total: place.user_ratings_total || 0,
    phone_number: place.formatted_phone_number || place.international_phone_number || "",
    website: place.website || "",
    google_maps_url: place.url || "",
    opening_hours: place.opening_hours?.weekday_text || [],
    types: place.types || [],
    location: {
      lat: place.geometry.location.lat,
      lng: place.geometry.location.lng,
    },
  };
}

module.exports = {
  geocodeAddress,
  getDirections,
  nearbySearch,
  textSearch,
  placeDetails,
};