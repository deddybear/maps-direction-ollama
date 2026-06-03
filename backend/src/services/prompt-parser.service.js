const OPEN_WEBUI_BASE_URL = process.env.OPEN_WEBUI_BASE_URL || "http://localhost:3000";
const OPEN_WEBUI_API_KEY = process.env.OPEN_WEBUI_API_KEY;
const OPEN_WEBUI_MODEL = process.env.OPEN_WEBUI_MODEL || "llama3.1:8b";

function extractJsonObject(text) {
  const value = String(text || "").trim();

  const cleaned = value
    .replace(/```json/g, "")
    .replace(/```/g, "")
    .trim();

  const firstBrace = cleaned.indexOf("{");
  const lastBrace = cleaned.lastIndexOf("}");

  if (firstBrace === -1 || lastBrace === -1) {
    throw new Error("No JSON object found in LLM response");
  }

  return cleaned.substring(firstBrace, lastBrace + 1);
}

function normalizeIntent(value) {
  const intent = String(value || "").toLowerCase();

  const allowedIntents = [
    "direction",
    "nearby_search",
    "place_search",
    "place_detail",
  ];

  if (allowedIntents.includes(intent)) {
    return intent;
  }

  return "place_search";
}

function normalizeTravelMode(value) {
  const mode = String(value || "").toLowerCase();

  if (["driving", "walking", "bicycling", "transit"].includes(mode)) {
    return mode;
  }

  return "driving";
}

function normalizeQuery(value) {
  const query = String(value || "").toLowerCase().trim();

  const dictionary = {
    restorant: "restaurant",
    restoran: "restaurant",
    "rumah makan": "restaurant",
    rumah_makan: "restaurant",
    kafe: "cafe",
    cafe: "cafe",
    atm: "atm",
    hotel: "hotel",
    "rumah sakit": "hospital",
    rumah_sakit: "hospital",
    rs: "hospital",
    apotek: "pharmacy",
    minimarket: "convenience_store",
    spbu: "gas_station",
    bensin: "gas_station",
    masjid: "mosque",
    bank: "bank",
    mall: "shopping_mall",
  };

  return dictionary[query] || query;
}

function fallbackParser(prompt) {
  const originalPrompt = String(prompt || "").trim();
  const lowerPrompt = originalPrompt.toLowerCase();

  const nearbyKeywords = [
    "terdekat",
    "dekat saya",
    "near me",
    "nearest",
    "nearby",
    "sekitar saya",
  ];

  const detailKeywords = [
    "detail",
    "rating",
    "jam buka",
    "nomor telepon",
    "phone number",
    "opening hours",
    "alamat",
    "review",
  ];

  const directionPatterns = [
    "show me direction to",
    "show direction to",
    "direction to",
    "directions to",
    "navigate to",
    "route to",
    "find route to",
    "how to go to",
    "take me to",
    "go to",
    "going to",
    "tunjukkan arah ke",
    "arah ke",
    "rute ke",
    "pergi ke",
    "navigasi ke",
    "ke",
  ];

  if (nearbyKeywords.some((keyword) => lowerPrompt.includes(keyword))) {
    let query = lowerPrompt;

    nearbyKeywords.forEach((keyword) => {
      query = query.replace(keyword, "");
    });

    query = query
      .replace("cari", "")
      .replace("find", "")
      .replace("carikan", "")
      .replace(/[?.!,]/g, "")
      .replace(/\s+/g, " ")
      .trim();

    return {
      intent: "nearby_search",
      destination: "",
      query: normalizeQuery(query || "restaurant"),
      travel_mode: "driving",
      radius: 1500,
      location_context: "current_location",
    };
  }

  if (detailKeywords.some((keyword) => lowerPrompt.includes(keyword))) {
    let query = lowerPrompt;

    detailKeywords.forEach((keyword) => {
      query = query.replace(keyword, "");
    });

    query = query
      .replace("tempat", "")
      .replace("dari", "")
      .replace("untuk", "")
      .replace(/[?.!,]/g, "")
      .replace(/\s+/g, " ")
      .trim();

    return {
      intent: "place_detail",
      destination: "",
      query: query || originalPrompt,
      travel_mode: "driving",
      radius: 0,
      location_context: "",
    };
  }

  for (const pattern of directionPatterns) {
    const index = lowerPrompt.indexOf(pattern);

    if (index !== -1) {
      return {
        intent: "direction",
        destination: originalPrompt
          .substring(index + pattern.length)
          .replace(/[?.!,]/g, "")
          .replace(/\s+/g, " ")
          .trim(),
        query: "",
        travel_mode: "driving",
        radius: 0,
        location_context: "",
      };
    }
  }

  return {
    intent: "place_search",
    destination: "",
    query: originalPrompt
      .replace(/[?.!,]/g, "")
      .replace(/\s+/g, " ")
      .trim(),
    travel_mode: "driving",
    radius: 0,
    location_context: "",
  };
}

async function parsePromptWithOpenWebUI(prompt) {
  if (!OPEN_WEBUI_API_KEY) {
    throw new Error("OPEN_WEBUI_API_KEY is not configured");
  }

  const systemPrompt = `
You are an intent extraction engine for a Google Maps application.

Return ONLY valid JSON.
Do not use markdown.
Do not add explanation.
Do not wrap JSON in triple backticks.

JSON schema:
{
  "intent": "direction" | "nearby_search" | "place_search" | "place_detail",
  "destination": "place name or address",
  "query": "place category or keyword",
  "travel_mode": "driving" | "walking" | "bicycling" | "transit",
  "radius": 1500,
  "location_context": "current_location or city name or empty string"
}

Rules:
- Use "direction" when user wants route/navigation/direction to a specific place.
- Use "nearby_search" when user asks nearest/nearby/terdekat/dekat saya/near me.
- Use "place_search" when user wants to search/find a place but does not ask route.
- Use "place_detail" when user asks rating, address, phone number, opening hours, reviews, or detail info.
- For direction, fill "destination" and set "query" to empty string.
- For nearby_search, fill "query" with category/keyword and set "destination" to empty string.
- For place_search, fill "query" and set "destination" to empty string.
- For place_detail, fill "query" with the place name and set "destination" to empty string.
- If travel mode is not mentioned, use "driving".
- If radius is not mentioned for nearby_search, use 1500.
- Support Indonesian and English.
- Correct simple spelling mistakes. Example: "restorant" should become "restaurant".

Examples:
User: "arah ke Grand Indonesia"
Output: {"intent":"direction","destination":"Grand Indonesia","query":"","travel_mode":"driving","radius":0,"location_context":""}

User: "restorant terdekat"
Output: {"intent":"nearby_search","destination":"","query":"restaurant","travel_mode":"driving","radius":1500,"location_context":"current_location"}

User: "cari hotel di Surabaya"
Output: {"intent":"place_search","destination":"","query":"hotel in Surabaya","travel_mode":"driving","radius":0,"location_context":"Surabaya"}

User: "detail Tunjungan Plaza"
Output: {"intent":"place_detail","destination":"","query":"Tunjungan Plaza","travel_mode":"driving","radius":0,"location_context":""}

User: "rating Grand Indonesia"
Output: {"intent":"place_detail","destination":"","query":"Grand Indonesia","travel_mode":"driving","radius":0,"location_context":""}
`;

  const response = await fetch(`${OPEN_WEBUI_BASE_URL}/api/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${OPEN_WEBUI_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: OPEN_WEBUI_MODEL,
      stream: false,
      temperature: 0,
      messages: [
        {
          role: "system",
          content: systemPrompt,
        },
        {
          role: "user",
          content: prompt,
        },
      ],
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Open WebUI API error ${response.status}: ${errorText}`);
  }

  const result = await response.json();
  const content = result?.choices?.[0]?.message?.content;

  if (!content) {
    throw new Error("Open WebUI response does not contain choices[0].message.content");
  }

  const jsonText = extractJsonObject(content);
  const parsed = JSON.parse(jsonText);

  return {
    intent: normalizeIntent(parsed.intent),
    destination: String(parsed.destination || "").trim(),
    query: normalizeQuery(parsed.query || ""),
    travel_mode: normalizeTravelMode(parsed.travel_mode),
    radius: Number(parsed.radius || 1500),
    location_context: String(parsed.location_context || "").trim(),
  };
}

async function parsePrompt(prompt) {
  try {
    const parsed = await parsePromptWithOpenWebUI(prompt);

    if (parsed.intent === "direction" && !parsed.destination) {
      throw new Error("LLM did not return destination");
    }

    if (
      ["nearby_search", "place_search", "place_detail"].includes(parsed.intent) &&
      !parsed.query
    ) {
      throw new Error("LLM did not return query");
    }

    return parsed;
  } catch (error) {
    console.error("Open WebUI parsing failed. Using fallback parser:", error.message);
    return fallbackParser(prompt);
  }
}

module.exports = {
  parsePrompt,
};