import { render, screen } from '@testing-library/react';
import { Button } from '../components/Common/Button';

test('renders button label', () => {
  render(<Button>Click me</Button>);
  expect(screen.getByRole('button', { name: /click me/i })).toBeInTheDocument();
});

test('respects disabled state', () => {
  render(<Button disabled>Disabled</Button>);
  expect(screen.getByRole('button', { name: /disabled/i })).toBeDisabled();
});
