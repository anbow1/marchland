// The Windows shell's window (desktop/preload.cjs), when the game runs in one: full screen and quitting, which a page
// cannot do for itself. In a browser, and in a Marchland.exe from before it, there is none.

export interface Shell {
  isFullScreen(): Promise<boolean>;
  setFullScreen(on: boolean): void;
  quit(): void;
}

export const shell: Shell | null = (globalThis as { marchlandShell?: Shell }).marchlandShell ?? null;
