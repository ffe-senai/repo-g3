/**
 * O App Shell monta cada módulo dentro de um Shadow DOM, onde `:root`, `html` e `body`
 * não casam com nada. Acrescenta `:host` a esses seletores para que as variáveis do tema
 * e os estilos de base (Bootstrap e theme.css) também valham dentro do shadow root.
 *
 *   `:root{…}`                    → `:root,:host{…}`
 *   `:root,[data-bs-theme=light]` → `:root,:host,[data-bs-theme=light]`
 *   `body{…}`                     → `body,:host{…}`
 *
 * Seletores compostos (`body .x`, `html[dir]`) ficam como estão.
 */
export const paraShadow = (css: string): string =>
  css.replace(/(^|[\s,{}])(:root|html|body)(?=\s*[,{])/g, '$1$2,:host');
