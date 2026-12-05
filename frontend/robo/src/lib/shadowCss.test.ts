import { describe, expect, it } from 'vitest';
import { paraShadow } from './shadowCss';

describe('paraShadow', () => {
  it('acrescenta :host aos seletores globais', () => {
    expect(paraShadow(':root {--a:1}')).toBe(':root,:host {--a:1}');
    expect(paraShadow(':root,[data-bs-theme=light]{--bs-x:1}')).toBe(':root,:host,[data-bs-theme=light]{--bs-x:1}');
    expect(paraShadow('a{x:1}body{margin:0}')).toBe('a{x:1}body,:host{margin:0}');
    expect(paraShadow('html,body{height:100%}')).toBe('html,:host,body,:host{height:100%}');
  });
  it('não mexe em seletores compostos nem em classes parecidas', () => {
    expect(paraShadow('body .x{a:1}')).toBe('body .x{a:1}');
    expect(paraShadow('html[dir=rtl]{a:1}')).toBe('html[dir=rtl]{a:1}');
    expect(paraShadow('.body{a:1}.tp-body{b:2}')).toBe('.body{a:1}.tp-body{b:2}');
  });
});
