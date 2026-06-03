const { successResponse, errorResponse } = require("../utils/response");
const { parsePrompt } = require("../services/prompt-parser.service");
const {
  geocodeAddress,
  getDirections,
  nearbySearch,
  textSearch,
  placeDetails,
} = require("../services/google-maps.service");

function isValidCoordinate(value) {
  return (
    value &&
    typeof value.lat === "number" &&
    typeof value.lng === "number" &&
    value.lat >= -90 &&
    value.lat <= 90 &&
    value.lng >= -180 &&
    value.lng <= 180
  );
}

function buildOpenGoogleMapsUrl({ origin, destination }) {
  return (
    `https://www.google.com/maps/dir/?api=1` +
    `&origin=${encodeURIComponent(`${origin.lat},${origin.lng}`)}` +
    `&destination=${encodeURIComponent(destination.formatted_address || destination.name)}` +
    `&destination_place_id=${encodeURIComponent(destination.place_id)}`
  );
}

async function handleDirection({ parsedPrompt, origin, travel_mode }) {
  const destination = await geocodeAddress(parsedPrompt.destination);

  const finalTravelMode = travel_mode || parsedPrompt.travel_mode || "driving";

  const route = await getDirections({
    origin,
    destinationPlaceId: destination.place_id,
    travelMode: finalTravelMode,
  });

  return {
    intent: "direction",
    destination_query: parsedPrompt.destination,
    nearby_query: "",
    search_query: "",
    detail_query: "",
    travel_mode: finalTravelMode,
    origin,
    destination,
    places: [],
    place_detail: null,
    route,
    open_google_maps_url: buildOpenGoogleMapsUrl({ origin, destination }),
  };
}

async function handleNearbySearch({ parsedPrompt, origin, travel_mode }) {
  const places = await nearbySearch({
    origin,
    query: parsedPrompt.query,
    radius: parsedPrompt.radius || 1500,
  });

  const selectedPlace = places[0];

  const finalTravelMode = travel_mode || parsedPrompt.travel_mode || "driving";

  const route = await getDirections({
    origin,
    destinationPlaceId: selectedPlace.place_id,
    travelMode: finalTravelMode,
  });

  return {
    intent: "nearby_search",
    destination_query: selectedPlace.name,
    nearby_query: parsedPrompt.query,
    search_query: "",
    detail_query: "",
    travel_mode: finalTravelMode,
    radius: parsedPrompt.radius || 1500,
    origin,
    destination: selectedPlace,
    places,
    place_detail: null,
    route,
    open_google_maps_url: buildOpenGoogleMapsUrl({
      origin,
      destination: selectedPlace,
    }),
  };
}

async function handlePlaceSearch({ parsedPrompt, origin }) {
  const places = await textSearch({
    query: parsedPrompt.query,
    origin,
  });

  return {
    intent: "place_search",
    destination_query: "",
    nearby_query: "",
    search_query: parsedPrompt.query,
    detail_query: "",
    travel_mode: parsedPrompt.travel_mode || "driving",
    origin,
    destination: places[0],
    places,
    place_detail: null,
    route: null,
    open_google_maps_url: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(parsedPrompt.query)}`,
  };
}

async function handlePlaceDetail({ parsedPrompt, origin }) {
  const places = await textSearch({
    query: parsedPrompt.query,
    origin,
  });

  const selectedPlace = places[0];
  const detail = await placeDetails(selectedPlace.place_id);

  return {
    intent: "place_detail",
    destination_query: "",
    nearby_query: "",
    search_query: "",
    detail_query: parsedPrompt.query,
    travel_mode: parsedPrompt.travel_mode || "driving",
    origin,
    destination: detail,
    places: [selectedPlace],
    place_detail: detail,
    route: null,
    open_google_maps_url:
      detail.google_maps_url ||
      `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(detail.name)}`,
  };
}

async function getDirectionsController(req, res) {
  try {
    const { prompt, origin, travel_mode } = req.body;

    if (!prompt) {
      return errorResponse(res, 400, "Prompt is required");
    }

    if (!isValidCoordinate(origin)) {
      return errorResponse(res, 400, "Origin must contain valid lat and lng");
    }

    const parsedPrompt = await parsePrompt(prompt);

    let data;

    if (parsedPrompt.intent === "direction") {
      data = await handleDirection({ parsedPrompt, origin, travel_mode });
    } else if (parsedPrompt.intent === "nearby_search") {
      data = await handleNearbySearch({ parsedPrompt, origin, travel_mode });
    } else if (parsedPrompt.intent === "place_search") {
      data = await handlePlaceSearch({ parsedPrompt, origin });
    } else if (parsedPrompt.intent === "place_detail") {
      data = await handlePlaceDetail({ parsedPrompt, origin });
    } else {
      return errorResponse(res, 400, "Unsupported intent");
    }

    return successResponse(res, {
      original_prompt: prompt,
      parsed_prompt: parsedPrompt,
      ...data,
    });
  } catch (error) {
    console.error(error);
    return errorResponse(res, 500, error.message || "Internal server error");
  }
}

module.exports = {
  getDirections: getDirectionsController,
};