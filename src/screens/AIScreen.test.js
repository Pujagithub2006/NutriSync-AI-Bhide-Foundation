import { fireEvent, render, screen } from "@testing-library/react";
import AIScreen from "./AIScreen";

test("shows the full-day meal plan after the request succeeds", async () => {
  const plan = {
    breakfast: {
      name: "Masala Dosa",
      emoji: "🥞",
      kcal: 350,
      protein: 8,
      carbs: 45,
      fat: 15,
      gi: "Medium",
      reason: "A balanced breakfast",
    },
    lunch: {
      name: "Vegetable Pulao",
      kcal: 380,
      protein: 9,
      carbs: 55,
      fat: 12,
      gi: "Medium",
    },
    snack: {
      name: "Fruit and Nuts",
      kcal: 200,
      protein: 5,
      carbs: 25,
      fat: 10,
      gi: "Low",
    },
    dinner: {
      name: "Vegetable Soup",
      kcal: 250,
      protein: 6,
      carbs: 30,
      fat: 8,
      gi: "Low",
    },
    hydration: { target: "2.5 liters", tip: "Drink regularly" },
  };
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    json: async () => plan,
  });

  render(<AIScreen />);
  fireEvent.click(
    screen.getByRole("button", { name: /Get Full Day Meal Plan/i }),
  );

  expect(await screen.findByText("Full Day Meal Plan")).toBeInTheDocument();
  expect(screen.getByText("Masala Dosa")).toBeInTheDocument();
  expect(screen.getByText("Vegetable Soup")).toBeInTheDocument();
  expect(screen.getByText(/Hydration · 2.5 liters/)).toBeInTheDocument();
});
