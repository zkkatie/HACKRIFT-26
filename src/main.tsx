import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './styles.css';
import { registerServiceWorker } from './registerSW';
import { initTextSize } from './a11y/textSize';

initTextSize(); // senior mode: the saved text size, before the first paint

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
registerServiceWorker();
