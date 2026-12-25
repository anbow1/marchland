import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';

// The Windows shell's packed game (desktop/bundle.cjs): which file comes from the exe and which from the web.

interface Files {
  packed: { atMs: number } | null;
  owns(request: Request): boolean;
  answer(request: Request): Promise<Response>;
}
type FromWeb = (request: Request | string, init?: RequestInit) => Promise<Response>;
interface Memory {
  atMs: number | null;
  hasOldGame: boolean;
}
const { gameFiles } = createRequire(import.meta.url)('../desktop/bundle.cjs') as { gameFiles(options: { game: string; dir: string; fromWeb: FromWeb; memory: Memory; askMs?: number }): Files };

const GAME = 'https://example.test/marchland/';
const sw = (files: Record<string, string>): string => `const VERSION = 'x';\nconst FILES = ${JSON.stringify(files)};\n`;
const PACKED = { 'index.html': 'a1', 'assets/app-1.js': 'b1', 'maps/ground.json': 'c1' };
const NEWER = { 'index.html': 'a2', 'assets/app-2.js': 'b2', 'maps/ground.json': 'c1' };
const PACKED_AT = Date.parse('2026-12-01T00:00:00Z');
const NEWER_AT = Date.parse('2026-12-20T00:00:00Z');

const dir = mkdtempSync(join(tmpdir(), 'marchland-shell-'));
mkdirSync(join(dir, 'assets'));
mkdirSync(join(dir, 'maps'));
for (const name of Object.keys(PACKED)) writeFileSync(join(dir, name), `packed ${name}`);
writeFileSync(join(dir, 'sw.js'), sw(PACKED));
writeFileSync(join(dir, 'bundle.json'), JSON.stringify({ atMs: PACKED_AT }));
writeFileSync(join(dir, 'secret.txt'), 'not a file of the game');
afterAll(() => rmSync(dir, { recursive: true, force: true }));

/** The web with this version on it (null: no internet), and what was asked of it. */
function web(files: Record<string, string> | null): { fromWeb: FromWeb; asked: string[]; down: boolean } {
  const state = {
    asked: [] as string[],
    down: files === null,
    fromWeb: async (request: Request | string): Promise<Response> => {
      const url = typeof request === 'string' ? request : request.url;
      const name = new URL(url).pathname.slice('/marchland/'.length) || 'index.html';
      state.asked.push(name);
      if (state.down || files === null) throw new TypeError('no internet');
      if (name === 'sw.js') return new Response(sw(files), { headers: { 'last-modified': new Date(NEWER_AT).toUTCString() } });
      return name in files ? new Response(`web ${name}`) : new Response('', { status: 404 });
    },
  };
  return state;
}
const shell = (from: { fromWeb: FromWeb }, memory: Memory = { atMs: null, hasOldGame: false }): { files: Files; memory: Memory; get: (name: string) => Promise<Response> } => {
  const files = gameFiles({ game: GAME, dir, fromWeb: from.fromWeb, memory });
  return { files, memory, get: (name) => files.answer(new Request(GAME + name)) };
};

describe('the game packed in Marchland.exe', () => {
  it('plays whole without the internet, from the very first start', async () => {
    const { get, memory } = shell(web(null));
    expect(await (await get('')).text()).toBe('packed index.html');
    expect(await (await get('assets/app-1.js?v=1')).text()).toBe('packed assets/app-1.js');
    const worker = await get('sw.js');
    expect(worker.headers.get('content-type')).toContain('text/javascript');
    expect(await worker.text()).toBe(sw(PACKED));
    expect(memory.atMs).toBe(PACKED_AT);
  });

  it('fetches a newer version, but only the files that changed', async () => {
    const net = web(NEWER);
    const { get, memory } = shell(net);
    expect(await (await get('')).text()).toBe('web index.html');
    expect(await (await get('assets/app-2.js')).text()).toBe('web assets/app-2.js');
    expect(await (await get('maps/ground.json')).text()).toBe('packed maps/ground.json');
    expect(await (await get('sw.js')).text()).toBe(sw(NEWER));
    expect(net.asked).not.toContain('maps/ground.json');
    expect(memory.atMs).toBe(NEWER_AT);
  });

  it('never gives an old file for a new one when the connection goes', async () => {
    const net = web(NEWER);
    const { get } = shell(net);
    await get('sw.js');
    net.down = true;
    await expect(get('assets/app-2.js')).rejects.toThrow();
    // The page itself: the packed game, whole.
    expect(await (await get('')).text()).toBe('packed index.html');
    expect(await (await get('assets/app-1.js')).text()).toBe('packed assets/app-1.js');
  });

  it('does not put an older packed version in the place of a newer one kept on the disk', async () => {
    expect((await shell(web(null), { atMs: NEWER_AT, hasOldGame: true }).get('sw.js')).type).toBe('error');
    // A game kept by an earlier exe, of a date nobody wrote down: left alone too, until the web is there.
    expect((await shell(web(null), { atMs: null, hasOldGame: true }).get('sw.js')).type).toBe('error');
    expect(await (await shell(web(NEWER), { atMs: null, hasOldGame: true }).get('sw.js')).text()).toBe(sw(NEWER));
    // A newer exe brings its own version even without the internet.
    expect(await (await shell(web(null), { atMs: PACKED_AT - 1, hasOldGame: true }).get('sw.js')).text()).toBe(sw(PACKED));
  });

  it('answers only for the game, and reads only the game’s files', async () => {
    const { files, get } = shell(web(null));
    expect(files.owns(new Request('https://example.test/other/'))).toBe(false);
    expect(files.owns(new Request(GAME, { method: 'POST', body: 'x' }))).toBe(false);
    expect(files.owns(new Request(`${GAME}index.html`))).toBe(true);
    for (const name of ['secret.txt', 'bundle.json', '..%2f..%2fetc%2fpasswd', 'constructor']) await expect(get(name)).rejects.toThrow();
  });
});
