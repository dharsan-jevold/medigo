import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const inputPath = process.argv[2];
if (!inputPath) {
  throw new Error('Pass the extracted GeoNames IN.txt file path as the first argument.');
}

const outputPath = path.resolve(scriptDirectory, '../src/data/india-pincode-centroids.json');
const rows = (await readFile(path.resolve(inputPath), 'utf8')).split(/\r?\n/);
const pincodes = new Map();

for (const row of rows) {
  if (!row) continue;
  const [country, postalCode, locality, state, , district, , , , latitudeText, longitudeText] = row.split('\t');
  const latitude = Number(latitudeText);
  const longitude = Number(longitudeText);
  if (
    country !== 'IN'
    || !/^\d{6}$/.test(postalCode || '')
    || !Number.isFinite(latitude)
    || !Number.isFinite(longitude)
    || latitude < 6
    || latitude > 38
    || longitude < 68
    || longitude > 98
  ) continue;

  let entry = pincodes.get(postalCode);
  if (!entry) {
    entry = {
      postalCode,
      coordinateCount: 0,
      latitudeTotal: 0,
      longitudeTotal: 0,
      localities: new Map(),
      cities: new Map(),
      states: new Map(),
    };
    pincodes.set(postalCode, entry);
  }
  entry.coordinateCount += 1;
  entry.latitudeTotal += latitude;
  entry.longitudeTotal += longitude;
  if (locality) entry.localities.set(locality, (entry.localities.get(locality) || 0) + 1);
  if (district) entry.cities.set(district, (entry.cities.get(district) || 0) + 1);
  if (state) entry.states.set(state, (entry.states.get(state) || 0) + 1);
}

function mostCommon(values) {
  return [...values.entries()].sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0]))[0]?.[0] || '';
}

const records = [...pincodes.values()]
  .map((entry) => {
    const state = mostCommon(entry.states);
    const city = mostCommon(entry.cities) || state;
    const locality = mostCommon(entry.localities) || city;
    return {
      postalCode: entry.postalCode,
      locality,
      city,
      state,
      latitude: Number((entry.latitudeTotal / entry.coordinateCount).toFixed(6)),
      longitude: Number((entry.longitudeTotal / entry.coordinateCount).toFixed(6)),
    };
  })
  .sort((left, right) => left.postalCode.localeCompare(right.postalCode));

if (!records.length) throw new Error('No valid Indian postal-code coordinates were found in the input file.');

await mkdir(path.dirname(outputPath), { recursive: true });
await writeFile(outputPath, `${JSON.stringify(records)}\n`, 'utf8');
console.log(`Wrote ${records.length} Indian PIN-code centroids to ${outputPath}`);
