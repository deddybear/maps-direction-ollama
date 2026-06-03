Backend service for AI Google Maps Assistant.

This backend receives user prompts, sends them to an external LLM service through Open WebUI API, then calls Google Maps Platform APIs to return map-related data.

## Tech Stack

- Node.js : 24.16
- Express.js
- dotenv
- cors
- helmet
- express-rate-limit
- nodemon
- Google Maps Platform API
- Open WebUI API Client

## Google Maps APIs Used

- Directions API
- Geocoding API
- Places API

## Environment Variables

Create a `.env` file in the backend root folder:

```env
PORT=your_backend_port_here
FRONTEND_URL=your_frontend_url_here

GOOGLE_MAPS_API_KEY=your_google_maps_api_key_here

OPEN_WEBUI_BASE_URL=your_openwebui_base_url_here
OPEN_WEBUI_API_KEY=your_openwebui_api_key_here
OPEN_WEBUI_MODEL=your_openwebui_model_here
```

## Install Dependencies
```install
npm install
npm run dev
```