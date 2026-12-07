import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const expectedCount = 5723;
const expectedSafes = 113;
const ids = new Set();
let count = 0;
let positioned = 0;
let unpositioned = 0;
let outsideMap = 0;

for (let part = 1; part <= 4; part += 1) {
  const path = resolve(root, 'public', 'data', `landmarks-${part}.json`);
  const data = JSON.parse(await readFile(path, 'utf8'));
  if (!Array.isArray(data.landmarks)) throw new Error(`Shard ${part}: campo landmarks ausente`);

  for (const place of data.landmarks) {
    if (!place.id || ids.has(place.id)) throw new Error(`ID ausente ou duplicado: ${place.id}`);
    ids.add(place.id);
    if (place.inGameCoordinates == null) {
      unpositioned += 1;
    } else {
      if (!Array.isArray(place.inGameCoordinates) || place.inGameCoordinates.length !== 2 || !place.inGameCoordinates.every(Number.isFinite)) {
        throw new Error(`Coordenadas inválidas no local ${place.id}`);
      }
      positioned += 1;
      const [x, y] = place.inGameCoordinates;
      if (x * 2 < -32000 || x * 2 > 8000 || -y * 2 < -24000 || -y * 2 > 16000) outsideMap += 1;
    }
    if (!Array.isArray(place.tags)) throw new Error(`Tags ausentes no local ${place.id}`);
    count += 1;
  }
}

if (count !== expectedCount) throw new Error(`Catálogo incompleto: esperado ${expectedCount}, encontrado ${count}`);
const safeData = JSON.parse(await readFile(resolve(root, 'public', 'data', 'safes.json'), 'utf8'));
if (!Array.isArray(safeData.safes) || safeData.safes.length !== expectedSafes) throw new Error('Catálogo de cofres/códigos incompleto');
let positionedSafes = 0;
const safeSlugs = new Set();
for (const safe of safeData.safes) {
  if (!safe.slug || safeSlugs.has(safe.slug) || typeof safe.code !== 'string' || !safe.code.trim() || !safe.name) throw new Error(`Registro de cofre/código inválido ou duplicado: ${safe.slug || '(sem slug)'}`);
  safeSlugs.add(safe.slug);
  if (safe.inGameCoordinates != null) {
    if (!Number.isFinite(safe.inGameCoordinates.x) || !Number.isFinite(safe.inGameCoordinates.y)) throw new Error(`Coordenadas inválidas no cofre ${safe.slug}`);
    positionedSafes += 1;
  }
}
const svg = await readFile(resolve(root, 'public', 'assets', 'basemap.svg'), 'utf8');
if (!svg.includes('<svg') || !svg.includes('viewBox=')) throw new Error('Mapa-base SVG inválido');

console.log(`Validação concluída: ${count} locais (${positioned} com coordenadas, ${unpositioned} sem posição), IDs únicos, ${outsideMap} fora do recorte do mapa, ${safeData.safes.length} códigos (${positionedSafes} posicionados) e mapa-base presente.`);
