/**
 * Entrada do Module Federation (expose ".") para o App Shell da Estação SMART 4.0.
 *
 * O App Shell carrega o remoteEntry.js do G3 (variável G3_ENTRY) e renderiza este
 * componente na janela "Cobot UR", com o bridge do React 19: o módulo roda com o
 * próprio React, sem `shared`.
 *
 * O App Shell isola cada módulo em um Shadow DOM. Por isso o CSS vai num <style>
 * dentro da própria árvore do módulo (entra ao montar e sai ao desmontar) e os
 * seletores globais (:root, html, body) também valem no :host do shadow root.
 */
import { createBridgeComponent } from '@module-federation/bridge-react/v19';
import cssBootstrap from 'bootstrap/dist/css/bootstrap.min.css?inline';
import cssTema from '@smart40/ui/theme.css?inline';
import cssRobo from './styles/robo.css?inline';
import App from './App';
import { paraShadow } from './lib/shadowCss';

const CSS = paraShadow(cssBootstrap + cssTema + cssRobo);

export function ModuleRoot() {
  return (
    <>
      <style data-smart40-modulo="g3-cobot-ur">{CSS}</style>
      <div className="s40-app">
        <App modo="shell" />
      </div>
    </>
  );
}

export default createBridgeComponent({ rootComponent: ModuleRoot });
