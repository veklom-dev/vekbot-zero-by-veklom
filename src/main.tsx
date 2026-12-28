import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { ErrorBoundary } from './components/common/ErrorBoundary.tsx';
import { telemetryMonitor } from './services/monitoring/telemetry_monitor.ts';

// Initialize global APM & error tracking monitor
telemetryMonitor.init();

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);
