import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const expectedCount = 5723;
const ids = new Set();
let count = 0;

for (let part = 1; part <= 4; part += 1) {
  const path = resolve(root, 'public', 'data', `landmarks-${part}.json`);
  const data = JSON.parse(await readFile(path, 'utf8'));
  if (!Array.isArray(data.landmarks)) throw new Error(`Shard ${part}: campo landmarks ausente`);

  for (const place of data.landmarks) {
    if (!place.id || ids.has(place.id)) throw new Error(`ID ausente ou duplicado: ${place.id}`);
    ids.add(place.id);
    if (!Array.isArray(place.inGameCoordinates) || place.inGameCoordinates.length !== 2 ||
        !place.inGameCoordinates.every(Number.isFinite)) {
      throw new Error(`Coordenadas inválidas no local ${place.id}`);
    }
    if (!Array.isArray(place.tags)) throw new Error(`Tags ausentes no local ${place.id}`);
    count += 1;
  }
}

if (count !== expectedCount) throw new Error(`Catálogo incompleto: esperado ${expectedCount}, encontrado ${count}`);
const svg = await readFile(resolve(root, 'public', 'assets', 'basemap.svg'), 'utf8');
if (!svg.includes('<svg') || !svg.includes('viewBox=')) throw new Error('Mapa-base SVG inválido');

console.log(`Validação concluída: ${count} locais, IDs únicos, coordenadas válidas e mapa-base presente.`);
