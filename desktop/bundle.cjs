// The game packed in the exe, handed to the window under the game's own address (https://anbow1.github.io/marchland/).
// The page cannot tell the difference: its saves, its service worker and its updates are the ones it would have on
// the web, and the very first start needs no internet.
//
// Which file comes from where: sw.js lists every file of a version with a revision of each (tools/pwa/plugin.ts).
// The version published on the web is asked for first; without the internet the packed one stands. A file whose
// revision is the packed one's is read from the exe, any other is fetched: files of two versions never mix.
const fs = require('node:fs');
const path = require('node:path');

/** How long the web may take to say which version it has (ms) before the packed one is played. */
const ASK_MS = 4000;
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.wasm': 'application/wasm',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/plain; charset=utf-8',
};

/** A service worker's list of files, path to revision; null when the text is not ours. */
function filesOf(sw) {
  const listed = /^const FILES = (\{.*\});$/m.exec(sw);
  try {
    return listed ? JSON.parse(listed[1]) : null;
  } catch {
    return null;
  }
}

/** A version of the game: its service worker's text, its files' revisions and when it was made (ms). */
function versionOf(sw, atMs) {
  const files = filesOf(sw);
  return files ? { sw, files, atMs } : null;
}

/** The version packed in `dir`, or null when there is none (the shell run from its sources). */
function packedVersion(dir) {
  try {
    const { atMs } = JSON.parse(fs.readFileSync(path.join(dir, 'bundle.json'), 'utf8'));
    return versionOf(fs.readFileSync(path.join(dir, 'sw.js'), 'utf8'), atMs);
  } catch {
    return null;
  }
}

/**
 * Answers the window's requests. `fromWeb(url, init)` fetches past this handler; `memory` keeps when the newest version
 * ever handed out was made (`atMs`, null for none), and whether the window already keeps a game of an unknown date
 * (`hasOldGame`): without the internet an older packed version must never replace a newer one kept on the disk.
 */
function gameFiles({ game, dir, fromWeb, memory, askMs = ASK_MS }) {
  const base = new URL('.', game);
  const packed = packedVersion(dir);
  /** The version now handed out, or the asking for it. */
  let live = null;

  const ask = async () => {
    try {
      const answer = await fromWeb(new URL('sw.js', base).href, { cache: 'no-store', signal: AbortSignal.timeout(askMs) });
      if (!answer.ok) return packed;
      return versionOf(await answer.text(), Date.parse(answer.headers.get('last-modified') ?? '') || Date.now()) ?? packed;
    } catch {
      return packed;
    }
  };

  const answerWith = (body, name) => new Response(body, { headers: { 'content-type': MIME[path.extname(name).toLowerCase()] ?? 'application/octet-stream', 'cache-control': 'no-cache' } });

  const read = async (name) => answerWith(await fs.promises.readFile(path.join(dir, ...name.split('/'))), name);

  return {
    packed,
    /** Whether a request is for the game's own files. */
    owns: (request) => request.method === 'GET' && packed !== null && request.url.startsWith(base.href),
    async answer(request) {
      const name = decodeURIComponent(new URL(request.url).pathname.slice(base.pathname.length)) || 'index.html';
      if (name === 'sw.js') {
        // Asked for at the start and every half hour after: is there a newer version?
        live = ask();
        const version = await live;
        if (version === packed && (memory.atMs !== null ? memory.atMs > packed.atMs : memory.hasOldGame)) return Response.error();
        memory.atMs = version.atMs;
        return answerWith(version.sw, name);
      }
      const version = await (live ??= ask());
      const revision = Object.hasOwn(version.files, name) ? version.files[name] : undefined;
      // Only names the packed version lists are ever read from the disk.
      if (revision !== undefined && Object.hasOwn(packed.files, name) && packed.files[name] === revision) return read(name);
      try {
        const answer = await fromWeb(request);
        if (answer.ok || name !== 'index.html') return answer;
      } catch (error) {
        if (name !== 'index.html') throw error;
      }
      // The connection went between the question and the page: the packed game, whole.
      live = Promise.resolve(packed);
      return read(name);
    },
  };
}

module.exports = { gameFiles, packedVersion };
