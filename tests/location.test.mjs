import { test } from 'node:test';
import assert from 'node:assert/strict';
import { photonToTags, toPlaces, explainFailure } from '../js/location.js';

test('Photon results become classified places, nearest first', () => {
  const features = [
    { properties: { osm_key: 'amenity', osm_value: 'fast_food', name: "Dunkin'" }, geometry: { coordinates: [-73.9930, 40.7507] } },
    { properties: { osm_key: 'amenity', osm_value: 'pharmacy', name: 'CVS Pharmacy' }, geometry: { coordinates: [-73.9934, 40.7505] } },
  ];
  const places = toPlaces(features.map(photonToTags), 40.7505, -73.9934);
  assert.equal(places[0].name, 'CVS Pharmacy');
  assert.ok(places[0].cats.includes('drugstore'));
  assert.ok(places[1].cats.includes('dining'));
});

test('places that share a name say which is which', () => {
  const at = (tags, dLat = 0) => ({ tags, lat: 40.0001 + dLat, lon: -76.0 });
  const names = (raw) => toPlaces(raw, 40, -76).map((p) => p.name).sort();
  // A store and a gas station of the same brand.
  assert.deepEqual(names([
    at({ name: 'Turkey Hill', amenity: 'fuel' }),
    at({ name: 'Turkey Hill', shop: 'convenience' }),
    at({ name: 'CVS Pharmacy', amenity: 'pharmacy' }),
  ]), ['CVS Pharmacy', 'Turkey Hill gas station', 'Turkey Hill store']);
  // Two of the same kind: tell them apart by street.
  assert.deepEqual(names([
    at({ name: 'Shell', amenity: 'fuel', 'addr:street': 'Main Street' }),
    at({ name: 'Shell', amenity: 'fuel', 'addr:street': 'Oak Avenue' }, 0.001),
  ]), ['Shell on Main Street', 'Shell on Oak Avenue']);
  // One place listed twice (point and building) still shows once, with its plain name.
  assert.deepEqual(names([at({ name: 'Wawa', amenity: 'fuel' }), at({ name: 'Wawa', amenity: 'fuel' }, 0.0001)]), ['Wawa']);
});

test('error messages say what actually happened', () => {
  const down = [{ name: 'Photon', error: 'server error 500' }, { name: 'Overpass', error: 'no answer within 10 s' }];
  assert.match(explainFailure({ online: false, internet: false, attempts: down, radius: 120 }).message, /offline/);
  assert.match(explainFailure({ online: true, internet: false, attempts: down, radius: 120 }).message, /couldn't reach the internet/);
  const services = explainFailure({ online: true, internet: true, attempts: down, radius: 120 });
  assert.match(services.message, /map services .* aren't answering.*internet connection is working/);
  assert.match(services.details, /Photon: server error 500 · Overpass: no answer within 10 s/);
  const empty = explainFailure({ online: true, internet: true, attempts: [{ name: 'Photon', count: 0 }, { name: 'Overpass', error: 'x' }], radius: 120 });
  assert.match(empty.message, /No stores are on the map within 120 m/);
});
