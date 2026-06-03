# AI Google Maps Assistant

AI Google Maps Assistant is a web application that allows users to interact with Google Maps using natural language prompts. The application can understand user requests such as directions, nearby places, place search, and place details using a local LLM through Open WebUI.

## Features

* Natural language prompt input
* Local LLM integration using Open WebUI
* Google Maps route direction
* Nearby place search
* Place search by keyword or city
* Place detail lookup
* Interactive map rendering
* Route visualization using polyline
* User current location detection
* Open selected location in Google Maps

## Supported Prompt Examples

```txt
arah ke Monas
show me direction to Grand Indonesia
restoran terdekat
cafe near me
cari hotel di Surabaya
rating Grand Indonesia
jam buka Tunjungan Plaza
detail Tunjungan Plaza
```

## Supported Intents

The backend supports four main intent types:

| Intent          | Description                                    | Example                  |
| --------------- | ---------------------------------------------- | ------------------------ |
| `direction`     | Get route direction to a specific place        | `arah ke Monas`          |
| `nearby_search` | Search nearby places based on current location | `restoran terdekat`      |
| `place_search`  | Search places by keyword or city               | `cari hotel di Surabaya` |
| `place_detail`  | Get detailed information about a place         | `rating Grand Indonesia` |

## Tech Stack

### Frontend

* React 19
* Vite
* Google Maps JavaScript API
* `@googlemaps/js-api-loader`

### Backend

* Node.js
* Express.js
* Open WebUI API
* Google Maps Platform APIs

### Google Maps Platform APIs

* Maps JavaScript API
* Directions API
* Geocoding API
* Places API

### Local LLM

* Open WebUI
* Ollama model through Open WebUI, for example `llama3.1:8b`

## System Architecture

```txt
User
  ↓
Frontend React App
  ↓
Backend Express API
  ↓
Open WebUI Local LLM
  ↓
Google Maps Platform API
  ↓
Backend Response
  ↓
Frontend Map Rendering
```

## How It Works

1. User enters a natural language prompt.
2. Frontend gets the user's current location using browser geolocation.
3. Frontend sends the prompt and current location to the backend.
4. Backend sends the prompt to Open WebUI.
5. Open WebUI returns structured JSON containing intent, destination, query, travel mode, and radius.
6. Backend calls the required Google Maps Platform API based on the intent.
7. Backend returns map data, route data, places, or place details.
8. Frontend renders markers, routes, and place information on Google Maps.

## Project Structure

```txt
maps-ai-direction/
├── backend/
│   ├── package.json
│   ├── .env
│   └── src/
│       ├── index.js
│       ├── routes/
│       │   └── maps.route.js
│       ├── controllers/
│       │   └── maps.controller.js
│       ├── services/
│       │   ├── google-maps.service.js
│       │   └── prompt-parser.service.js
│       └── utils/
│           └── response.js
│
└── frontend/
    ├── package.json
    ├── .env
    └── src/
        ├── main.jsx
        ├── App.jsx
        └── App.css
```

## Requirements

Before running this project, make sure you have:

* Node.js installed
* Open WebUI running
* A local LLM model available in Open WebUI
* Google Maps Platform API key
* Google Maps Map ID
* Browser location permission enabled

## Google Cloud Setup

Enable the following APIs in Google Cloud Console:

```txt
Maps JavaScript API
Directions API
Geocoding API
Places API
```

## Open WebUI Service Setup with Docker

This project uses Open WebUI as the local LLM service. Open WebUI is used by the backend to process natural language prompts and convert them into structured JSON data such as intent, destination, query, travel mode, and radius.

The Open WebUI service is running with Docker and includes Ollama support.

### Run Open WebUI with Ollama

```bash
docker run -d \
  -p 3000:8080 \
  --gpus=all \
  -e ENABLE_API_KEY=true \
  -v open-webui:/app/backend/data \
  -v ollama:/root/.ollama \
  --name open-webui-ollama \
  --restart always \
  ghcr.io/open-webui/open-webui:ollama
```

### Open WebUI URL

After the container is running, Open WebUI can be accessed from:

```txt
http://localhost:3000
```

The container maps:

```txt
Host port: 3000
Container port: 8080
```

Because of this Docker port mapping, the backend must use:

```env
OPEN_WEBUI_BASE_URL=http://localhost:3000
```

### Enable API Key

This project uses:

```bash
-e ENABLE_API_KEY=true
```

It means Open WebUI API access requires an API key.

To create an API key:

```txt
Open WebUI
→ User Profile / Settings
→ Account
→ API Keys
→ Create API Key
```

After creating the API key, copy it and put it inside the backend `.env` file.

Create two API keys for better security:

### Frontend API Key

Used for:

```txt
Maps JavaScript API
```

Recommended restriction:

```txt
Application restriction: HTTP referrers
Allowed referrer:
http://localhost:5173/*
https://your-domain.com/*
```

### Backend API Key

Used for:

```txt
Directions API
Geocoding API
Places API
```

Recommended restriction:

```txt
Application restriction: IP addresses
Allowed IP:
your backend server IP
```

## Map ID Setup

A Map ID is required when using Advanced Markers.

Steps:

1. Open Google Cloud Console.
2. Go to Google Maps Platform.
3. Open Map Management.
4. Create a new Map ID.
5. Choose JavaScript as the map type.
6. Copy the generated Map ID.
7. Add it to the frontend `.env` file.

## Backend Setup

Go to the backend folder:

```bash
cd backend
```

Install dependencies:

```bash
npm install
```

Create `.env` file:

```env
PORT=3001
FRONTEND_URL=http://localhost:5173

GOOGLE_MAPS_API_KEY=your_google_maps_backend_api_key
GOOGLE_MAPS_REGION=id

OPEN_WEBUI_BASE_URL=http://localhost:3000
OPEN_WEBUI_API_KEY=your_open_webui_api_key
OPEN_WEBUI_MODEL=llama3.1:8b
```

Run the backend:

```bash
npm run dev
```

Backend will run on:

```txt
http://localhost:3001
```

## Frontend Setup

Go to the frontend folder:

```bash
cd frontend
```

Install dependencies:

```bash
npm install
```

Create `.env` file:

```env
VITE_BACKEND_URL=http://localhost:3001
VITE_GOOGLE_MAPS_API_KEY=your_google_maps_frontend_api_key
VITE_GOOGLE_MAPS_MAP_ID=your_google_maps_map_id
```

Run the frontend:

```bash
npm run dev
```

Frontend will run on:

```txt
http://localhost:5173
```

## API Endpoint

### Process Maps Prompt

```http
POST /api/maps/directions
```

Request body:

```json
{
  "prompt": "restoran terdekat",
  "origin": {
    "lat": -6.200000,
    "lng": 106.816666
  }
}
```

Example response:

```json
{
  "success": true,
  "message": "Success",
  "data": {
    "intent": "nearby_search",
    "original_prompt": "restoran terdekat",
    "parsed_prompt": {
      "intent": "nearby_search",
      "destination": "",
      "query": "restaurant",
      "travel_mode": "driving",
      "radius": 1500,
      "location_context": "current_location"
    },
    "destination": {
      "name": "Restaurant Name",
      "formatted_address": "Restaurant Address",
      "place_id": "place_id",
      "location": {
        "lat": -6.2,
        "lng": 106.8
      }
    },
    "route": {
      "distance": {
        "text": "1.5 km",
        "value": 1500
      },
      "duration": {
        "text": "7 mins",
        "value": 420
      },
      "overview_polyline": "encoded_polyline"
    },
    "open_google_maps_url": "https://www.google.com/maps/dir/?api=1..."
  }
}
```

## Intent Processing Flow

### Direction

Prompt example:

```txt
arah ke Monas
```

Flow:

```txt
Open WebUI → direction intent
Backend → Geocoding API
Backend → Directions API
Frontend → render route
```

### Nearby Search

Prompt example:

```txt
restoran terdekat
```

Flow:

```txt
Open WebUI → nearby_search intent
Backend → Places Nearby Search API
Backend → Directions API to first selected place
Frontend → render route and nearby place list
```

### Place Search

Prompt example:

```txt
cari hotel di Surabaya
```

Flow:

```txt
Open WebUI → place_search intent
Backend → Places Text Search API
Frontend → render place markers and result list
```

### Place Detail

Prompt example:

```txt
rating Grand Indonesia
```

Flow:

```txt
Open WebUI → place_detail intent
Backend → Places Text Search API
Backend → Place Details API
Frontend → render place detail
```

## Security Notes

* Google Maps backend API key is stored in backend `.env`.
* Google Maps frontend API key is restricted using HTTP referrers.
* Backend API key should be restricted using backend server IP address.
* Open WebUI API key is stored only in backend `.env`.
* Backend uses CORS to allow only the frontend origin.
* Backend can use rate limiting to reduce API misuse.

## Limitations

* The system depends on the quality of the local LLM response.
* If the LLM returns invalid JSON, the backend will use a fallback parser.
* Nearby search currently selects the first result as the route destination.
* Browser location permission is required for nearby search and routing.
* Travel mode support depends on Google Directions API availability for the selected region.

## Future Improvements

* Add place autocomplete in frontend.
* Allow users to choose one place from nearby search results.
* Add route alternatives.
* Add avoid tolls or avoid highways option.
* Add multi-stop route support.
* Add chat history.
* Add Docker setup.
* Add authentication.
* Add request logging and monitoring.

## Author

Dedi Suharman
