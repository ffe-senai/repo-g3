// Entrada do módulo ISOLADO (porta 8082): desenvolvimento, testes e demonstração.
// No App Shell a entrada é src/spa.tsx (robo-spa.js).
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import 'bootstrap/dist/css/bootstrap.min.css';
import '@smart40/ui/theme.css';
import './styles/robo.css';
import App from './App';
import { iniciarShellIsolado } from './dev/shellIsolado';
import { PainelSimulador } from './dev/PainelSimulador';

const shell = iniciarShellIsolado();
createRoot(document.getElementById('raiz-robo')!).render(
  <StrictMode>
    <App modo="isolado" extras={<PainelSimulador shell={shell} />} />
  </StrictMode>,
);
