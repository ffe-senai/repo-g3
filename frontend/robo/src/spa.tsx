/**
 * Ciclo de vida Single-SPA do módulo do Grupo 3 (robo-spa.js).
 *
 * O App Shell (Grupo 1) registra no Import Map:
 *   "@smart40/robo": "https://<url-do-grupo3>.vercel.app/robo-spa.js"
 * e chama bootstrap → mount → unmount. Aqui não há conexão de rede: o módulo
 * só escuta 'smart40:telemetria' publicado pelo App Shell.
 */
import { createRoot, type Root } from 'react-dom/client';
import cssBootstrap from 'bootstrap/dist/css/bootstrap.min.css?inline';
import cssTema from '@smart40/ui/theme.css?inline';
import cssRobo from './styles/robo.css?inline';
import App from './App';

interface PropsSpa {
  name?: string;
  domElement?: HTMLElement;
  /** O App Shell pode já carregar o Bootstrap; nesse caso passa false. */
  incluirBootstrap?: boolean;
}

let raiz: Root | null = null;
let estilo: HTMLStyleElement | null = null;
let container: HTMLElement | null = null;

export async function bootstrap(): Promise<void> {}

export async function mount(props: PropsSpa = {}): Promise<void> {
  estilo = document.createElement('style');
  estilo.dataset.modulo = 'smart40-robo';
  estilo.textContent = (props.incluirBootstrap === false ? '' : cssBootstrap) + cssTema + cssRobo;
  document.head.appendChild(estilo);
  container = props.domElement ?? document.getElementById(`single-spa-application:${props.name ?? '@smart40/robo'}`);
  if (!container) {
    container = document.createElement('div');
    container.id = 'smart40-robo';
    document.body.appendChild(container);
  }
  container.classList.add('s40-app');
  raiz = createRoot(container);
  raiz.render(<App modo="shell" />);
}

export async function unmount(): Promise<void> {
  raiz?.unmount(); // remove listeners, para o laço do 3D e libera a GPU
  raiz = null;
  estilo?.remove();
  estilo = null;
  container?.classList.remove('s40-app');
  container = null;
}
