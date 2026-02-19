const refineryLocations = {
  "Jamnagar Refinery (Oil) - Gujarat": { lat: 22.4666, lon: 70.0666 },
  "Panipat Refinery (Oil) - Haryana": { lat: 29.3909, lon: 76.9635 },
  "Paradip Refinery (Oil) - Odisha": { lat: 20.3167, lon: 86.6167 },
  "Bina Refinery (Oil) - Madhya Pradesh": { lat: 24.2000, lon: 78.2000 },
  "Mumbai Refinery (Oil) - Maharashtra": { lat: 19.0760, lon: 72.8777 },
  "Vadinar Refinery (Oil) - Gujarat": { lat: 22.3081, lon: 69.6111 },
  "Mangalore Refinery (Oil) - Karnataka": { lat: 12.8732, lon: 74.8421 },
  "Koyali Refinery (Oil) - Gujarat": { lat: 22.3600, lon: 73.1700 },
  "Haldia Refinery (Oil) - West Bengal": { lat: 22.0333, lon: 88.0633 },
  "Numaligarh Refinery (Oil) - Assam": { lat: 26.6012, lon: 93.7750 },
  "Hazira Gas Processing Complex (Gas) - Gujarat": { lat: 21.1167, lon: 72.6667 },
  "Dabhol LNG Terminal (Gas) - Maharashtra": { lat: 17.5833, lon: 73.2000 },
  "Dahej LNG Terminal (Gas) - Gujarat": { lat: 21.7000, lon: 72.5000 },
  "Kochi LNG Terminal (Gas) - Kerala": { lat: 9.9312, lon: 76.2673 }
};

const API_KEY = "f266b0fa7693181ee55a3f15a75c9fc3"; // Replace with your API Key
const CACHE_DURATION = 10 * 60 * 1000; // 10 minutes in milliseconds
const userLocation = localStorage.getItem("selectedRefinery");
let matchedLocation = null;
for (let key in refineryLocations) {
  if (key.toLowerCase() === userLocation?.toLowerCase()) {
    matchedLocation = key;
    break;
  }
}
if (!matchedLocation) {
  document.getElementById("resultContainer").innerHTML =
    `<h2>No matching refinery found for "${userLocation}".</h2>`;
} 
else {
  const { lat, lon } = refineryLocations[matchedLocation];
  const cacheKey = `weatherData_${matchedLocation}`;
  const cached = localStorage.getItem(cacheKey);
  let cachedData = null;
  if (cached) {
    try {
      cachedData = JSON.parse(cached);
    } catch (e) {//
      cachedData = null;
    }
  }
  const now = Date.now();
  if (cachedData && (now - cachedData.timestamp < CACHE_DURATION)) {
    displayWeatherData(cachedData.data, lat, lon, matchedLocation);         //This avoids unnecessary API calls and loads instantly.
  } else {
    fetch(`https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&appid=${API_KEY}&units=metric`)
    .then(res => res.json())
    .then(weatherData => {
      localStorage.setItem(cacheKey, JSON.stringify({ timestamp: now, data: weatherData }));
      displayWeatherData(weatherData, lat, lon, matchedLocation);
    })
    .catch(err => {
      console.error("Error fetching data:", err);
      document.getElementById("resultContainer").innerHTML = `<p>Error fetching weather data.</p>`;
    });
  }
}

function displayWeatherData(weatherData, lat, lon, matchedLocation) {
  const windSpeed = weatherData.wind.speed;
  const temperature = weatherData.main.temp;
  const humidity = weatherData.main.humidity;
  // Use a simple UV index estimation based on time of day and latitude as fallback
  const hour = new Date().getUTCHours();
  let uvIndex = 0;
  if (hour >= 10 && hour <= 16) {
    uvIndex = Math.min(11, Math.max(0, (12 - Math.abs(lat) / 10)));
  }
  const threat = getThreatLevel(windSpeed, uvIndex, temperature, humidity);
  const threatZones = calculateThreatZones(windSpeed, uvIndex, temperature, humidity);
  const refineryType = matchedLocation.includes("Gas") ? "Gas Processing Plant" : "Oil Refinery";
  document.getElementById("resultContainer").innerHTML = `
   <h2>${matchedLocation}</h2>
   <p><strong>Type:</strong> ${refineryType}</p>
   <p><strong>Wind Speed:</strong> ${windSpeed} m/s</p>
   <p><strong>Estimated UV Index (Radiation):</strong> ${uvIndex.toFixed(1)}</p>
   <p><strong>Temperature:</strong> ${temperature} °C</p>
   <p><strong>Humidity:</strong> ${humidity} %</p>
   <p><strong>Threat Level:</strong> <span style="color:${threatColor(threat)};">${threat}</span></p>
   <h3>Estimated Threat Zone Radius</h3>
   <ul>
     <li>🔥 High Radiation & Blast: ${threatZones.high} meters</li>
     <li>⚠️ Medium Radiation Zone: ${threatZones.medium} meters</li>
     <li>🟢 Low Risk Buffer Zone: ${threatZones.low} meters</li>
   </ul>`;
  renderMap(lat, lon, matchedLocation, threatZones);
}
function getThreatLevel(wind, uv, temp, humidity) {
  if (uv > 10 || wind > 20 || temp > 40 || humidity < 20) return "High";
  if (uv > 6 || wind > 10 || temp > 30 || humidity < 40) return "Moderate";
  return "Low";
}
function threatColor(level) {
  if (level === "High") return "red";
  if (level === "Moderate") return "orange";
  return "green";
}
function calculateThreatZones(windSpeed, uvIndex, temp, humidity) {
  const baseRadius = 3000;
  const highZone = baseRadius + (windSpeed * 150) + (uvIndex * 100) + (temp * 50) - (humidity * 20);
  const mediumZone = highZone + 2000;
  const lowZone = mediumZone + 3000;
  return {
    high: Math.round(highZone),
    medium: Math.round(mediumZone),
    low: Math.round(lowZone)
  };
}
let evacuationRouteLayer = null;
let userLocationMarker = null;
const safeZones = [
  { name: "Safe Zone 1", lat: 21.7679, lon: 78.8718 },
  { name: "Safe Zone 2", lat: 22.5726, lon: 88.3639 },
  { name: "Safe Zone 3", lat: 19.0760, lon: 72.8777 }
];

function renderMap(lat, lon, label, zones) {
  const map = L.map('map').setView([lat, lon], 10);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png').addTo(map);

  // Add threat zone circles
  L.circle([lat, lon], { radius: zones.high, color: 'red', fillOpacity: 0.3 }).addTo(map);
  L.circle([lat, lon], { radius: zones.medium, color: 'orange', fillOpacity: 0.2 }).addTo(map);
  L.circle([lat, lon], { radius: zones.low, color: 'green', fillOpacity: 0.1 }).addTo(map);

  // Add marker
  L.marker([lat, lon]).addTo(map).bindPopup(label).openPopup();

  // Generate heatmap points based on threat zones
  const heatPoints = [];
  const numPoints = 100;

  // Helper function to generate random points within a radius
  function randomPoint(center, radius) {
    const y0 = center[0];
    const x0 = center[1];
    const rd = radius / 111300; // Convert meters to degrees approx
    const u = Math.random();
    const v = Math.random();
    const w = rd * Math.sqrt(u);
    const t = 2 * Math.PI * v;
    const x = w * Math.cos(t);
    const y = w * Math.sin(t);
    const newLat = y0 + y;
    const newLon = x0 + x;
    return [newLat, newLon];
  }

  // Add points with intensity based on zone
  for (let i = 0; i < numPoints; i++) {
    heatPoints.push([...randomPoint([lat, lon], zones.low), 0.2]);
  }
  for (let i = 0; i < numPoints; i++) {
    heatPoints.push([...randomPoint([lat, lon], zones.medium), 0.5]);
  }
  for (let i = 0; i < numPoints; i++) {
    heatPoints.push([...randomPoint([lat, lon], zones.high), 1.0]);
  }

  // Add heatmap layer
  L.heatLayer(heatPoints, { radius: 25, blur: 15, maxZoom: 17 }).addTo(map);

  // Add safe zone markers
  safeZones.forEach(zone => {
    L.marker([zone.lat, zone.lon], { icon: L.icon({ iconUrl: 'https://maps.google.com/mapfiles/ms/icons/green-dot.png', iconSize: [32, 32] }) })
      .addTo(map)
      .bindPopup(zone.name);
  });

  // Add click event to select user location and calculate evacuation route
  map.on('click', function(e) {
    if (userLocationMarker) {
      map.removeLayer(userLocationMarker);
    }
    if (evacuationRouteLayer) {
      map.removeLayer(evacuationRouteLayer);
      document.getElementById('clearRouteBtn').style.display = 'none';
    }
    userLocationMarker = L.marker(e.latlng, { draggable: true }).addTo(map).bindPopup("Your Location").openPopup();
    calculateEvacuationRoute(map, e.latlng);
    userLocationMarker.on('dragend', function(event) {
      const newPos = event.target.getLatLng();
      calculateEvacuationRoute(map, newPos);
    });
  });

  // Clear route button
  document.getElementById('clearRouteBtn').onclick = function() {
    if (evacuationRouteLayer) {
      map.removeLayer(evacuationRouteLayer);
      evacuationRouteLayer = null;
    }
    if (userLocationMarker) {
      map.removeLayer(userLocationMarker);
      userLocationMarker = null;
    }
    this.style.display = 'none';
  };
}

function renderMap(lat, lon, label, zones) {
  const safeZones = [
    { name: "Safe Zone 1", lat: 21.7679, lon: 78.8718 },
    { name: "Safe Zone 2", lat: 22.5726, lon: 88.3639 },
    { name: "Safe Zone 3", lat: 19.0760, lon: 72.8777 }
  ];

  let evacuationRouteLayer = null;
  let userLocationMarker = null;

  const map = L.map('map').setView([lat, lon], 10);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png').addTo(map);

  // Add threat zone circles
  L.circle([lat, lon], { radius: zones.high, color: 'red', fillOpacity: 0.3 }).addTo(map);
  L.circle([lat, lon], { radius: zones.medium, color: 'orange', fillOpacity: 0.2 }).addTo(map);
  L.circle([lat, lon], { radius: zones.low, color: 'green', fillOpacity: 0.1 }).addTo(map);

  // Add marker
  L.marker([lat, lon]).addTo(map).bindPopup(label).openPopup();

  // Generate heatmap points based on threat zones
  const heatPoints = [];
  const numPoints = 100;

  // Helper function to generate random points within a radius
  function randomPoint(center, radius) {
    const y0 = center[0];
    const x0 = center[1];
    const rd = radius / 111300; // Convert meters to degrees approx
    const u = Math.random();
    const v = Math.random();
    const w = rd * Math.sqrt(u);
    const t = 2 * Math.PI * v;
    const x = w * Math.cos(t);
    const y = w * Math.sin(t);
    const newLat = y0 + y;
    const newLon = x0 + x;
    return [newLat, newLon];
  }

  // Add points with intensity based on zone
  for (let i = 0; i < numPoints; i++) {
    heatPoints.push([...randomPoint([lat, lon], zones.low), 0.2]);
  }
  for (let i = 0; i < numPoints; i++) {
    heatPoints.push([...randomPoint([lat, lon], zones.medium), 0.5]);
  }
  for (let i = 0; i < numPoints; i++) {
    heatPoints.push([...randomPoint([lat, lon], zones.high), 1.0]);
  }

  // Add heatmap layer
  L.heatLayer(heatPoints, { radius: 25, blur: 15, maxZoom: 17 }).addTo(map);

  // Add safe zone markers
  safeZones.forEach(zone => {
    L.marker([zone.lat, zone.lon], { icon: L.icon({ iconUrl: 'https://maps.google.com/mapfiles/ms/icons/green-dot.png', iconSize: [32, 32] }) })
      .addTo(map)
      .bindPopup(zone.name);
  });

  // Add click event to select user location and calculate evacuation route
  map.on('click', function(e) {
    if (userLocationMarker) {
      map.removeLayer(userLocationMarker);
    }
    if (evacuationRouteLayer) {
      map.removeLayer(evacuationRouteLayer);
      document.getElementById('clearRouteBtn').style.display = 'none';
    }
    userLocationMarker = L.marker(e.latlng, { draggable: true }).addTo(map).bindPopup("Your Location").openPopup();
    calculateEvacuationRoute(map, e.latlng);
    userLocationMarker.on('dragend', function(event) {
      const newPos = event.target.getLatLng();
      calculateEvacuationRoute(map, newPos);
    });
  });

  // Clear route button
  document.getElementById('clearRouteBtn').onclick = function() {
    if (evacuationRouteLayer) {
      map.removeLayer(evacuationRouteLayer);
      evacuationRouteLayer = null;
    }
    if (userLocationMarker) {
      map.removeLayer(userLocationMarker);
      userLocationMarker = null;
    }
    this.style.display = 'none';
  };

  function calculateEvacuationRoute(map, startLatLng) {
    if (evacuationRouteLayer) {
      map.removeControl(evacuationRouteLayer);
    }
    evacuationRouteLayer = L.Routing.control({
      waypoints: [
        startLatLng,
        L.latLng(safeZones[0].lat, safeZones[0].lon) // For simplicity, route to first safe zone
      ],
      routeWhileDragging: true,
      showAlternatives: true,
      altLineOptions: {
        styles: [
          { color: 'black', opacity: 0.15, weight: 9 },
          { color: 'white', opacity: 0.8, weight: 6 },
          { color: 'blue', opacity: 0.5, weight: 2 }
        ]
      }
    }).addTo(map);

    document.getElementById('clearRouteBtn').style.display = 'inline-block';
  }
}
function goBack() {
  window.location.href = "1.html";
}
