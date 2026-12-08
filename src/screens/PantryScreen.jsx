// ─── PantryScreen.jsx ─────────────────────────────────────────
import { useState, useEffect } from "react";
import { API_BASE_URL } from "../config";
import { storage } from "../utils/storage";

export default function PantryScreen({ onNavigate }) {
  const [activeTab, setActiveTab] = useState("pantry"); // 'pantry' or 'search'

  // Pantry State
  const [ingredientInput, setIngredientInput] = useState("");
  const [pantryItems, setPantryItems] = useState([]);
  const [suggestions, setSuggestions] = useState([]);
  const [loadingPantry, setLoadingPantry] = useState(false);

  // Search State
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState(null);
  const [loadingSearch, setLoadingSearch] = useState(false);

  // Modal State
  const [selectedRecipe, setSelectedRecipe] = useState(null);

  // Image Cache State
  const [imageCache, setImageCache] = useState({});

  // --- Image Fetching Logic ---
  useEffect(() => {
    const fetchImages = async () => {
      const allMeals = [...suggestions, ...(searchResults || [])];
      // Filter out meals that already have a cached image
      const toFetch = allMeals.filter(
        (m) => m && m.name && !imageCache[m.name],
      );

      if (toFetch.length === 0) return;

      const newCache = { ...imageCache };

      await Promise.all(
        toFetch.map(async (meal) => {
          try {
            const res = await fetch(
              `${API_BASE_URL}/api/food-image?query=${encodeURIComponent(meal.name)}`,
            );
            const data = await res.json();
            if (data && data.image) {
              newCache[meal.name] = data.image;
            }
          } catch (err) {
            console.error("Image fetch failed for", meal.name, err);
          }
        }),
      );

      setImageCache(newCache);
    };

    fetchImages();
  }, [suggestions, searchResults]); // Runs when suggestions or search results change

  // --- Pantry Logic ---
  const addPantryItem = () => {
    const clean = ingredientInput.trim().toLowerCase();
    if (clean && !pantryItems.includes(clean)) {
      setPantryItems([...pantryItems, clean]);
      setIngredientInput("");
    }
  };

  const removePantryItem = (item) => {
    setPantryItems(pantryItems.filter((i) => i !== item));
  };

  const findRecipes = async () => {
    if (pantryItems.length === 0) return;
    setLoadingPantry(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/pantry-suggestions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ingredients: pantryItems }),
      });
      const data = await res.json();
      setSuggestions(data);
    } catch (err) {
      console.error(err);
    }
    setLoadingPantry(false);
  };

  // --- Search Logic ---
  const handleSearch = async (e) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setLoadingSearch(true);
    setSearchResults(null);
    try {
      const res = await fetch(
        `${API_BASE_URL}/api/recipe-search?query=${encodeURIComponent(searchQuery)}`,
      );
      const data = await res.json();

      if (!data.meals || data.meals.length === 0) {
        setSearchResults([]); // Set empty array to trigger the "No recipes found" UI
      } else {
        setSearchResults(data.meals);
      }
    } catch (err) {
      console.error(err);
    }
    setLoadingSearch(false);
  };

  // --- Logging Logic ---
  const logToDiary = (recipe) => {
    const user = storage.getUser();
    storage.addMeal(user?.uid, {
      name: recipe.name,
      emoji: "🍳",
      kcal: recipe.kcal || 0,
      protein: recipe.protein || 0,
      carbs: recipe.carbs || 0,
      fat: recipe.fat || 0,
      mealType: "Snack", // Default
    });
    alert("Added to diary!");
  };

  return (
    <div className="screen">
      {/* Header */}
      <div style={{ padding: "48px 24px 0" }}>
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            background: "rgba(37,99,235,0.1)",
            border: "1px solid rgba(37,99,235,0.2)",
            borderRadius: 100,
            padding: "5px 12px",
            marginBottom: 12,
          }}
        >
          <span
            style={{
              width: 6,
              height: 6,
              borderRadius: "50%",
              background: "var(--accent)",
              display: "inline-block",
            }}
          />
          <span
            style={{
              fontSize: 10,
              fontFamily: "var(--font-head)",
              fontWeight: 700,
              color: "var(--accent)",
              textTransform: "uppercase",
              letterSpacing: "0.08em",
            }}
          >
            Smart Kitchen
          </span>
        </div>
        <div
          style={{
            fontSize: 24,
            fontFamily: "var(--font-head)",
            fontWeight: 800,
            lineHeight: 1.15,
          }}
        >
          Cook from
          <br />
          <span style={{ color: "var(--accent)" }}>what you have 🍳</span>
        </div>
      </div>

      {/* Tabs */}
      <div
        style={{
          margin: "20px 24px 0",
          display: "flex",
          gap: 8,
          background: "var(--surface)",
          padding: 6,
          borderRadius: 16,
        }}
      >
        <div
          onClick={() => setActiveTab("pantry")}
          style={{
            flex: 1,
            textAlign: "center",
            padding: "10px",
            borderRadius: 12,
            background:
              activeTab === "pantry" ? "var(--surface2)" : "transparent",
            color:
              activeTab === "pantry" ? "var(--accent)" : "var(--text-muted)",
            fontFamily: "var(--font-head)",
            fontWeight: 700,
            fontSize: 12,
            cursor: "pointer",
          }}
        >
          My Pantry
        </div>
        <div
          onClick={() => setActiveTab("search")}
          style={{
            flex: 1,
            textAlign: "center",
            padding: "10px",
            borderRadius: 12,
            background:
              activeTab === "search" ? "var(--surface2)" : "transparent",
            color:
              activeTab === "search" ? "var(--accent)" : "var(--text-muted)",
            fontFamily: "var(--font-head)",
            fontWeight: 700,
            fontSize: 12,
            cursor: "pointer",
          }}
        >
          Search Recipe
        </div>
      </div>

      {/* --- TAB 1: PANTRY --- */}
      {activeTab === "pantry" && (
        <div className="animate-up" style={{ margin: "14px 24px 0" }}>
          <div
            style={{
              background: "var(--surface)",
              padding: 16,
              borderRadius: 16,
              border: "1px solid var(--card-border)",
            }}
          >
            <label className="input-label">What's in your kitchen?</label>
            <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
              <input
                className="input-field"
                placeholder="e.g. eggs, rice, onion"
                value={ingredientInput}
                onChange={(e) => setIngredientInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && addPantryItem()}
                style={{ flex: 1 }}
              />
              <button
                className="btn-primary"
                onClick={addPantryItem}
                style={{ width: "auto", padding: "0 20px" }}
              >
                Add
              </button>
            </div>

            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: 6,
                marginTop: 12,
              }}
            >
              {pantryItems.map((item) => (
                <div
                  key={item}
                  onClick={() => removePantryItem(item)}
                  style={{
                    fontSize: 12,
                    background: "var(--surface2)",
                    border: "1px solid var(--card-border)",
                    borderRadius: 100,
                    padding: "4px 10px",
                    color: "var(--text)",
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    gap: 4,
                  }}
                >
                  {item} <span style={{ color: "var(--red)" }}>×</span>
                </div>
              ))}
            </div>

            <button
              className="btn-primary"
              onClick={findRecipes}
              disabled={loadingPantry || pantryItems.length === 0}
              style={{ marginTop: 16, width: "100%" }}
            >
              {loadingPantry ? "Finding recipes..." : "Find What I Can Cook"}
            </button>
          </div>

          {/* Suggestions */}
          {suggestions.length > 0 && (
            <div style={{ marginTop: 20 }}>
              <div
                style={{
                  fontSize: 11,
                  fontFamily: "var(--font-head)",
                  fontWeight: 700,
                  color: "var(--text-muted)",
                  textTransform: "uppercase",
                  letterSpacing: "0.1em",
                  marginBottom: 10,
                }}
              >
                Top Suggestions
              </div>
              {suggestions.map((meal, i) => (
                <div
                  key={i}
                  style={{
                    background: "var(--surface)",
                    borderRadius: 16,
                    border: "1px solid var(--card-border)",
                    overflow: "hidden",
                    marginBottom: 14,
                  }}
                >
                  <div style={{ height: 120, position: "relative" }}>
                    {/* FIXED: Uses imageCache, falls back to placeholder if not loaded yet */}
                    <img
                      src={imageCache[meal.name] || meal.image}
                      alt={meal.name}
                      style={{
                        width: "100%",
                        height: "100%",
                        objectFit: "cover",
                      }}
                    />
                    <div
                      style={{
                        position: "absolute",
                        top: 8,
                        right: 8,
                        background: "rgba(0,0,0,0.7)",
                        padding: "4px 8px",
                        borderRadius: 8,
                      }}
                    >
                      <span
                        style={{
                          fontSize: 12,
                          fontWeight: 800,
                          color: "var(--accent)",
                        }}
                      >
                        {meal.score}/100
                      </span>
                    </div>
                  </div>
                  <div style={{ padding: 14 }}>
                    <div
                      style={{
                        fontSize: 16,
                        fontFamily: "var(--font-head)",
                        fontWeight: 800,
                      }}
                    >
                      {meal.name}
                    </div>
                    <div
                      style={{
                        fontSize: 11,
                        color: "var(--text-muted)",
                        marginBottom: 10,
                      }}
                    >
                      {meal.category} · {meal.area}
                    </div>

                    <div style={{ display: "flex", gap: 6, marginBottom: 12 }}>
                      {[
                        { label: "Cal", val: meal.kcal || "N/A" },
                        { label: "Protein", val: `${meal.protein || 0}g` },
                        { label: "Carbs", val: `${meal.carbs || 0}g` },
                        { label: "Fat", val: `${meal.fat || 0}g` },
                      ].map((m) => (
                        <div
                          key={m.label}
                          style={{
                            flex: 1,
                            background: "var(--surface2)",
                            borderRadius: 8,
                            padding: "6px",
                            textAlign: "center",
                          }}
                        >
                          <div
                            style={{
                              fontSize: 8,
                              color: "var(--text-muted)",
                              textTransform: "uppercase",
                            }}
                          >
                            {m.label}
                          </div>
                          <div
                            style={{
                              fontSize: 12,
                              fontWeight: 800,
                              color: "var(--accent)",
                            }}
                          >
                            {m.val}
                          </div>
                        </div>
                      ))}
                    </div>

                    <div style={{ display: "flex", gap: 10 }}>
                      <button
                        className="btn-outline"
                        onClick={() => setSelectedRecipe(meal)}
                        style={{ flex: 1, padding: "10px", fontSize: 12 }}
                      >
                        View Recipe
                      </button>
                      <button
                        className="btn-primary"
                        onClick={() => logToDiary(meal)}
                        style={{ flex: 1, padding: "10px", fontSize: 12 }}
                      >
                        + Log
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* --- TAB 2: SEARCH --- */}
      {activeTab === "search" && (
        <div className="animate-up" style={{ margin: "14px 24px 0" }}>
          <form onSubmit={handleSearch} style={{ display: "flex", gap: 8 }}>
            <input
              className="input-field"
              placeholder="Search any dish (e.g. Biryani)"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{ flex: 1 }}
            />
            <button
              type="submit"
              className="btn-primary"
              disabled={loadingSearch}
              style={{ width: "auto", padding: "0 20px" }}
            >
              🔍
            </button>
          </form>

          {loadingSearch && (
            <div
              style={{
                textAlign: "center",
                padding: 20,
                color: "var(--text-muted)",
              }}
            >
              Searching global recipes...
            </div>
          )}

          {searchResults && searchResults.length === 0 && (
            <div
              style={{
                textAlign: "center",
                padding: 20,
                color: "var(--text-muted)",
              }}
            >
              No recipes found for "{searchQuery}". Try a simpler name.
            </div>
          )}

          {searchResults &&
            searchResults.map((meal, i) => (
              <div
                key={i}
                onClick={() => setSelectedRecipe(meal)}
                style={{
                  background: "var(--surface)",
                  borderRadius: 16,
                  border: "1px solid var(--card-border)",
                  padding: 12,
                  marginTop: 10,
                  display: "flex",
                  gap: 12,
                  cursor: "pointer",
                }}
              >
                {/* FIXED: Uses imageCache for search results */}
                <img
                  src={imageCache[meal.name] || meal.image}
                  alt={meal.name}
                  style={{
                    width: 60,
                    height: 60,
                    borderRadius: 12,
                    objectFit: "cover",
                  }}
                />
                <div>
                  <div
                    style={{
                      fontSize: 14,
                      fontFamily: "var(--font-head)",
                      fontWeight: 800,
                    }}
                  >
                    {meal.name}
                  </div>
                  <div
                    style={{
                      fontSize: 11,
                      color: "var(--text-muted)",
                      marginTop: 4,
                    }}
                  >
                    {meal.category} · {meal.area}
                  </div>
                </div>
              </div>
            ))}
        </div>
      )}

      {/* --- RECIPE MODAL --- */}
      {selectedRecipe && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: "rgba(0,0,0,0.85)",
            zIndex: 1000,
            display: "flex",
            alignItems: "flex-end",
          }}
        >
          <div
            style={{
              background: "var(--bg)",
              width: "100%",
              maxHeight: "90vh",
              borderTopLeftRadius: 24,
              borderTopRightRadius: 24,
              overflowY: "auto",
              paddingBottom: 40,
            }}
            className="animate-up"
          >
            <div style={{ position: "relative" }}>
              {/* FIXED: Uses imageCache for modal */}
              <img
                src={imageCache[selectedRecipe.name] || selectedRecipe.image}
                alt="recipe"
                style={{ width: "100%", height: 200, objectFit: "cover" }}
              />
              <div
                onClick={() => setSelectedRecipe(null)}
                style={{
                  position: "absolute",
                  top: 16,
                  right: 16,
                  width: 36,
                  height: 36,
                  borderRadius: "50%",
                  background: "rgba(0,0,0,0.5)",
                  color: "white",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                  fontSize: 20,
                }}
              >
                ×
              </div>
            </div>
            <div style={{ padding: 24 }}>
              <div
                style={{
                  fontSize: 22,
                  fontFamily: "var(--font-head)",
                  fontWeight: 800,
                  marginBottom: 4,
                }}
              >
                {selectedRecipe.name}
              </div>
              <div
                style={{
                  fontSize: 12,
                  color: "var(--accent)",
                  marginBottom: 20,
                }}
              >
                {selectedRecipe.category} · {selectedRecipe.area}
              </div>

              <div
                style={{
                  fontSize: 14,
                  fontFamily: "var(--font-head)",
                  fontWeight: 700,
                  marginBottom: 8,
                }}
              >
                Ingredients
              </div>
              <ul
                style={{
                  paddingLeft: 20,
                  fontSize: 13,
                  color: "var(--text-muted)",
                  lineHeight: 1.6,
                  marginBottom: 20,
                }}
              >
                {selectedRecipe.ingredients.map((ing, i) => (
                  <li key={i}>{ing}</li>
                ))}
              </ul>

              <div
                style={{
                  fontSize: 14,
                  fontFamily: "var(--font-head)",
                  fontWeight: 700,
                  marginBottom: 8,
                }}
              >
                Instructions
              </div>
              <div
                style={{
                  fontSize: 13,
                  color: "var(--text-muted)",
                  lineHeight: 1.6,
                  whiteSpace: "pre-line",
                }}
              >
                {selectedRecipe.instructions}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
