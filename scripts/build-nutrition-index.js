const fs = require("fs");
const path = require("path");
const csv = require("csv-parser");

const sourcePath = path.join(__dirname, "..", "nutrition_data.csv");
const outputDirectory = path.join(__dirname, "..", "src", "data");
const outputPath = path.join(outputDirectory, "nutritionDatabase.json");
const nutritionDatabase = {};

function fail(error) {
  console.error("Failed to generate the nutrition search index:", error.message);
  process.exitCode = 1;
}

fs.createReadStream(sourcePath)
  .on("error", fail)
  .pipe(csv())
  .on("data", (row) => {
    const foodName = (row["Food Items"] || "").toLowerCase().trim();
    if (!foodName) return;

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
  })
  .on("error", fail)
  .on("end", () => {
    try {
      fs.mkdirSync(outputDirectory, { recursive: true });
      fs.writeFileSync(outputPath, JSON.stringify(nutritionDatabase));
      console.log(
        `Generated nutrition search index with ${Object.keys(nutritionDatabase).length} food items.`,
      );
    } catch (error) {
      fail(error);
    }
  });
