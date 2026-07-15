const express = require('express');
const { authMiddleware } = require('../middleware/auth');

const router = express.Router();
router.use(authMiddleware);

const OVERPASS_URL = 'https://overpass-api.de/api/interpreter';

// Fetches REAL nearby police stations, hospitals, pharmacies, and transit
// stops from OpenStreetMap's free Overpass API — no API key required.
router.get('/nearby', async (req, res) => {
  const lat = parseFloat(req.query.lat);
  const lng = parseFloat(req.query.lng);
  if (Number.isNaN(lat) || Number.isNaN(lng)) {
    return res.status(400).json({ error: 'lat and lng query params are required' });
  }

  const radiusMeters = 2000; // 2km search radius

  const query = `
    [out:json][timeout:15];
    (
      node["amenity"="police"](around:${radiusMeters},${lat},${lng});
      node["amenity"="hospital"](around:${radiusMeters},${lat},${lng});
      node["amenity"="pharmacy"](around:${radiusMeters},${lat},${lng});
      node["highway"="bus_stop"](around:${radiusMeters},${lat},${lng});
    );
    out body 20;
  `;

  try {
    const response = await fetch(OVERPASS_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: query
    });

    if (!response.ok) throw new Error(`Overpass API returned ${response.status}`);

    const data = await response.json();
    const typeMap = { police: 'police', hospital: 'hospital', pharmacy: 'pharmacy', bus_stop: 'transit' };

    const places = (data.elements || [])
      .map(el => ({
        name: (el.tags && el.tags.name) || defaultNameFor(el.tags),
        type: (el.tags && (typeMap[el.tags.amenity] || typeMap[el.tags.highway])) || 'other',
        latitude: el.lat,
        longitude: el.lon
      }))
      .filter(p => p.latitude && p.longitude);

    res.json(places);
  } catch (err) {
    console.error('Overpass API error:', err.message);
    // Fall back to a small illustrative set so the map/tab never looks broken
    // if OpenStreetMap's free servers are briefly rate-limiting or slow.
    res.json([
      { name: 'Police Station (fallback data)', type: 'police', latitude: lat + 0.004, longitude: lng + 0.003 },
      { name: 'Pharmacy (fallback data)', type: 'pharmacy', latitude: lat - 0.003, longitude: lng + 0.002 },
      { name: 'Hospital (fallback data)', type: 'hospital', latitude: lat + 0.002, longitude: lng - 0.004 }
    ]);
  }
});

function defaultNameFor(tags) {
  if (!tags) return 'Unnamed place';
  if (tags.amenity === 'police') return 'Police Station';
  if (tags.amenity === 'hospital') return 'Hospital';
  if (tags.amenity === 'pharmacy') return 'Pharmacy';
  if (tags.highway === 'bus_stop') return 'Bus Stop';
  return 'Unnamed place';
}

module.exports = router;
