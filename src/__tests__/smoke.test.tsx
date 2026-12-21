import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import App from '../App';

test('renders Dialed shell', () => {
  render(<App />);
  expect(screen.getByText('Dialed')).toBeInTheDocument();
});
