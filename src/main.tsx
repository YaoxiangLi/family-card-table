import { createRoot } from 'react-dom/client';
import './i18n';
import App from './app/App';
import './styles/main.css';
import './styles/tractor.css';
createRoot(document.getElementById('root')!).render(<App />);
