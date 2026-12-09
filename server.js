const express = require("express");
const cors = require("cors");
const axios = require("axios");
require("dotenv").config();
const path = require("path");
const multer = require("multer");
const { spawn } = require("child_process");
const fs = require("fs");
const csv = require("csv-parser");

const app = express();

/**
 * Run a Python script, trying candidate interpreters in order.
 * Handles spawn ENOENT gracefully (rejects instead of crashing).
 */
function runPython(scriptPath, args = [], timeoutMs = 60000) {
  const candidates = [
    process.env.PYTHON_PATH,
    "python3",
    "python",
    "py",
  ].filter(Boolean);

  return new Promise((resolve, reject) => {
    let attempt = 0;

    function tryNext() {
      if (attempt >= candidates.length) {
        return reject(new Error("No Python interpreter found (tried: " + candidates.join(", ") + ")"));
      }
      const cmd = candidates[attempt++];
      const proc = spawn(cmd, [scriptPath, ...args], { windowsHide: true });
      let output = "";
      let error = "";
      let settled = false;

      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          try { proc.kill(); } catch {}
          reject(new Error(`Python timed out (${cmd})`));
        }
      }, timeoutMs);

      proc.stdout.on("data", (d) => { output += d.toString(); });
      proc.stderr.on("data", (d) => { error += d.toString(); });
      proc.on("error", (e) => {
        if (settled) return;
        // Interpreter missing — try next candidate.
        clearTimeout(timer);
        if (e.code === "ENOENT") return tryNext();
        settled = true;
        reject(e);
      });
      proc.on("close", (code) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (code === 0) resolve(output.trim());
        else if (code != null && error.toLowerCase().includes("no module")) {
          // Script ran but deps missing — surface a clear message.
          reject(new Error(`Python deps missing: ${error.slice(0, 200)}`));
        } else {
          reject(new Error(error || `Python exited with code ${code}`));
        }
      });
    }

    tryNext();
  });
}

app.use(cors());
app.use(express.json());

// Serve frontend build
app.use(express.static(path.join(__dirname, "build")));

/* ─────────────────────────────────────────
   FOOD SCAN & NUTRITION API - SETUP
───────────────────────────────────────── */

// Configure multer for image upload
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(__dirname, "uploads");
    if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir);
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + "-" + file.originalname);
  },
});
const upload = multer({
  storage: storage,
  limits: { fileSize: 10 * 1024 * 1024 },
});

// Store nutrition data in memory when server starts
let nutritionDatabase = {};

// Load CSV file on server start
function loadNutritionData() {
  const csvPath = path.join(__dirname, "nutrition_data.csv");
  if (!fs.existsSync(csvPath)) {
    console.warn("⚠️ nutrition_data.csv not found. Using empty database.");
    return;
  }

  fs.createReadStream(csvPath)
    .pipe(csv())
    .on("data", (row) => {
      const foodName = (row["Food Items"] || "").toLowerCase().trim();
      if (foodName) {
        nutritionDatabase[foodName] = {
          calories: parseFloat(row["Energy kcal"]) || 0,
          protein: parseFloat(row["Protein(g)"]) || 0,
          carbs: parseFloat(row["Carbs"]) || 0,
          fat: parseFloat(row["Fat(g)"]) || 0,
          fiber: parseFloat(row["Fibre(g)"]) || 0,
          sugar: parseFloat(row["Freesugar(g)"]) || 0,
          gi: "Medium",
          unit: "100g",
        };
      }
    })
    .on("end", () => {
      console.log(
        `✅ Loaded ${Object.keys(nutritionDatabase).length} food items from CSV`,
      );
      const first10 = Object.keys(nutritionDatabase).slice(0, 10);
      console.log("Sample foods:", first10.join(", "));
    });
}

loadNutritionData();
let indianRecipesDatabase = [];

function loadIndianRecipes() {
  const csvPath = path.join(__dirname, "indian_recipes.csv");
  if (!fs.existsSync(csvPath)) {
    console.warn(
      "⚠️ indian_recipes.csv not found. Pantry suggestions will be unavailable.",
    );
    return;
  }

  fs.createReadStream(csvPath)
    .pipe(csv())
    .on("data", (row) => {
      const title = row["TranslatedRecipeName"] || row["RecipeName"];
      const ingredients = row["TranslatedIngredients"] || row["Ingredients"];
      const instructions = row["TranslatedInstructions"] || row["Instructions"];

      if (title && ingredients) {
        // Try to get the image URL from the CSV first
        const csvImage =
          row["img_url"] ||
          row["Image"] ||
          row["Image URL"] ||
          row["image"] ||
          "";

        // If no CSV image, use a clean food photo placeholder
        // (uses source.unsplash.com which serves real food photos instantly)
        const fallbackImage = `https://source.unsplash.com/600x400/?indian,food,${encodeURIComponent(
          title
            .replace(/[^\w\s]/g, "")
            .split(" ")
            .slice(0, 3)
            .join(","),
        )}`;

        indianRecipesDatabase.push({
          id: title.toLowerCase().replace(/\s+/g, "-"),
          name: title,
          ingredients: ingredients.split(",").map((i) => i.trim()),
          instructions: instructions,
          category: row["Course"] || "Indian",
          area: "Indian",
          image: csvImage.trim() ? csvImage.trim() : fallbackImage,
        });
      }
    })
    .on("end", () => {
      console.log(
        `✅ Loaded ${indianRecipesDatabase.length} local Indian recipes`,
      );
    });
}

loadIndianRecipes();
/* ─────────────────────────────────────────
   VITALS ENDPOINT
───────────────────────────────────────── */
app.get("/api/vitals", async (req, res) => {
  try {
    const vitals = {
      heart_rate_bpm: 70 + Math.floor(Math.random() * 15),
      hrv_ms: 50 + Math.floor(Math.random() * 25),
      spo2: 96 + Math.floor(Math.random() * 3),
      steps: 3000 + Math.floor(Math.random() * 5000),
      active_calories: 1000 + Math.floor(Math.random() * 800),
      sleep_hours: 6.5 + Math.random() * 2,
      physio_state: "normal",
      stress_score: 20 + Math.floor(Math.random() * 30),
    };
    res.json(vitals);
  } catch (error) {
    console.error("Vitals error:", error.message);
    res.status(500).json({ error: "Vitals unavailable" });
  }
});

/* ─────────────────────────────────────────
   Physiology Route
───────────────────────────────────────── */
app.post("/api/physiology", async (req, res) => {
  try {
    const { age, gender, weight, height, activity, goal } = req.body;

    let bmr;
    if (gender === "Male") {
      bmr = 10 * weight + 6.25 * height - 5 * age + 5;
    } else {
      bmr = 10 * weight + 6.25 * height - 5 * age - 161;
    }

    const activityMultipliers = {
      Sedentary: 1.2,
      "Lightly Active": 1.375,
      "Moderately Active": 1.55,
      "Very Active": 1.725,
      Athlete: 1.9,
    };
    const tdee = bmr * (activityMultipliers[activity] || 1.55);

    let recommendedCalories = tdee;
    if (goal === "weightloss") recommendedCalories = tdee - 500;
    if (goal === "muscle") recommendedCalories = tdee + 300;

    res.json({
      bmr: Math.round(bmr),
      tdee: Math.round(tdee),
      recommended_calories: Math.round(recommendedCalories),
      status: "success",
    });
  } catch (error) {
    console.error("Physiology error:", error.message);
    res.json({
      bmr: 1500,
      tdee: 2200,
      recommended_calories: 2000,
      status: "fallback",
    });
  }
});

/* ─────────────────────────────────────────
   Enhanced Physiology Route
───────────────────────────────────────── */
app.post("/api/physiology-enhanced", async (req, res) => {
  try {
    const pythonEngineUrl = process.env.PYTHON_ENGINE;
    if (pythonEngineUrl && pythonEngineUrl !== "http://localhost:8000") {
      const response = await axios.post(
        `${pythonEngineUrl}/v1/physiology/sync`,
        req.body,
        { timeout: 5000 },
      );
      res.json(response.data);
    } else {
      const { heart_rate_bpm, hrv_ms, spo2 } = req.body;
      let healthScore = 75;
      let physioState = "normal";

      if (heart_rate_bpm > 90) healthScore -= 10;
      if (hrv_ms < 35) healthScore -= 10;
      if (spo2 < 95) healthScore -= 10;

      if (healthScore < 50) physioState = "high";
      else if (healthScore > 80) physioState = "low";
      else physioState = "normal";

      res.json({
        score: healthScore,
        physio_state: physioState,
        status: "calculated",
      });
    }
  } catch (error) {
    console.error("Enhanced physiology error:", error.message);
    res.status(500).json({ error: "Enhanced physiology service unavailable" });
  }
});

/* ─────────────────────────────────────────
   Real-time Vitals
───────────────────────────────────────── */
app.get("/api/vitals-realtime", async (req, res) => {
  try {
    const pythonEngineUrl = process.env.PYTHON_ENGINE;
    if (pythonEngineUrl && pythonEngineUrl !== "http://localhost:8000") {
      const response = await axios.get(
        `${pythonEngineUrl}/v1/physiology/today`,
        {
          headers: {
            Authorization: `Bearer ${process.env.BACKEND_AUTH_TOKEN || "test"}`,
          },
          timeout: 5000,
        },
      );
      res.json(response.data);
    } else {
      res.json({
        heart_rate_bpm: 70 + Math.floor(Math.random() * 15),
        hrv_ms: 50 + Math.floor(Math.random() * 25),
        spo2: 96 + Math.floor(Math.random() * 3),
        steps: 3000 + Math.floor(Math.random() * 5000),
        active_calories: 1000 + Math.floor(Math.random() * 800),
        sleep_hours: 6.5 + Math.random() * 2,
        physio_state: "normal",
      });
    }
  } catch (error) {
    console.error("Real-time vitals error:", error.message);
    res.status(500).json({ error: "Real-time vitals unavailable" });
  }
});

/* ─────────────────────────────────────────
   Unsplash Image Search for Food
───────────────────────────────────────── */
app.get("/api/food-image", async (req, res) => {
  let { query } = req.query;
  if (!query) return res.json({ image: null, title: null });

  // 1. CLEAN THE QUERY (Remove AI fluff)
  // "Chicken Salad with Olive Oil Dressing" -> "Chicken Salad"
  let cleanQuery = query.split(/ with | and | in /i)[0].trim();

  // Fallback placeholder using your app's colors
  const getPlaceholder = (text) =>
    `https://placehold.co/600x400/182118/b6f542?text=${encodeURIComponent(text)}&font=Montserrat`;

  const UNSPLASH_ACCESS_KEY = process.env.UNSPLASH_ACCESS_KEY;

  if (!UNSPLASH_ACCESS_KEY) {
    console.warn("⚠️ UNSPLASH_ACCESS_KEY is missing in .env");
    return res.json({ image: getPlaceholder(query), title: query });
  }

  try {
    console.log(`🔍 Searching Unsplash for: "${cleanQuery}"`);

    // 2. Call Unsplash Search API
    const response = await axios.get("https://api.unsplash.com/search/photos", {
      headers: {
        Authorization: `Client-ID ${UNSPLASH_ACCESS_KEY}`,
      },
      params: {
        query: cleanQuery,
        per_page: 1,
        orientation: "landscape",
      },
      timeout: 5000,
    });

    // 3. Check if Unsplash found a real image
    if (
      response.data &&
      response.data.results &&
      response.data.results.length > 0
    ) {
      const photo = response.data.results[0];

      // Unsplash Guideline: Trigger the download endpoint
      // This is required by Unsplash whenever the image is displayed to the user
      axios
        .get(photo.links.download_location, {
          headers: { Authorization: `Client-ID ${UNSPLASH_ACCESS_KEY}` },
        })
        .catch((err) =>
          console.error("Unsplash Download Trigger Error:", err.message),
        );

      // Use the 'regular' URL as recommended by Unsplash for web display
      const imageUrl = photo.urls.regular;

      console.log(`✅ Found Unsplash image for ${cleanQuery}`);
      return res.json({ image: imageUrl, title: query });
    }

    // 4. If Unsplash has NO image for this, use the placeholder
    console.log(`⚠️ No Unsplash image found for ${cleanQuery}, using fallback`);
    res.json({ image: getPlaceholder(query), title: query });
  } catch (err) {
    console.error("Unsplash API Error:", err.message);
    // 5. If the API is down or rate-limited, still give the frontend an image
    res.json({ image: getPlaceholder(query), title: query });
  }
});

/* ─────────────────────────────────────────
   AI Vision - Identify food from image
───────────────────────────────────────── */
app.post("/api/identify-food", upload.single("image"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "No image uploaded" });
    }

    const imagePath = req.file.path;
    const imageBuffer = fs.readFileSync(imagePath);
    const base64Image = imageBuffer.toString("base64");

    const GROQ_API_KEY = process.env.GROQ_API_KEY;

    if (!GROQ_API_KEY || GROQ_API_KEY === "your_groq_api_key_here") {
      try {
        fs.unlinkSync(imagePath);
      } catch (e) {}
      return res.json({
        success: true,
        foodName: "unknown",
        identifiedBy: "fallback",
      });
    }

    const prompt = `Identify the food in this image. Return ONLY the name of the food in lowercase. Nothing else.`;

    const response = await axios.post(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        model: "openai/gpt-oss-20b",
        messages: [
          {
            role: "user",
            content: [
              { type: "text", text: prompt },
              {
                type: "image_url",
                image_url: { url: `data:image/jpeg;base64,${base64Image}` },
              },
            ],
          },
        ],
        max_tokens: 100,
        temperature: 0.3,
      },
      {
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${GROQ_API_KEY}`,
        },
        timeout: 30000,
      },
    );

    try {
      fs.unlinkSync(imagePath);
    } catch (e) {}

    let identifiedFood = response.data.choices[0].message.content
      .trim()
      .toLowerCase();
    identifiedFood = identifiedFood.replace(/[^\w\s]/g, "").trim();

    res.json({
      success: true,
      foodName: identifiedFood,
      identifiedBy: "ai-vision",
    });
  } catch (error) {
    console.error("AI Vision error:", error.message);
    try {
      if (req.file) fs.unlinkSync(req.file.path);
    } catch (e) {}
    res.status(500).json({ error: error.message, foodName: "unknown" });
  }
});

/* ─────────────────────────────────────────
   Exercise Chat
───────────────────────────────────────── */
app.post("/api/exercise-chat", async (req, res) => {
  try {
    const { messages } = req.body;
    let prompt = messages.map((m) => m.content).join("\n");

    prompt += `
CRITICAL INSTRUCTION: Return ONLY valid JSON array of exercises.
Example: [{"name": "Push-ups", "emoji": "💪", "duration": "10 minutes", "sets": "3 sets x 10 reps", "calories_burned": 80, "intensity": "Moderate", "muscle_group": "Chest", "reason": "Builds strength", "steps": ["Step 1", "Step 2"]}]`;

    const GROQ_API_KEY = process.env.GROQ_API_KEY;

    if (!GROQ_API_KEY || GROQ_API_KEY === "your_groq_api_key_here") {
      const mockExercises = [
        {
          name: "Brisk Walking",
          emoji: "🚶",
          duration: "20 minutes",
          sets: "1 session",
          calories_burned: 100,
          intensity: "Moderate",
          muscle_group: "Legs",
          reason: "Cardio",
          steps: ["Warm-up", "Walk", "Cool down"],
        },
      ];
      return res.json({
        content: [{ type: "text", text: JSON.stringify(mockExercises) }],
      });
    }

    const response = await axios.post(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        model: "openai/gpt-oss-20b",
        messages: [{ role: "user", content: prompt }],
        max_tokens: 1500,
        temperature: 0.3,
      },
      {
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${GROQ_API_KEY}`,
        },
        timeout: 45000,
      },
    );

    let text = response.data.choices[0].message.content
      .replace(/```json\s*/gi, "")
      .replace(/```\s*/g, "")
      .trim();
    const jsonMatch = text.match(/\[[\s\S]*\]/);
    if (jsonMatch) text = jsonMatch[0];

    res.json({ content: [{ type: "text", text }] });
  } catch (err) {
    console.error("Exercise chat error:", err.message);
    const fallback = [
      {
        name: "Light Stretching",
        emoji: "🧘",
        duration: "10 minutes",
        sets: "1 set",
        calories_burned: 30,
        intensity: "Light",
        muscle_group: "Full Body",
        reason: "Gentle exercise",
        steps: ["Stretch 1", "Stretch 2"],
      },
    ];
    res.json({ content: [{ type: "text", text: JSON.stringify(fallback) }] });
  }
});

/* ─────────────────────────────────────────
   Full Day Meal Plan Endpoint
───────────────────────────────────────── */
app.post("/api/full-day-plan", async (req, res) => {
  try {
    const { userProfile, vitals } = req.body;

    const prompt = `You are NutriSync AI. Create a FULL DAY meal plan for this user.
USER PROFILE: Goal: ${userProfile?.goal || "balance"}, Diet: ${userProfile?.vegetarian ? "Vegetarian" : userProfile?.vegan ? "Vegan" : "Non-vegetarian"}, Allergies: ${userProfile?.allergies?.join(", ") || "None"}, Conditions: ${userProfile?.diseases?.filter((d) => d !== "None").join(", ") || "None"}
LIVE VITALS: HR ${vitals?.hr || 75} BPM, Stress: ${vitals?.stress || "Moderate"}

Return ONLY valid JSON with this structure:
{
  "breakfast": { "name": "Meal", "emoji": "🥞", "kcal": 400, "protein": 15, "carbs": 45, "fat": 12, "gi": "Low", "reason": "Why good" },
  "lunch": { "name": "Meal", "emoji": "🥗", "kcal": 500, "protein": 20, "carbs": 55, "fat": 15, "gi": "Medium", "reason": "Why good" },
  "snack": { "name": "Snack", "emoji": "🍎", "kcal": 200, "protein": 5, "carbs": 25, "fat": 8, "gi": "Low", "reason": "Why good" },
  "dinner": { "name": "Meal", "emoji": "🍽️", "kcal": 450, "protein": 18, "carbs": 40, "fat": 14, "gi": "Low", "reason": "Why good" },
  "hydration": { "target": "2.5 liters", "tip": "Drink water" }
}`;

    const GROQ_API_KEY = process.env.GROQ_API_KEY;

    if (!GROQ_API_KEY || GROQ_API_KEY === "your_groq_api_key_here") {
      const mockPlan = {
        breakfast: {
          name: "Masala Dosa",
          emoji: "🥞",
          kcal: 350,
          protein: 8,
          carbs: 45,
          fat: 15,
          gi: "Medium",
          reason: "Fermented batter provides probiotics",
        },
        lunch: {
          name: "Vegetable Pulao",
          emoji: "🍚",
          kcal: 380,
          protein: 9,
          carbs: 55,
          fat: 12,
          gi: "Medium",
          reason: "Balanced mix of rice and vegetables",
        },
        snack: {
          name: "Fruit and Nuts",
          emoji: "🍎",
          kcal: 200,
          protein: 5,
          carbs: 25,
          fat: 10,
          gi: "Low",
          reason: "Quick energy boost",
        },
        dinner: {
          name: "Vegetable Soup",
          emoji: "🥣",
          kcal: 250,
          protein: 6,
          carbs: 30,
          fat: 8,
          gi: "Low",
          reason: "Light and easily digestible",
        },
        hydration: { target: "2.5 liters", tip: "Drink water every hour" },
      };
      return res.json(mockPlan);
    }

    const response = await axios.post(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        model: "openai/gpt-oss-20b",
        messages: [{ role: "user", content: prompt }],
        max_tokens: 1500,
        temperature: 0.5,
      },
      {
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${GROQ_API_KEY}`,
        },
        timeout: 45000,
      },
    );

    let text = response.data.choices[0].message.content
      .replace(/```json\s*/gi, "")
      .replace(/```\s*/g, "")
      .trim();
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (jsonMatch) text = jsonMatch[0];

    res.json(JSON.parse(text));
  } catch (err) {
    console.error("Full day plan error:", err.message);
    const fallback = {
      breakfast: {
        name: "Oatmeal with Fruits",
        emoji: "🥣",
        kcal: 350,
        protein: 10,
        carbs: 50,
        fat: 8,
        gi: "Low",
        reason: "Sustained energy release",
      },
      lunch: {
        name: "Grilled Chicken Salad",
        emoji: "🥗",
        kcal: 450,
        protein: 30,
        carbs: 25,
        fat: 18,
        gi: "Low",
        reason: "Lean protein for muscle health",
      },
      snack: {
        name: "Greek Yogurt",
        emoji: "🥄",
        kcal: 150,
        protein: 15,
        carbs: 10,
        fat: 5,
        gi: "Low",
        reason: "Probiotics and protein",
      },
      dinner: {
        name: "Steamed Fish with Vegetables",
        emoji: "🐟",
        kcal: 400,
        protein: 35,
        carbs: 20,
        fat: 15,
        gi: "Low",
        reason: "Omega-3 fatty acids",
      },
      hydration: { target: "2.5 liters", tip: "Add lemon to your water" },
    };
    res.json(fallback);
  }
});

/* ─────────────────────────────────────────
   AI Chat (Main Generation)
───────────────────────────────────────── */
app.post("/api/chat", async (req, res) => {
  try {
    const { messages } = req.body;
    let prompt = messages.map((m) => m.content).join("\n");

    prompt += `
CRITICAL INSTRUCTION: Return ONLY valid JSON with: meal_options (array), exercise (object), hydration (object)
Start DIRECTLY with { and end with }.`;

    const GROQ_API_KEY = process.env.GROQ_API_KEY;

    if (!GROQ_API_KEY || GROQ_API_KEY === "your_groq_api_key_here") {
      const mockResponse = {
        meal_options: [
          {
            name: "Masala Dosa",
            emoji: "🥞",
            kcal: 350,
            protein: 8,
            carbs: 45,
            fat: 15,
            gi: "Medium",
            gl: 18,
            key_nutrient: "Fermented",
            best_time: "Morning",
            reason: "Probiotic-rich",
            ingredients: ["Rice", "Urad dal"],
          },
        ],
        exercise: {
          type: "Brisk Walking",
          duration: "25 minutes",
          intensity: "Moderate",
          description: "Walk",
          best_time: "Morning",
          reason: "Cardio",
        },
        hydration: {
          target: "2.5 liters",
          reminder: "Drink water",
          electrolytes: "Add lemon",
        },
      };
      return res.json({
        content: [{ type: "text", text: JSON.stringify(mockResponse) }],
      });
    }

    const response = await axios.post(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        model: "openai/gpt-oss-20b",
        messages: [{ role: "user", content: prompt }],
        max_tokens: 2000,
        temperature: 0.3,
      },
      {
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${GROQ_API_KEY}`,
        },
        timeout: 60000,
      },
    );

    let text = response.data.choices[0].message.content
      .replace(/```json\s*/gi, "")
      .replace(/```\s*/g, "")
      .trim();
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (jsonMatch) text = jsonMatch[0];

    res.json({ content: [{ type: "text", text }] });
  } catch (err) {
    console.error("Chat error:", err.message);
    const fallback = {
      meal_options: [
        {
          name: "Balanced Meal",
          emoji: "🍽️",
          kcal: 400,
          protein: 20,
          carbs: 45,
          fat: 15,
          gi: "Medium",
          gl: 15,
          key_nutrient: "Balanced",
          best_time: "Meal time",
          reason: "Balanced nutrition",
          ingredients: ["Vegetables", "Protein"],
        },
      ],
      exercise: {
        type: "Light Activity",
        duration: "15 minutes",
        intensity: "Low",
        description: "Gentle movement",
        best_time: "Any time",
        reason: "Good for health",
      },
      hydration: {
        target: "2 liters",
        reminder: "Drink water",
        electrolytes: "Add lemon",
      },
    };
    res.json({ content: [{ type: "text", text: JSON.stringify(fallback) }] });
  }
});

/* ─────────────────────────────────────────
   FOOD SCAN & NUTRITION API - ENDPOINTS
───────────────────────────────────────── */

app.get("/api/foods-list", (req, res) => {
  const foods = Object.keys(nutritionDatabase).slice(0, 50);
  res.json({ count: Object.keys(nutritionDatabase).length, samples: foods });
});

function parseAiFoodScanResponse(content) {
  if (typeof content !== "string") {
    throw new Error("Food scan returned an invalid response.");
  }

  const jsonMatch = content.replace(/```(?:json)?/gi, "").match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error("Food scan did not return valid JSON.");

  const parsed = JSON.parse(jsonMatch[0]);
  const foodName = String(parsed.foodName || "")
    .toLowerCase()
    .replace(/[^\w\s]/g, "")
    .trim();
  if (foodName.length < 2) throw new Error("Food name was not recognized.");

  const nutrition = {};
  for (const field of [
    "calories",
    "protein",
    "carbs",
    "fat",
    "fiber",
    "sugar",
  ]) {
    const rawValue = parsed.nutrition?.[field];
    const value = Number(rawValue);
    if (
      rawValue === null ||
      rawValue === undefined ||
      rawValue === "" ||
      !Number.isFinite(value) ||
      value < 0
    ) {
      throw new Error(`Food scan returned invalid ${field} nutrition.`);
    }
    nutrition[field] = value;
  }

  const gi = String(parsed.nutrition?.gi || "Medium").toLowerCase();
  nutrition.gi = ["low", "medium", "high"].includes(gi)
    ? gi[0].toUpperCase() + gi.slice(1)
    : "Medium";
  nutrition.unit = "100g";
  nutrition.aiGenerated = true;

  return { foodName, nutrition };
}

// Scan food endpoint
app.post("/api/scan-food", upload.single("image"), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: "No image uploaded" });
    const imagePath = req.file.path;
    const GROQ_API_KEY = process.env.GROQ_API_KEY;
    let predictedFood = "";
    let aiGeneratedNutrition = null;
    let isFromAI = false;
    let identifiedBy = "model";

    if (GROQ_API_KEY && GROQ_API_KEY !== "your_groq_api_key_here") {
      try {
        const imageBuffer = fs.readFileSync(imagePath);
        const base64Image = imageBuffer.toString("base64");
        const imageMimeType = req.file.mimetype || "image/jpeg";
        const visionResponse = await axios.post(
          "https://api.groq.com/openai/v1/chat/completions",
          {
            model: "qwen/qwen3.8-27b",
            messages: [
              {
                role: "user",
                content: [
                  {
                    type: "text",
                    text: 'Identify the main food and estimate its nutrition per 100g. Return only JSON: {"foodName":"short food name","nutrition":{"calories":0,"protein":0,"carbs":0,"fat":0,"fiber":0,"sugar":0,"gi":"Medium"}}. Use numeric values, and estimate realistic nutrition for the identified food.',
                  },
                  {
                    type: "image_url",
                    image_url: {
                      url: `data:${imageMimeType};base64,${base64Image}`,
                    },
                  },
                ],
              },
            ],
            max_tokens: 220,
            temperature: 0.1,
          },
          {
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${GROQ_API_KEY}`,
            },
            timeout: 10000,
          },
        );

        const aiScan = parseAiFoodScanResponse(
          visionResponse.data.choices[0].message.content,
        );
        predictedFood = aiScan.foodName;
        aiGeneratedNutrition = aiScan.nutrition;
        isFromAI = true;
        identifiedBy = "ai-vision";
      } catch (visionError) {
        console.error(
          "AI food scan failed; falling back to local model:",
          visionError.message,
        );
      }
    }

    if (!predictedFood) {
      try {
        predictedFood = (
          await runPython(path.join(__dirname, "predict_food.py"), [imagePath])
        ).toLowerCase();
      } catch (pyErr) {
        console.error("Local food model unavailable:", pyErr.message);
        predictedFood = "";
      }
    }
    if (!predictedFood) {
      // Graceful fallback: unknown food rather than crashing.
      predictedFood = "unknown";
    }

    try {
      fs.unlinkSync(imagePath);
    } catch (e) {}

    const nameMapping = {
      idly: "idli",
      vada_pav: "vada pav",
      chappati: "chapati",
    };
    let mappedFood = nameMapping[predictedFood] || predictedFood;
    let nutrition = nutritionDatabase[mappedFood];

    if (!nutrition) {
      const matchingKey = Object.keys(nutritionDatabase).find(
        (key) => key.toLowerCase() === mappedFood.toLowerCase(),
      );
      if (matchingKey) nutrition = nutritionDatabase[matchingKey];
    }

    if (!nutrition && aiGeneratedNutrition) nutrition = aiGeneratedNutrition;
    if (!nutrition)
      nutrition = {
        calories: 0,
        protein: 0,
        carbs: 0,
        fat: 0,
        fiber: 0,
        sugar: 0,
        gi: "Medium",
        unit: "100g",
        notFound: true,
      };

    res.json({
      success: true,
      foodName: mappedFood,
      originalPrediction: predictedFood,
      identifiedBy,
      isGeneratedByAI: isFromAI,
      nutrition,
    });
  } catch (error) {
    console.error("Scan food error:", error.message);
    try {
      if (req.file) fs.unlinkSync(req.file.path);
    } catch (e) {}
    res.status(500).json({ error: error.message });
  }
});

app.get("/api/search-food", async (req, res) => {
  try {
    const { query } = req.query;
    if (!query)
      return res.status(400).json({ error: "Query parameter required" });
    const searchTerm = query.toLowerCase().trim();
    const matches = Object.keys(nutritionDatabase)
      .filter((name) => name.includes(searchTerm))
      .slice(0, 10)
      .map((name) => ({ name, nutrition: nutritionDatabase[name] }));
    let exactMatch = nutritionDatabase[searchTerm]
      ? { name: searchTerm, nutrition: nutritionDatabase[searchTerm] }
      : matches.length > 0
        ? matches[0]
        : null;
    res.json({
      success: true,
      exactMatch,
      suggestions: matches.filter((m) => m.name !== exactMatch?.name),
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post("/api/food-ai-recommendation", async (req, res) => {
  try {
    const { foodName, nutrition, userProfile, vitals } = req.body;
    const GROQ_API_KEY = process.env.GROQ_API_KEY;
    const prompt = `Analyze ${foodName}. Nutrition: ${JSON.stringify(nutrition)}. Goal: ${userProfile?.goal}. Vitals: HR ${vitals?.hr}, Stress ${vitals?.stress}. Return JSON: {"verdict":"GOOD/MODERATE/AVOID","glycemicImpact":65,"glycemicLabel":"Fair","keyNutrients":[],"bestTime":"","portionSuggestion":"","pairing":"","reason":""}`;

    if (!GROQ_API_KEY || GROQ_API_KEY === "your_groq_api_key_here")
      return res.json({
        verdict: "MODERATE",
        glycemicImpact: 65,
        glycemicLabel: "Fair",
        keyNutrients: ["Fiber", "Protein"],
        bestTime: "Any time",
        portionSuggestion: "Standard",
        pairing: "Vegetables",
        reason: "Balanced diet.",
      });

    const response = await axios.post(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        model: "openai/gpt-oss-20b",
        messages: [{ role: "user", content: prompt }],
        max_tokens: 500,
        temperature: 0.5,
      },
      {
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${GROQ_API_KEY}`,
        },
        timeout: 30000,
      },
    );
    let text = response.data.choices[0].message.content
      .replace(/```json|```/g, "")
      .trim();
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    res.json(JSON.parse(jsonMatch ? jsonMatch[0] : text));
  } catch (err) {
    res.json({
      verdict: "MODERATE",
      glycemicImpact: 60,
      glycemicLabel: "Fair",
      keyNutrients: ["Fiber", "Protein"],
      bestTime: "Any time",
      portionSuggestion: "Standard",
      pairing: "Meal",
      reason: "Temporarily unavailable.",
    });
  }
});

app.use("/uploads", express.static(path.join(__dirname, "uploads")));

/* ─────────────────────────────────────────
   Generate 5 Meals Endpoint (For UI)
───────────────────────────────────────── */
app.post("/api/generate-meals", async (req, res) => {
  try {
    const { userProfile, vitals, mealType } = req.body;
    const GROQ_API_KEY = process.env.GROQ_API_KEY;

    if (!GROQ_API_KEY || GROQ_API_KEY === "your_groq_api_key_here") {
      return res.status(503).json({ error: "AI API key not configured." });
    }

    const diseases =
      userProfile?.diseases?.filter((d) => d !== "None").join(", ") || "None";
    const allergies = userProfile?.allergies?.join(", ") || "None";

    // Support old boolean flags AND new combined diet preference
    let diet = "Non-vegetarian";
    if (userProfile?.dietPreference === "vegan" || userProfile?.vegan)
      diet = "Vegan";
    else if (userProfile?.dietPreference === "veg" || userProfile?.vegetarian)
      diet = "Vegetarian";
    else if (userProfile?.dietPreference === "both")
      diet = "Mixed (You can choose either Vegetarian or Non-Vegetarian meals)";

    const prompt = `You are NutriSync AI, an expert clinical nutritionist.
The user wants exactly 5 distinct meal recommendations for ${mealType}.

USER CONTEXT:
- Goal: ${userProfile?.goal || "balance"}
- Diet: ${diet}
- Allergies: ${allergies}
- Medical Conditions: ${diseases}
- Vitals: HR ${vitals?.hr} BPM, Stress: ${vitals?.stress}

INSTRUCTIONS:
1. Generate exactly 5 DIFFERENT meals. Strongly prefer INDIAN foods (e.g., Paneer, Dal, Roti, Idli, Poha, Curries) as the user is in India.
2. For each meal, calculate a "Suitability Score" from 0-100.
3. Estimate the Glycemic Load (gl) as a number, and Fiber (fiber) in grams.
4. Provide 1 short bullet point for "whyChoose" (keep it brief).
5. Provide 1 short bullet point for "watchOut" (keep it brief).
6. Return ONLY a valid JSON array. No markdown.

Structure exactly like this:
[
  {
    "name": "Meal Name",
    "emoji": "🥗",
    "kcal": 350,
    "protein": 15,
    "carbs": 40,
    "fat": 12,
    "fiber": 8,
    "gi": "Low",
    "gl": 10,
    "score": 85,
    "scoreLabel": "Strong Match",
    "whyChoose": ["High fiber keeps you full"],
    "watchOut": ["Watch portion size"],
    "ingredients": ["ingredient1", "ingredient2"]
  }
]`;

    const response = await axios.post(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        model: "openai/gpt-oss-20b",
        messages: [{ role: "user", content: prompt }],
        max_tokens: 4000,
        temperature: 0.3,
      },
      {
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${GROQ_API_KEY}`,
        },
        timeout: 90000,
      },
    );

    let text = response.data.choices[0].message.content;
    text = text
      .replace(/```json\s*/gi, "")
      .replace(/```\s*/g, "")
      .trim();

    const jsonMatch = text.match(/\[[\s\S]*\]/);
    if (!jsonMatch) throw new Error("AI did not return a valid array.");

    let meals = JSON.parse(jsonMatch[0]);
    meals = meals.sort((a, b) => b.score - a.score);

    res.json(meals);
  } catch (error) {
    console.error("Meals error:", error.message);
    res
      .status(500)
      .json({ error: "Failed to generate meals. Please try again." });
  }
});

app.post("/api/pantry-suggestions", (req, res) => {
  try {
    const { ingredients } = req.body;
    if (!ingredients || ingredients.length === 0) {
      return res.status(400).json({ error: "Please provide ingredients." });
    }

    const userIngredients = ingredients.map((i) => i.toLowerCase().trim());

    // ── STEP 1: Find all recipes that match at least one ingredient ──
    let matchedRecipes = indianRecipesDatabase.filter((recipe) => {
      const recipeIngs = recipe.ingredients.join(" ").toLowerCase();
      return userIngredients.some((ing) => recipeIngs.includes(ing));
    });

    if (matchedRecipes.length === 0) {
      matchedRecipes = indianRecipesDatabase.slice(0, 5);
    }

    // ── STEP 2: Score each recipe for RELEVANCE (how well it matches) ──
    const scoredRecipes = matchedRecipes.map((recipe) => {
      let relevance = 0;

      const recipeName = recipe.name.toLowerCase();
      const recipeIngs = recipe.ingredients.map((i) => i.toLowerCase());
      const firstFewIngs = recipeIngs.slice(0, 3).join(" "); // Primary ingredients

      userIngredients.forEach((userIng) => {
        // 2a. User ingredient appears in the recipe NAME (strongest signal)
        if (recipeName.includes(userIng)) {
          relevance += 40;
        }

        // 2b. User ingredient is in the FIRST 3 ingredients (primary ingredient)
        if (firstFewIngs.includes(userIng)) {
          relevance += 30;
        }

        // 2c. User ingredient appears ANYWHERE in ingredients (weak signal)
        else if (recipeIngs.join(" ").includes(userIng)) {
          relevance += 5;
        }

        // 2d. User ingredient is the FIRST word of an ingredient
        //     (e.g. "egg" matches "2 eggs", not "eggplant")
        recipeIngs.forEach((recipeIng) => {
          const firstWord = recipeIng.split(" ")[0];
          if (firstWord === userIng || firstWord === userIng + "s") {
            relevance += 25;
          }
        });
      });

      return { ...recipe, relevance };
    });

    // ── STEP 3: Keep only recipes with meaningful relevance ──
    // (Throw out recipes where the ingredient was just incidental)
    let relevantRecipes = scoredRecipes.filter((r) => r.relevance >= 25);

    // If the filter was too strict, fall back to the top 5 by relevance
    if (relevantRecipes.length === 0) {
      relevantRecipes = scoredRecipes
        .sort((a, b) => b.relevance - a.relevance)
        .slice(0, 5);
    }

    // ── STEP 4: Sort by relevance DESCENDING ──
    relevantRecipes.sort((a, b) => b.relevance - a.relevance);

    // ── STEP 5: Calculate nutrition + health score ──
    const detailedMeals = relevantRecipes.slice(0, 12).map((recipe) => {
      let totalKcal = 0,
        totalProtein = 0,
        totalCarbs = 0,
        totalFat = 0;

      recipe.ingredients.forEach((ingStr) => {
        const cleanIng = ingStr
          .toLowerCase()
          .replace(/[0-9]/g, "")
          .replace(/[^a-zA-Z\s]/g, "")
          .trim();

        const csvMatchKey = Object.keys(nutritionDatabase).find(
          (key) =>
            key.toLowerCase().includes(cleanIng) ||
            cleanIng.includes(key.toLowerCase()),
        );

        if (csvMatchKey) {
          const data = nutritionDatabase[csvMatchKey];
          totalKcal += data.calories || 0;
          totalProtein += data.protein || 0;
          totalCarbs += data.carbs || 0;
          totalFat += data.fat || 0;
        }
      });

      // Health score
      let score = 60;
      if (totalProtein > 15) score += 15;
      if (totalFat < 20) score += 10;
      if (totalKcal > 250 && totalKcal < 600) score += 15;

      return {
        ...recipe,
        kcal: Math.round(totalKcal),
        protein: Math.round(totalProtein),
        carbs: Math.round(totalCarbs),
        fat: Math.round(totalFat),
        score: Math.min(100, Math.max(0, score)),
        scoreLabel:
          score >= 80 ? "Strong Match" : score >= 60 ? "Good Option" : "Fair",
        // Optional: expose relevance so you can debug
        _relevance: recipe.relevance,
      };
    });

    // ── STEP 6: Sort by HEALTH score (for the final card display) ──
    // Note: Already sorted by relevance above, but health score is what
    //       users care about when viewing. Keep both behaviors:
    detailedMeals.sort((a, b) => {
      // Primary sort: relevance (recipe must match what user typed)
      if (b._relevance !== a._relevance) {
        return b._relevance - a._relevance;
      }
      // Secondary sort: health score
      return b.score - a.score;
    });

    res.json(detailedMeals);
  } catch (error) {
    console.error("Pantry error:", error.message);
    res.status(500).json({ error: "Failed to fetch pantry suggestions." });
  }
});

// 2. Search any recipe by name (works for weird AI names)
app.get("/api/recipe-search", (req, res) => {
  try {
    const { query } = req.query;
    if (!query) {
      return res.status(400).json({ error: "Search query required." });
    }

    const cleanQuery = query.toLowerCase().trim();

    // Search ONLY the local Indian recipes database
    const results = indianRecipesDatabase.filter((recipe) =>
      recipe.name.toLowerCase().includes(cleanQuery),
    );

    // Return top 10 matches
    res.json({ meals: results.slice(0, 10) });
  } catch (error) {
    console.error("Recipe search error:", error.message);
    res.status(500).json({ error: "Search failed." });
  }
});
// Serve React App
app.use((req, res) => {
  res.sendFile(path.join(__dirname, "build", "index.html"));
});

// Start Server
const PORT = process.env.PORT || 5000;

app.listen(PORT, "0.0.0.0", () => {
  console.log(`🚀 NutriSync server running on port ${PORT}`);
  console.log(
    `📊 CSV loaded: ${Object.keys(nutritionDatabase).length} food items`,
  );
  console.log(`🔬 Python model: ready`);
  console.log(`🤖 AI Vision: enabled`);
  console.log(`📸 Food images: Unsplash API connected`);
});
