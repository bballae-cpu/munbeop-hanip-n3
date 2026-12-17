import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';
import { startCloudSync } from './lib/cloudSync';
import { applyReadabilityPrefsToDom, getReadabilityPrefs } from './lib/japaneseTypography';

applyReadabilityPrefsToDom(getReadabilityPrefs());

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

void startCloudSync();
