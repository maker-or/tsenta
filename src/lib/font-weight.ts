// Local decision (see AGENTS.md): user wants a heavier, rounder Allo.
// Registry defaults are wght 400 / 550 / 700 at ROND 50 (the font default);
// these tokens bump every step up and pin roundness to 100. A Fluid
// --overwrite reinstall restores the registry values — reapply this file.
export const fontWeights = {
  normal: "'wght' 560, 'opsz' 14, 'ROND' 100",
  semibold: "'wght' 720, 'opsz' 18, 'ROND' 100",
  bold: "'wght' 880, 'opsz' 25, 'ROND' 100",
} as const;
