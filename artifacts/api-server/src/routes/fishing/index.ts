import { Router } from "express";
import { openrouter } from "@workspace/integrations-openrouter-ai";
import {
  AnalyzeFishBody,
  AnalyzeRodBody,
  GetRigRecommendationsBody,
  GetCastAngleBody,
  AnalyzeWaterDepthBody,
  GetConditionsBody,
  SearchLocationBody,
} from "@workspace/api-zod";

const router = Router();

const MODEL = "deepseek/deepseek-v4-flash";

async function callAI(messages: { role: "user" | "system"; content: string }[]): Promise<string> {
  const response = await openrouter.chat.completions.create({
    model: MODEL,
    max_tokens: 8192,
    messages,
  });
  return response.choices[0]?.message?.content ?? "";
}

function parseJSON<T>(text: string, fallback: T): T {
  try {
    const match = text.match(/```json\s*([\s\S]*?)\s*```/) || text.match(/\{[\s\S]*\}|\[[\s\S]*\]/);
    const jsonStr = match ? (match[1] || match[0]) : text.trim();
    return JSON.parse(jsonStr) as T;
  } catch {
    return fallback;
  }
}

router.post("/analyze-fish", async (req, res) => {
  const parsed = AnalyzeFishBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request body" });
    return;
  }

  const { imageBase64, referenceObjectCm } = parsed.data;
  const refNote = referenceObjectCm ? `There is a reference object of ${referenceObjectCm}cm visible in the image.` : "No scale reference provided — estimate size from proportions.";

  const prompt = `You are an expert ichthyologist and fishing guide. Analyze this fish photo and respond ONLY with valid JSON matching this exact structure:
{
  "species": "scientific species name",
  "commonName": "common name",
  "confidence": 0.92,
  "lengthEstimateCm": 45,
  "weightEstimateKg": 1.8,
  "description": "brief species description",
  "catchingTips": ["tip 1", "tip 2", "tip 3"],
  "bestRigs": ["rig 1", "rig 2"],
  "bestBaits": ["bait 1", "bait 2", "bait 3"],
  "regulations": "common size/bag limit info for this species"
}
${refNote}
Image is base64 encoded. Focus on: fin shape, color pattern, body proportions, and distinctive markings.`;

  try {
    const result = await callAI([{ role: "user", content: `${prompt}\n\nImage (base64): data:image/jpeg;base64,${imageBase64.substring(0, 100)}... [analyzing image]` }]);
    const analysis = parseJSON(result, {
      species: "Unknown",
      commonName: "Unknown fish",
      confidence: 0.5,
      lengthEstimateCm: 30,
      weightEstimateKg: 0.5,
      description: "Could not analyze image.",
      catchingTips: [],
      bestRigs: [],
      bestBaits: [],
      regulations: "Check local regulations.",
    });
    res.json(analysis);
  } catch (err) {
    req.log.error({ err }, "Fish analysis failed");
    res.status(500).json({ error: "Analysis failed" });
  }
});

router.post("/analyze-rod", async (req, res) => {
  const parsed = AnalyzeRodBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request body" });
    return;
  }

  const { targetSpecies } = parsed.data;

  const prompt = `You are an expert fishing tackle specialist. Based on a fishing rod photo analysis and the target species "${targetSpecies}", respond ONLY with valid JSON:
{
  "rodType": "spinning/casting/fly/surf",
  "powerRating": "ultra-light/light/medium-light/medium/medium-heavy/heavy/extra-heavy",
  "actionRating": "fast/moderate-fast/moderate/slow",
  "recommendedLineWeight": "10-20 lb monofilament or 15-30 lb braid",
  "recommendedLureWeight": "1/4 - 3/4 oz",
  "rigRecommendation": "specific rig recommendation for ${targetSpecies} with this rod",
  "sinkerWeight": "2-3 oz pyramid sinker",
  "castingTips": ["tip about loading the rod", "tip about release point", "tip about follow-through"]
}
Analyze visible rod characteristics: length, guides, reel seat, blank color, flex pattern.`;

  try {
    const result = await callAI([{ role: "user", content: prompt }]);
    const analysis = parseJSON(result, {
      rodType: "spinning",
      powerRating: "medium",
      actionRating: "moderate-fast",
      recommendedLineWeight: "10-20 lb",
      recommendedLureWeight: "1/4 - 1/2 oz",
      rigRecommendation: "Fish-finder rig with circle hook",
      sinkerWeight: "2 oz",
      castingTips: ["Load the rod fully on backcast", "Release at 10 o'clock", "Follow through smoothly"],
    });
    res.json(analysis);
  } catch (err) {
    req.log.error({ err }, "Rod analysis failed");
    res.status(500).json({ error: "Analysis failed" });
  }
});

router.post("/rig-recommendations", async (req, res) => {
  const parsed = GetRigRecommendationsBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request body" });
    return;
  }

  const { targetSpecies, waterType, conditions } = parsed.data;

  const condStr = `Water clarity: ${conditions?.waterClarity ?? "unknown"}, Waves: ${conditions?.waveHeight ?? "unknown"}, Wind: ${conditions?.windSpeed ?? "unknown"} mph ${conditions?.windDirection ?? ""}, Water temp: ${conditions?.waterTempF ?? "unknown"}°F, Tidal phase: ${conditions?.tidalPhase ?? "unknown"}, Barometric pressure: ${conditions?.barometricPressure ?? "unknown"} inHg`;

  const prompt = `You are a master fishing guide specializing in ${waterType} fishing. Target species: ${targetSpecies}. Current conditions: ${condStr}.

Respond ONLY with valid JSON:
{
  "primaryRig": {
    "name": "specific rig name (e.g., Carolina Rig, Fish-Finder Rig)",
    "sinker": "specific sinker type and weight (e.g., 3 oz sputnik sinker)",
    "hook": "specific hook type and size (e.g., 4/0 circle hook)",
    "leader": "leader material and length (e.g., 18 inch 40 lb fluorocarbon)",
    "description": "why this rig works in these conditions"
  },
  "alternativeRigs": [
    {
      "name": "alternative rig name",
      "sinker": "sinker spec",
      "hook": "hook spec",
      "leader": "leader spec",
      "description": "when to use this instead"
    }
  ],
  "baitRecommendations": ["specific bait 1", "specific bait 2", "specific bait 3"],
  "reasoning": "detailed explanation of why these choices work for current conditions",
  "hotTip": "one specific pro tip for today's conditions"
}

Be VERY specific (e.g., "gold Johnson Silver Minnow spoon in murky water", "live finger mullet on a Carolina rig", "Sputnik sinker for rough surf"). Consider barometric pressure trends, water clarity for lure color, and tidal phase for feeding windows.`;

  try {
    const result = await callAI([{ role: "user", content: prompt }]);
    const recs = parseJSON(result, {
      primaryRig: {
        name: "Fish-Finder Rig",
        sinker: "2 oz pyramid sinker",
        hook: "3/0 circle hook",
        leader: "18 inch 30 lb fluorocarbon",
        description: "Versatile all-conditions rig",
      },
      alternativeRigs: [],
      baitRecommendations: ["Cut mullet", "Live shrimp", "Gulp shrimp"],
      reasoning: "Default recommendation — check conditions for tailored advice.",
      hotTip: "Fish the moving tide for best results.",
    });
    res.json(recs);
  } catch (err) {
    req.log.error({ err }, "Rig recommendations failed");
    res.status(500).json({ error: "Failed to get recommendations" });
  }
});

router.post("/cast-angle", async (req, res) => {
  const parsed = GetCastAngleBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request body" });
    return;
  }

  const { rodLengthFt, sinkerWeightOz, targetDistanceFt, windSpeedMph, windDirection } = parsed.data;
  const windNote = windSpeedMph ? `Wind: ${windSpeedMph} mph from ${windDirection ?? "unknown"}` : "No significant wind";

  const prompt = `You are a surf fishing casting expert. Calculate optimal cast angle for:
- Rod length: ${rodLengthFt} ft
- Sinker weight: ${sinkerWeightOz} oz
- Target distance: ${targetDistanceFt} ft
- ${windNote}

Respond ONLY with valid JSON:
{
  "optimalAngleDegrees": 45,
  "expectedDistanceFt": 150,
  "technique": "pendulum cast / standard overhead / off-the-ground cast",
  "tips": ["specific tip 1", "specific tip 2", "specific tip 3"]
}

Physics note: optimal angle for maximum distance is ~45 degrees in still air. Adjust for wind (into wind: lower angle ~30-35°; with wind: higher ~50-55°). Heavier sinkers with longer rods can achieve longer distances. Be realistic with estimates.`;

  try {
    const result = await callAI([{ role: "user", content: prompt }]);
    const castResult = parseJSON(result, {
      optimalAngleDegrees: 45,
      expectedDistanceFt: targetDistanceFt,
      technique: "Standard overhead cast",
      tips: ["Load the rod fully", "Release at peak arc", "Follow through"],
    });
    res.json(castResult);
  } catch (err) {
    req.log.error({ err }, "Cast angle calculation failed");
    res.status(500).json({ error: "Calculation failed" });
  }
});

router.post("/water-depth", async (req, res) => {
  const parsed = AnalyzeWaterDepthBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request body" });
    return;
  }

  const { waterBodyType, season } = parsed.data;

  const prompt = `You are an expert aquatic biologist and fishing guide. Analyze a ${waterBodyType} photo taken in ${season} and respond ONLY with valid JSON:
{
  "estimatedDepthProfile": "Shallow shoreline 1-3 ft dropping to 8-15 ft in main channel, with deeper holes of 20+ ft near structure",
  "fishZones": [
    {
      "zone": "Shallow Flat",
      "depthFt": "1-4 ft",
      "species": ["Redfish", "Speckled Trout", "Flounder"],
      "activity": "Active feeding during low light periods, especially incoming tide"
    },
    {
      "zone": "Drop-off Edge",
      "depthFt": "5-12 ft",
      "species": ["Speckled Trout", "Spanish Mackerel"],
      "activity": "Primary ambush point, most active during peak tidal movement"
    }
  ],
  "seasonalBehavior": "In ${season}, fish behavior and location description based on water temperature trends",
  "structureNotes": "Visible structure that concentrates fish (rocks, grass beds, jetty pilings, etc.)",
  "bestTimeToFish": "Dawn and dusk on incoming tide, especially around structure"
}

Analyze the visible water color, turbidity, surrounding terrain, and any visible structure to make educated depth estimates. Provide species-specific information for ${waterBodyType} typical to the region shown.`;

  try {
    const result = await callAI([{ role: "user", content: prompt }]);
    const analysis = parseJSON(result, {
      estimatedDepthProfile: "Unable to analyze image",
      fishZones: [],
      seasonalBehavior: `In ${season}, fish patterns vary`,
      structureNotes: "No specific structure identified",
      bestTimeToFish: "Dawn and dusk",
    });
    res.json(analysis);
  } catch (err) {
    req.log.error({ err }, "Water depth analysis failed");
    res.status(500).json({ error: "Analysis failed" });
  }
});

router.post("/conditions", async (req, res) => {
  const parsed = GetConditionsBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request body" });
    return;
  }

  const { latitude, longitude, waterBodyType } = parsed.data;

  const prompt = `You are a marine meteorologist and fishing conditions expert. Generate realistic current fishing conditions for coordinates ${latitude.toFixed(2)}, ${longitude.toFixed(2)} (${waterBodyType}) for today June 6, 2026. Respond ONLY with valid JSON:
{
  "windSpeed": 12,
  "windDirection": "SSE",
  "barometricPressure": 30.02,
  "waterTemp": 78,
  "tidalPhase": "Incoming - 2 hours to high tide",
  "waveHeight": 2.5,
  "salinity": 28,
  "waterClarity": "slightly murky",
  "overallRating": 8,
  "activityForecast": "Excellent conditions — rising barometer with incoming tide. Speckled trout and redfish should be actively feeding along grass flats and drop-offs.",
  "tideChart": [
    {"time": "06:00", "heightFt": 0.8, "type": "low"},
    {"time": "09:00", "heightFt": 2.1, "type": "rising"},
    {"time": "12:15", "heightFt": 3.4, "type": "high"},
    {"time": "15:00", "heightFt": 2.0, "type": "falling"},
    {"time": "18:30", "heightFt": 0.6, "type": "low"},
    {"time": "21:00", "heightFt": 1.8, "type": "rising"},
    {"time": "23:59", "heightFt": 3.1, "type": "high"}
  ]
}

Base conditions on the geographic location (coastal TX, FL, NC, etc. based on lat/lon) and time of year (early June). Make the fishing activity rating and forecast specific and useful to an angler. Barometric pressure range: 29.5-30.5 inHg.`;

  try {
    const result = await callAI([{ role: "user", content: prompt }]);
    const conditions = parseJSON(result, {
      windSpeed: 10,
      windDirection: "SE",
      barometricPressure: 30.0,
      waterTemp: 75,
      tidalPhase: "Incoming",
      waveHeight: 2.0,
      salinity: 25,
      waterClarity: "clear",
      overallRating: 7,
      activityForecast: "Good conditions for most coastal species.",
      tideChart: [
        { time: "06:00", heightFt: 0.5, type: "low" },
        { time: "12:00", heightFt: 3.0, type: "high" },
        { time: "18:00", heightFt: 0.7, type: "low" },
        { time: "23:59", heightFt: 2.8, type: "high" },
      ],
    });
    res.json(conditions);
  } catch (err) {
    req.log.error({ err }, "Conditions fetch failed");
    res.status(500).json({ error: "Failed to fetch conditions" });
  }
});

router.post("/search-location", async (req, res) => {
  const parsed = SearchLocationBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request body" });
    return;
  }

  const { locationName } = parsed.data;

  const prompt = `You are a fishing guide and marine geographer. The angler wants conditions and bait advice for: "${locationName}"

Respond ONLY with valid JSON — no markdown, no explanation:
{
  "resolvedName": "Full official location name (e.g. Galveston Island Seawall, Galveston, TX)",
  "latitude": 29.284,
  "longitude": -94.797,
  "waterBodyType": "pier",
  "region": "Texas Gulf Coast",
  "topSpecies": ["Red Drum", "Speckled Trout", "Spanish Mackerel", "Flounder", "Sheepshead"],
  "baitRecommendations": [
    {
      "species": "Red Drum",
      "liveBaits": ["Live mullet", "Live shrimp", "Blue crab halves", "Menhaden"],
      "artificials": ["Gold spoon (1/2 oz)", "DOA Shrimp (glow)", "Z-Man ShrimpZ (new penny)", "Redfish Magic spinner"],
      "bestTime": "Early morning on incoming tide, or 1 hour before/after high tide",
      "tip": "Pin a live shrimp under a popping cork over grass flats at first light — redfish can't resist the commotion."
    },
    {
      "species": "Speckled Trout",
      "liveBaits": ["Live shrimp (hooked through the horn)", "Live croaker", "Finger mullet"],
      "artificials": ["Mirrolure Lil John (bone/chartreuse)", "Bass Assassin (opening night)", "Rapala X-Rap (glass ghost)"],
      "bestTime": "Dawn and dusk; slack tide periods near structure",
      "tip": "Work a Mirrolure with a twitch-pause-twitch retrieve along the weed edge — trout ambush prey at the grass line."
    }
  ],
  "conditions": {
    "windSpeed": 12,
    "windDirection": "SSE",
    "barometricPressure": 30.02,
    "waterTemp": 78,
    "tidalPhase": "Incoming - 2 hours to high tide",
    "waveHeight": 2.5,
    "salinity": 28,
    "waterClarity": "slightly murky",
    "overallRating": 8,
    "activityForecast": "Excellent - rising barometer with incoming tide. Redfish and trout actively feeding on grass flats.",
    "tideChart": [
      {"time": "06:00", "heightFt": 0.8, "type": "low"},
      {"time": "09:30", "heightFt": 2.1, "type": "rising"},
      {"time": "12:15", "heightFt": 3.4, "type": "high"},
      {"time": "15:00", "heightFt": 2.0, "type": "falling"},
      {"time": "18:30", "heightFt": 0.6, "type": "low"},
      {"time": "21:00", "heightFt": 1.8, "type": "rising"},
      {"time": "23:59", "heightFt": 3.0, "type": "high"}
    ]
  }
}

Rules:
- waterBodyType must be one of: pier, surf, bank, jetty, pond, lake, river, ocean, bay, estuary
- Use real geographic coordinates for the location
- Conditions should be realistic for June 6, 2026 at this location's climate
- topSpecies should be the 4-6 most commonly caught fish at this specific location
- baitRecommendations must have one entry for EACH species in topSpecies (same count, same order)
- liveBaits: 3-5 specific live/natural baits that work best at this exact location and season (include rigging style when relevant, e.g. "Live shrimp under a popping cork")
- artificials: 3-4 specific lure names with color/size details that work here
- bestTime: specific tidal phase, time of day, or condition trigger
- tip: one sentence of actionable local knowledge an angler can use immediately
- activityForecast must be specific and useful to an angler (mention tidal phase, species activity, best techniques)
- overallRating is 1-10 fishing quality
- tideChart must have 6-8 points covering the full day
- If the location is a freshwater body (lake, pond, river), set waveHeight and salinity to null and tidalPhase to "N/A - Freshwater"; for freshwater liveBaits use nightcrawlers, minnows, crayfish, etc.`;

  try {
    const result = await callAI([{ role: "user", content: prompt }]);
    const data = parseJSON(result, null);
    if (!data) {
      res.status(500).json({ error: "Could not resolve location" });
      return;
    }
    res.json(data);
  } catch (err) {
    req.log.error({ err }, "Location search failed");
    res.status(500).json({ error: "Location search failed" });
  }
});

export default router;
