import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/inter';
import '@xyflow/react/dist/base.css';
import './themes/tokens.css';
import { App } from './App';
import { usePreferences } from './stores/preferencesStore';
import { autosaver } from './storage/autosave';

async function bootstrap() {
  // Preferences are tiny; loading them first avoids a flash of default settings.
  await usePreferences.getState().load();
  autosaver.start();
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

void bootstrap();
