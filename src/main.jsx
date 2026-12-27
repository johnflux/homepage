import { createRoot } from 'react-dom/client';
import '@fontsource-variable/handjet';
import '@fontsource-variable/hanken-grotesk';
import '@fontsource/noto-sans-thai/thai-600.css';
import './style.css';
import App from './App.jsx';

createRoot(document.getElementById('root')).render(<App />);
