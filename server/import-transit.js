// Refresh only transit catalogs. Never delete city rows or their civic/neighborhood data.
const db = require('./db');
const { fetchUpstream, text, refreshCatalog } = require('./transit');

async function main() {
  const regions = await fetchUpstream('/regions');
  const region = regions?.find(region => region.id === 'bulgaria');
  if (!Array.isArray(region?.cities) || !region.cities.length) throw new Error('No Bulgarian city catalog');
  const cities = region.cities.filter(city => city.showInList !== false && !city.virtual && !city.simpleCrs && !/\(тест\)/i.test(text(city.name)));
  const failed = [];
  for (const city of cities) {
    try {
      await db.query(`INSERT INTO egrad.city (id,name,lat,lng,timezone,region)
        VALUES ($1,$2,$3,$4,$5,'bulgaria') ON CONFLICT (id) DO UPDATE SET
        name=EXCLUDED.name,lat=EXCLUDED.lat,lng=EXCLUDED.lng,timezone=EXCLUDED.timezone,region=EXCLUDED.region`,
      [city.id, text(city.name), city.location?.[0] ?? null, city.location?.[1] ?? null, city.timezone ?? null]);
      let network;
      for (let attempt = 0; attempt < 3; attempt++) {
        try { network = await refreshCatalog(city.id); break; }
        catch (error) { if (attempt === 2) throw error; await new Promise(resolve => setTimeout(resolve, 1500 * (attempt + 1))); }
      }
      console.log(`${text(city.name)}: ${network.routes.length} линии, ${network.stops.length} спирки`);
    } catch (error) { failed.push(city.id); console.error(`${city.id}: ${error.message}`); }
  }
  if (failed.length) throw new Error(`Catalogs not refreshed: ${failed.join(', ')}`);
}
main().catch(error => { console.error(error.message); process.exitCode = 1; })
  .finally(() => db.end()).then(() => process.exit(process.exitCode || 0));
