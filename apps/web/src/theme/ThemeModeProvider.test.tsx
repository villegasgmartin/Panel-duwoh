import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { ThemeModeProvider } from './ThemeModeProvider';
import { useThemeMode } from './useThemeMode';

function Toggle() {
  const { mode, toggleThemeMode } = useThemeMode();
  return <button onClick={toggleThemeMode}>{mode}</button>;
}

const mount = () =>
  render(
    <ThemeModeProvider>
      <Toggle />
    </ThemeModeProvider>,
  );

describe('tema', () => {
  it('arranca en oscuro y la elección queda guardada', async () => {
    const first = mount();
    const user = userEvent.setup();
    expect(screen.getByRole('button')).toHaveTextContent('dark');
    await user.click(screen.getByRole('button'));
    expect(screen.getByRole('button')).toHaveTextContent('light');
    first.unmount();

    mount();
    expect(screen.getByRole('button')).toHaveTextContent('light');
  });
});
