import { useEffect, useRef, useState } from "react";
import { setOptions, importLibrary } from "@googlemaps/js-api-loader";
import "./App.css";

const defaultCenter = {
  lat: -6.2,
  lng: 106.816666,
};

let googleMapsOptionsHasBeenSet = false;

function App() {
  const mapRef = useRef(null);

  const mapInstanceRef = useRef(null);
  const originMarkerRef = useRef(null);
  const destinationMarkerRef = useRef(null);
  const placeMarkersRef = useRef([]);
  const routePolylineRef = useRef(null);

  const MapClassRef = useRef(null);
  const MarkerClassRef = useRef(null);
  const PolylineClassRef = useRef(null);
  const LatLngBoundsClassRef = useRef(null);
  const geometryEncodingRef = useRef(null);

  const [prompt, setPrompt] = useState("nearest restaurant");
  const [message, setMessage] = useState("Loading Google Maps...");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);

  useEffect(() => {
    let isMounted = true;

    async function initMap() {
      try {
        const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
        const mapId = import.meta.env.VITE_GOOGLE_MAPS_MAP_ID;

        if (!apiKey || !mapId) {
          throw new Error("setup not configured");
        }

        if (!googleMapsOptionsHasBeenSet) {
          setOptions({
            key: apiKey,
            v: "weekly",
            language: "id",
            region: "ID",
          });

          googleMapsOptionsHasBeenSet = true;
        }

        const mapsLibrary = await importLibrary("maps");
        const markerLibrary = await importLibrary("marker");
        const geometryLibrary = await importLibrary("geometry");
        const coreLibrary = await importLibrary("core");

        if (!isMounted) {
          return;
        }

        MapClassRef.current = mapsLibrary.Map;
        MarkerClassRef.current = markerLibrary.AdvancedMarkerElement;
        PolylineClassRef.current = mapsLibrary.Polyline;
        LatLngBoundsClassRef.current = coreLibrary.LatLngBounds;
        geometryEncodingRef.current = geometryLibrary.encoding;

        mapInstanceRef.current = new MapClassRef.current(mapRef.current, {
          center: defaultCenter,
          zoom: 13,
          mapId,
          streetViewControl: false,
          mapTypeControl: false,
          fullscreenControl: true,
        });

        setMessage("Google Maps loaded.");
      } catch (error) {
        console.error(error);
        setMessage(`Failed to load Google Maps: ${error.message}`);
      }
    }

    initMap();

    return () => {
      isMounted = false;
    };
  }, []);

  function getCurrentLocation() {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error("Browser does not support geolocation"));
        return;
      }

      navigator.geolocation.getCurrentPosition(
        (position) => {
          resolve({
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          });
        },
        () => {
          reject(new Error("Location permission denied by user"));
        },
        {
          enableHighAccuracy: true,
          timeout: 15000,
          maximumAge: 0,
        }
      );
    });
  }

  async function fetchMapsResult(userOrigin) {
    const response = await fetch(
      `${import.meta.env.VITE_BACKEND_URL}/api/maps/directions`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          prompt,
          origin: userOrigin,
        }),
      }
    );

    const json = await response.json();

    if (!response.ok || !json.success) {
      throw new Error(json.message || "Failed to fetch data from server");
    }

    return json.data;
  }

  function clearMapObjects() {
    if (originMarkerRef.current) {
      originMarkerRef.current.map = null;
      originMarkerRef.current = null;
    }

    if (destinationMarkerRef.current) {
      destinationMarkerRef.current.map = null;
      destinationMarkerRef.current = null;
    }

    placeMarkersRef.current.forEach((marker) => {
      marker.map = null;
    });

    placeMarkersRef.current = [];

    if (routePolylineRef.current) {
      routePolylineRef.current.setMap(null);
      routePolylineRef.current = null;
    }
  }

  function createMarker({ position, title }) {
    const MarkerClass = MarkerClassRef.current;
    const map = mapInstanceRef.current;

    return new MarkerClass({
      position,
      map,
      title,
    });
  }

  function fitBounds(points) {
    const map = mapInstanceRef.current;
    const LatLngBoundsClass = LatLngBoundsClassRef.current;

    if (!map || !LatLngBoundsClass || !points.length) {
      return;
    }

    const bounds = new LatLngBoundsClass();

    points.forEach((point) => {
      bounds.extend(point);
    });

    map.fitBounds(bounds);
  }

  function renderRoute(data) {
    const map = mapInstanceRef.current;
    const PolylineClass = PolylineClassRef.current;
    const encoding = geometryEncodingRef.current;

    if (!map || !PolylineClass || !encoding) {
      throw new Error("Google Maps isn't ready yet");
    }

    const origin = data.origin;
    const destination = data.destination.location;

    originMarkerRef.current = createMarker({
      position: origin,
      title: "Your Location",
    });

    destinationMarkerRef.current = createMarker({
      position: destination,
      title: data.destination.name || data.destination.formatted_address,
    });

    if (data.route?.overview_polyline) {
      const decodedPath = encoding.decodePath(data.route.overview_polyline);

      routePolylineRef.current = new PolylineClass({
        path: decodedPath,
        geodesic: true,
        strokeOpacity: 1,
        strokeWeight: 5,
      });

      routePolylineRef.current.setMap(map);

      fitBounds([...decodedPath, origin, destination]);
    } else {
      fitBounds([origin, destination]);
    }
  }

  function renderPlaces(data) {
    if (!data.places || data.places.length === 0) {
      return;
    }

    const points = [];

    data.places.forEach((place) => {
      if (!place.location) {
        return;
      }

      const marker = createMarker({
        position: place.location,
        title: place.name,
      });

      placeMarkersRef.current.push(marker);
      points.push(place.location);
    });

    if (data.origin) {
      originMarkerRef.current = createMarker({
        position: data.origin,
        title: "Your Location",
      });

      points.push(data.origin);
    }

    fitBounds(points);
  }

  function renderDetail(data) {
    const detail = data.place_detail || data.destination;

    if (!detail?.location) {
      return;
    }

    destinationMarkerRef.current = createMarker({
      position: detail.location,
      title: detail.name,
    });

    fitBounds([detail.location]);
  }

  function renderMapResult(data) {
    clearMapObjects();

    if (data.intent === "direction" || data.intent === "nearby_search") {
      renderRoute(data);
      return;
    }

    if (data.intent === "place_search") {
      renderPlaces(data);
      return;
    }

    if (data.intent === "place_detail") {
      renderDetail(data);
    }
  }

  async function handleSubmit() {
    try {
      setLoading(true);
      setResult(null);

      if (!prompt.trim()) {
        setMessage("Prompt cannot be empty");
        return;
      }

      if (!mapInstanceRef.current) {
        setMessage("Google Maps isn't ready yet");
        return;
      }

      setMessage("Retrieving user location...");
      const userOrigin = await getCurrentLocation();

      setMessage("Processing prompt and fetching Google Maps data...");
      const data = await fetchMapsResult(userOrigin);

      renderMapResult(data);

      setResult(data);
      setMessage("Successfully processed request.");
    } catch (error) {
      console.error(error);
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="container">
      <h1>Ollama Google Maps Assistant</h1>

      <p className="subtitle">
        Example prompts: <b>direction to Monas</b>, <b>nearest restaurant</b>,{" "}
        <b>find hotel in Surabaya</b>, <b>rating of Grand Indonesia</b>
      </p>

      <div className="form">
        <input
          value={prompt}
          onChange={(event) => setPrompt(event.target.value)}
          placeholder="Enter prompt"
        />

        <button onClick={handleSubmit} disabled={loading}>
          {loading ? "Loading..." : "Submit"}
        </button>
      </div>

      {message && <div className="message">{message}</div>}

      {result && (
        <div className="card">
          {/* <p><b>Intent:</b> {result.intent}</p>

          {result.parsed_prompt && (
            <p>
              <b>Parsed Prompt:</b>{" "}
              {JSON.stringify(result.parsed_prompt)}
            </p>
          )} */}

          {result.destination && (
            <>
              <p><b>Destination:</b> {result.destination.name || result.destination.formatted_address}</p>
              <p><b>Address:</b> {result.destination.formatted_address}</p>
            </>
          )}

          {result.route && (
            <>
              <p><b>Distance:</b> {result.route.distance?.text}</p>
              <p><b>Duration:</b> {result.route.duration?.text}</p>
              <p><b>Travel Mode:</b> {result.travel_mode}</p>
            </>
          )}

          {result.place_detail && (
            <>
              <p><b>Rating:</b> {result.place_detail.rating || "-"}</p>
              <p><b>Total Reviews:</b> {result.place_detail.user_ratings_total || 0}</p>
              <p><b>Phone:</b> {result.place_detail.phone_number || "-"}</p>
              <p><b>Website:</b> {result.place_detail.website || "-"}</p>

              {result.place_detail.opening_hours?.length > 0 && (
                <div>
                  <b>Opening Hours:</b>
                  <ul>
                    {result.place_detail.opening_hours.map((item, index) => (
                      <li key={index}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}

          {result.places?.length > 0 && (
            <div>
              <b>Places:</b>
              <ol>
                {result.places.map((place) => (
                  <li key={place.place_id}>
                    {place.name} — {place.formatted_address}{" "}
                    {place.rating ? `(Rating: ${place.rating})` : ""}
                  </li>
                ))}
              </ol>
            </div>
          )}

          {result.open_google_maps_url && (
            <a href={result.open_google_maps_url} target="_blank" rel="noreferrer">
              Open in Google Maps
            </a>
          )}
        </div>
      )}

      <div ref={mapRef} className="map" />
    </div>
  );
}

export default App;