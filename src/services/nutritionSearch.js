import nutritionDatabase from "../data/nutritionDatabase.json";

export function searchNutrition(query, database = nutritionDatabase) {
  const searchTerm = query.toLowerCase().trim();
  if (!searchTerm) {
    return { exactMatch: null, suggestions: [] };
  }

  const matches = Object.keys(database)
    .filter((name) => name.includes(searchTerm))
    .slice(0, 10)
    .map((name) => ({ name, nutrition: database[name] }));

  const exactMatch = database[searchTerm]
    ? { name: searchTerm, nutrition: database[searchTerm] }
    : matches[0] || null;

  return {
    exactMatch,
    suggestions: matches.filter((match) => match.name !== exactMatch?.name),
  };
}
