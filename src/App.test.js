import { render, screen } from '@testing-library/react';
import App from './App';

test('renders login screen', async () => {
  render(<App />);
  expect(await screen.findByText(/NutriSync AI/i)).toBeInTheDocument();
  expect(await screen.findByRole('button', { name: /sign in/i })).toBeInTheDocument();
});
