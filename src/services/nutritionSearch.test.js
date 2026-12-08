import { searchNutrition } from "./nutritionSearch";

const nutrition = { calories: 100 };
const database = {
  apple: nutrition,
  "apple pie": { calories: 250 },
  banana: { calories: 90 },
};

test("searches the generated nutrition index without a backend request", () => {
  expect(searchNutrition("apple pie").exactMatch).toEqual({
    name: "apple pie",
    nutrition: {
      calories: 265,
      protein: 2,
      carbs: 42,
      fat: 11,
      fiber: 1,
      sugar: 18,
      gi: "Medium",
      unit: "100g",
    },
  });
});

test("returns the exact match and other matching foods as suggestions", () => {
  expect(searchNutrition(" APPLE ", database)).toEqual({
    exactMatch: { name: "apple", nutrition },
    suggestions: [{ name: "apple pie", nutrition: { calories: 250 } }],
  });
});

test("uses the first substring match when there is no exact match", () => {
  expect(searchNutrition("pie", database)).toEqual({
    exactMatch: { name: "apple pie", nutrition: { calories: 250 } },
    suggestions: [],
  });
});

test("returns no match when the query is absent from the database", () => {
  expect(searchNutrition("orange", database)).toEqual({
    exactMatch: null,
    suggestions: [],
  });
});

test("returns no matches for a blank query", () => {
  expect(searchNutrition("  ", database)).toEqual({
    exactMatch: null,
    suggestions: [],
  });
});
