import '@fontsource-variable/inter';
import '../themes/tokens.css';

// The landing page follows the same saved theme as the app.
try {
  const saved = JSON.parse(localStorage.getItem('foundycanvas:theme') || '{}') as {
    theme?: string;
  };
  const theme = saved.theme ?? 'system';
  const dark =
    theme === 'dark' || (theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.classList.toggle('dark', dark);
} catch {
  /* default theme */
}

document.getElementById('year')!.textContent = String(new Date().getFullYear());
