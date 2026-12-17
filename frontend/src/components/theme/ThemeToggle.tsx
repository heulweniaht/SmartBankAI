import { Moon, Sun } from 'lucide-react';
import { useTheme } from './ThemeProvider';

export function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const nextTheme = theme === 'light' ? 'dark' : 'light';

  return (
    <button
      type="button"
      className="icon-button theme-toggle"
      aria-label={`Chuyển sang chế độ ${nextTheme === 'dark' ? 'tối' : 'sáng'}`}
      aria-pressed={theme === 'dark'}
      title={`Chế độ ${theme === 'dark' ? 'tối' : 'sáng'}`}
      onClick={toggleTheme}
    >
      {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
    </button>
  );
}
