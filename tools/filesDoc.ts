import { readdirSync, readFileSync, statSync } from 'node:fs';

// blueprint/FILES.md: every file the game loads from public/, read from the files themselves (kind, triangles,
// bones, clips, size), so the list cannot go stale. Where each came from and its licence: blueprint/ASSETS.md
// and the CREDITS.md beside the files.

const PUBLIC = new URL('../public/', import.meta.url);

interface Clip {
  name: string;
  frames: number;
}
interface Model {
  triangles?: number[];
  bones?: unknown[];
  clips?: Clip[];
  limbs?: unknown;
  parts?: unknown;
  size?: number;
}

const kb = (bytes: number): string => (bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} kB`);

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(new URL(dir, PUBLIC)).sort()) {
    const rel = `${dir}${name}`;
    if (statSync(new URL(rel, PUBLIC)).isDirectory()) out.push(...walk(`${rel}/`));
    else out.push(rel);
  }
  return out;
}

function modelRow(path: string): string {
  const m = JSON.parse(readFileSync(new URL(path, PUBLIC), 'utf8')) as Model;
  const tris = m.triangles ? Math.round(m.triangles.length / 3) : 0;
  const kind = m.bones ? 'szkielet' : m.limbs ? 'części (limbs)' : m.parts ? 'koń z części' : 'bryła (prop)';
  const bones = m.bones ? String(m.bones.length) : '—';
  const clips = m.clips && m.clips.length > 0 ? m.clips.map((c) => `${c.name} (${c.frames})`).join(', ') : '—';
  const bytes = statSync(new URL(path, PUBLIC)).size;
  return `| \`${path}\` | ${kind} | ${tris} | ${bones} | ${clips} | ${kb(bytes)} |`;
}

interface Building {
  file: string;
  triangles: number;
  far?: string;
  farTriangles?: number;
  front?: boolean;
}

function buildingRows(): string {
  const index = JSON.parse(readFileSync(new URL('buildings/index.json', PUBLIC), 'utf8')) as Record<string, Building>;
  const byKind = new Map<string, [string, Building][]>();
  for (const [key, b] of Object.entries(index)) {
    const [kind, level] = key.split(':') as [string, string];
    byKind.set(kind, [...(byKind.get(kind) ?? []), [level, b]]);
  }
  return [...byKind.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([kind, levels]) => {
      const cells = levels.map(([level, b]) => `${level}: ${b.triangles}${b.farTriangles ? ` / ${b.farTriangles}` : ''}${b.front ? ' (przód)' : ''}`).join(' · ');
      return `| \`${kind}\` | ${cells} |`;
    })
    .join('\n');
}

export function filesDoc(): string {
  const all = walk('');
  const models = all.filter((p) => /^(soldiers|people|props)\/.*\.json$/.test(p));
  const sizeOf = (prefix: string): string => kb(all.filter((p) => p.startsWith(prefix)).reduce((n, p) => n + statSync(new URL(p, PUBLIC)).size, 0));
  const count = (prefix: string): number => all.filter((p) => p.startsWith(prefix)).length;
  const sounds = all.filter((p) => p.startsWith('sounds/') && p.endsWith('.mp3')).map((p) => `\`${p.slice(7)}\``);
  const surfaces = [...new Set(all.filter((p) => p.startsWith('surfaces/') && p.endsWith('.ktx2')).map((p) => p.slice(9).replace(/_(color|normal|orm)\.ktx2$/, '')))];
  return `# Marchland — spis plików gry (\`public/\`)

> Generowany z samych plików przez \`npm run docs\` (tools/filesDoc.ts): nie poprawiać ręcznie.
> Skąd jest każdy plik i na jakiej licencji: [ASSETS.md](ASSETS.md) i \`CREDITS.md\` obok plików.
> Formaty plików: \`asset-pack/FORMATS.md\`; jak je zrobić z modelu: [BLENDER.md](BLENDER.md).

| Katalog | Plików | Razem | Co |
|---|---|---|---|
| \`soldiers/\` | ${count('soldiers/')} | ${sizeOf('soldiers/')} | żołnierze, jeźdźcy, konie (JSON: szkielet z klipami albo części) |
| \`people/\` | ${count('people/')} | ${sizeOf('people/')} | mieszczanie i rzemieślnicy (JSON ze szkieletem i klipami pracy) |
| \`props/\` | ${count('props/')} | ${sizeOf('props/')} | działa, wozy, zwierzęta, towary, broń (JSON: bryła) |
| \`buildings/\` | ${count('buildings/')} | ${sizeOf('buildings/')} | budynki na każdy poziom (glTF .glb, z wersją z daleka \`_far\`), mur, brama, \`index.json\` |
| \`surfaces/\` | ${count('surfaces/')} | ${sizeOf('surfaces/')} | tekstury powierzchni KTX2 (kolor, normalne, ORM) |
| \`sounds/\` | ${count('sounds/')} | ${sizeOf('sounds/')} | odgłosy walki i pracy (mp3) |
| \`icons/\` | ${count('icons/')} | ${sizeOf('icons/')} | ikony aplikacji (PWA) |

## Modele postaci i rzeczy

Kości: liczba kości szkieletu; klipy: nazwa (liczba klatek wypieczonych do tekstury animacji).

| Plik | Rodzaj | Trójkąty | Kości | Klipy (klatki) | Rozmiar |
|---|---|---|---|---|---|
${models.map(modelRow).join('\n')}

## Budynki

\`buildings/<rodzaj>_<poziom>.glb\`; w komórce: poziom: trójkąty / trójkąty wersji z daleka. Poziomy 1–3 to epoka
pierwsza (\`b\` — druga odmiana domu), 4–5 to epoki druga i trzecia (przód budynku z własnego zestawu dokładany do
bryły poziomu 3: „przód”). Do tego \`wall.glb\` (odcinek muru) i \`gate.glb\` (brama).

| Rodzaj | Poziomy |
|---|---|
${buildingRows()}

## Powierzchnie i dźwięki

Powierzchnie (\`surfaces/<nazwa>_color|normal|orm.ktx2\`, ze skanów w \`src/assets/photo\` przez
\`tools/encode_surfaces.mjs\`): ${surfaces.map((s) => `\`${s}\``).join(', ')}.

Dźwięki (\`sounds/\`): ${sounds.join(', ')}.
`;
}
