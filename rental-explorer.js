
/* Nads' Rental Explorer. Public listings only. */
let rentals = [], rentalMap = null, rentalLayer = null;
let rentalLandmarkLayer = null;
let rentalAmenityCache = {}, rentalRequest = 0, amenityRequest = 0;
const $r = id => document.getElementById(id);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function km(a,b) { const r=Math.PI/180, dlat=(b.lat-a.lat)*r, dlon=(b.lon-a.lon)*r; return 12742*Math.asin(Math.sqrt(Math.sin(dlat/2)**2+Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.sin(dlon/2)**2)); }
function dist(a,b) { const d=km(a,b); return d<1?Math.round(d*1000)+' m':d.toFixed(2)+' km'; }
async function loadRentals() {
  try {
    const response=await fetch('./rentals.json?'+Date.now(),{cache:'no-store'});
    if(!response.ok) throw Error('Listings unavailable');
    const data=await response.json();
    rentals=(data.properties||[]).filter(x=>x.url&&x.title);
    $r('rentalStatus').textContent=rentals.length+' advertised rental listings · Updated '+(data.updated||'unknown')+(data.notice?' · '+data.notice:'');
    const options='<option value="">Show all rentals</option>'+rentals.map((x,i)=>'<option value="'+i+'">'+esc(x.title)+' · '+esc(x.price||'Price on enquiry')+'</option>').join('');
    $r('rentalSelect').innerHTML=options;
    
    if(!rentals.length) {
  $r('rentalStatus').textContent =
    'No current listings in the snapshot.';
}
if(rentals.length) await showAllRentals();
  } catch(e) {
    $r('rentalStatus').textContent =
  'Rental explorer error: ' + e.message;
    $r('rentalSelect').innerHTML='<option value="">No data available</option>';
  }
}
async function geocode(address) {
  const response=await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=gb&q='+encodeURIComponent(address));
  if(!response.ok) throw Error('Location service unavailable');
  const results=await response.json();
  if(!results.length) throw Error('Location not found');
  return {lat:Number(results[0].lat),lon:Number(results[0].lon)};
}
async function rentalLocation(p) {
  if(p.lat!=null&&p.lon!=null) return {lat:Number(p.lat),lon:Number(p.lon)};
  if(p._pos) return p._pos;
  p._pos=await geocode(p.location||p.title+', Kent, UK');
  return p._pos;
}
function propertyMarker(pos) {
  return L.circleMarker([pos.lat,pos.lon],{radius:10,color:'#ffffff',weight:3,fillColor:'#1976d2',fillOpacity:1})
    .addTo(rentalLayer).bindPopup('Approximate rental location');
}
function ensureRentalMap(pos) {
  if(!window.L) throw Error('Map library unavailable');
  const container=$r('rentalMap');
  if(!rentalMap) {
    container.replaceChildren();
    container.style.position='relative';
    container.style.display='block';
    container.style.width='100%';
    container.style.height='320px';
    container.style.overflow='hidden';
    if(!document.getElementById('rentalMapFix')) {
      const style=document.createElement('style');
      style.id='rentalMapFix';
      style.textContent=`#rentalMap{position:relative!important;height:320px!important;min-height:320px!important;overflow:hidden!important}
      #rentalMap .leaflet-pane,#rentalMap .leaflet-map-pane,#rentalMap .leaflet-tile-pane{position:absolute}
      #rentalMap .leaflet-tile{position:absolute;max-width:none!important;max-height:none!important;width:256px;height:256px}
      #rentalMap .leaflet-marker-icon,#rentalMap .leaflet-marker-shadow{position:absolute;max-width:none!important}`;
      document.head.appendChild(style);
    }
    rentalMap=L.map(container,{zoomControl:true,scrollWheelZoom:false});
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap contributors'}).addTo(rentalMap);
    rentalLayer=L.layerGroup().addTo(rentalMap);
    rentalLandmarkLayer=L.layerGroup().addTo(rentalMap);
    rentalMap.on('zoomend', loadDefaultLandmarks);
  }
  rentalMap.setView([pos.lat,pos.lon],14,{animate:false});
  requestAnimationFrame(()=>rentalMap.invalidateSize({pan:false,animate:false}));
  setTimeout(()=>rentalMap.invalidateSize({pan:false,animate:false}),500);
}
async function rentalSelected() {
  const selected=$r('rentalSelect').value;
  if(selected==='') {
    ++rentalRequest;
    ++amenityRequest;
    $r('rentalDetails').innerHTML='';
    await showAllRentals();
    return;
  }
  const property=rentals[Number(selected)];
  if(!property) return;
  const request=++rentalRequest;
  ++amenityRequest;
  $r('rentalDetails').innerHTML='<strong>'+esc(property.title)+'</strong> · '+esc(property.price||'Price on enquiry')+'<br><a href="'+esc(property.url)+'" target="_blank" rel="noopener noreferrer">View original listing ↗</a><p class="note">'+esc(property.location||'Approximate area')+'</p>';
  $r('rentalNearby').textContent='Finding location…';
  try {
    const pos=await rentalLocation(property);
    if(request!==rentalRequest) return;
    ensureRentalMap(pos);
    rentalLayer.clearLayers();
    propertyMarker(pos).bindPopup(
      esc(property.title)+' · '+esc(property.price)
    );
    loadDefaultLandmarks();

  } catch(e) {
    if(request===rentalRequest) $r('rentalNearby').textContent='Location unavailable: '+e.message;
  }
}
async function fetchLandmarks(query) {
const servers=[
  'https://overpass.private.coffee/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass-api.de/api/interpreter'
];
  let lastError;
  for(const server of servers) {
    const controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),7000);
    try {
      const response=await fetch(server+'?data='+encodeURIComponent(query),{method:'GET',signal:controller.signal});
      if(!response.ok) throw Error('Landmark server returned '+response.status);
      const data=await response.json();
      if(!Array.isArray(data.elements)) throw Error('Invalid landmark response');
      return data;
    } catch(e) { lastError=e; }
    finally { clearTimeout(timeout); }
  }
  throw Error('Public landmark services are currently unavailable'+(lastError?' ('+lastError.message+')':''));
}
async function loadRentalAmenities() {
  const selected=$r('rentalSelect').value;
  if(selected==='') return;
  const property=rentals[Number(selected)];
  if(!property) return;
  const kind=$r('rentalAmenity').value;
  const output=$r('rentalNearby');
  const request=++amenityRequest;
  const names={station:'railway stations',school:'schools',supermarket:'supermarkets',park:'parks'};
  const searchTerm=names[kind]||kind;
  const searchAddress=property.location||property.address||property.title+', Dartford';
  const mapsUrl='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(searchTerm+' near '+searchAddress);
  const fallback='<a href="'+esc(mapsUrl)+'" target="_blank" rel="noopener noreferrer">🗺️ Find nearby '+esc(searchTerm)+' in Google Maps ↗</a>';
  output.innerHTML=fallback+'<p class="note">Checking for markers on this map (up to 7 seconds)…</p>';
  try {
    const pos=await rentalLocation(property);
    if(request!==amenityRequest) return;
    if(!rentalMap) ensureRentalMap(pos);
    const key=pos.lat.toFixed(4)+','+pos.lon.toFixed(4)+':'+kind;
    let places=rentalAmenityCache[key];
    if(!places) {
      const filters={station:'["railway"="station"]',school:'["amenity"="school"]',supermarket:'["shop"="supermarket"]',park:'["leisure"="park"]'};
      if(!filters[kind]) throw Error('Unknown landmark category');
      const around='(around:4000,'+pos.lat+','+pos.lon+')';
      const query='[out:json][timeout:25];(node'+around+filters[kind]+';way'+around+filters[kind]+';relation'+around+filters[kind]+';);out center 35;';
      const data=await fetchLandmarks(query);
      if(request!==amenityRequest) return;
      places=(data.elements||[]).map(item=>({name:item.tags?.name||'Unnamed '+kind,lat:item.lat??item.center?.lat,lon:item.lon??item.center?.lon}))
        .filter(item=>Number.isFinite(item.lat)&&Number.isFinite(item.lon))
        .sort((a,b)=>km(pos,a)-km(pos,b)).slice(0,12);
      rentalAmenityCache[key]=places;
    }
    if(request!==amenityRequest) return;
    loadDefaultLandmarks();
    if(!places.length) { output.innerHTML=fallback+'<p class="note">No local markers returned.</p>'; return; }
    output.innerHTML=places.map(place=>{
      const directions='https://www.google.com/maps/dir/?api=1&origin='+encodeURIComponent(pos.lat+','+pos.lon)+'&destination='+encodeURIComponent(place.lat+','+place.lon)+'&travelmode=walking';
      return '<div class="rental-item"><strong>'+esc(place.name)+'</strong> · '+dist(pos,place)+' straight line <a href="'+directions+'" target="_blank" rel="noopener noreferrer">Walking route ↗</a></div>';
    }).join('');
    places.forEach(place=>L.circleMarker([place.lat,place.lon],{radius:8,color:'#b88746',weight:3,fillColor:'#eabf82',fillOpacity:.95}).addTo(rentalLandmarkLayer).bindPopup(esc(place.name)+' · '+dist(pos,place)));
    rentalMap.invalidateSize({pan:false,animate:false});
  } catch(e) {
    if(request===amenityRequest) output.innerHTML=fallback+'<p class="note">Markers unavailable just now. The Google Maps search remains available.</p>';
  }
}
async function compareRentals() {
  const firstIndex=$r('rentalSelect').value,secondIndex=$r('compareRental').value,query=$r('comparePlace').value.trim(),output=$r('compareResult');
  if(firstIndex===''||secondIndex===''||!query) {output.textContent='Choose two rentals and enter a landmark.';return;}
  const first=rentals[Number(firstIndex)],second=rentals[Number(secondIndex)];
  output.textContent='Comparing…';
  try {
    const [a,b,landmark]=await Promise.all([rentalLocation(first),rentalLocation(second),geocode(query+', Kent, UK')]);
    output.innerHTML='<div class="rental-item">'+esc(first.title)+': <strong>'+dist(a,landmark)+'</strong></div><div class="rental-item">'+esc(second.title)+': <strong>'+dist(b,landmark)+'</strong></div><p class="note">Straight-line estimates only; locations may be approximate.</p>';
  } catch(e) {output.textContent='Comparison unavailable: '+e.message;}
}

async function showAllRentals() {
  const results = await Promise.allSettled(
    rentals.map(async property => ({
      property,
      pos: await rentalLocation(property)
    }))
  );

  const located = results
    .filter(result => result.status === 'fulfilled')
    .map(result => result.value)
    .filter(item =>
      Number.isFinite(item.pos.lat) &&
      Number.isFinite(item.pos.lon)
    );

  if (!located.length) {
    $r('rentalNearby').textContent =
      'Property locations could not be mapped.';
    return;
  }

  ensureRentalMap(located[0].pos);
  rentalLayer.clearLayers();
  

  const bounds = L.latLngBounds([]);
  const groups = [];
  located.forEach(({property, pos}) => {
    bounds.extend([pos.lat, pos.lon]);

    let group = groups.find(g => km(g.pos, pos) <= 0.04);

    if (!group) {
      group = {pos, properties: []};
      groups.push(group);
    }

    group.properties.push(property);
  });

  groups.forEach(({pos, properties}) => {
    const popup = document.createElement('div');

    if (properties.length > 1) {
      const summary = document.createElement('strong');
      summary.textContent =
        properties.length + ' rentals at or near this location';
      popup.append(summary, document.createElement('hr'));
    }

    properties.forEach((property, index) => {
      if (index > 0) {
        popup.append(document.createElement('hr'));
      }

      const heading = document.createElement('strong');
      heading.textContent = property.title;

      const price = document.createElement('p');
      price.textContent =
        property.price || 'Price on enquiry';

      const link = document.createElement('a');
      link.href = property.url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = 'View property listing';

      popup.append(heading, price, link);
    });

    L.circleMarker([pos.lat, pos.lon], {
      radius: properties.length > 1 ? 13 : 10,
      color: '#ffffff',
      weight: 3,
      fillColor: '#1976d2',
      fillOpacity: 1
    }).addTo(rentalLayer)
      .bindPopup(popup, {maxHeight: 240});
  });



  rentalMap.fitBounds(bounds.pad(0.15), {
    maxZoom: 15,
    animate: false
  });
loadDefaultLandmarks();

  setTimeout(() => rentalMap.invalidateSize(), 400);
}

let extraSchools = [];

fetch('./schools.json')
  .then(response => {
    if (!response.ok) throw new Error('School data unavailable');
    return response.json();
  })
  .then(data => {
    extraSchools = data.landmarks || [];
    loadDefaultLandmarks();
  })
  .catch(error => console.warn(error));

function loadDefaultLandmarks() {
  if (!rentalMap || !rentalLandmarkLayer) return;

  rentalLandmarkLayer.clearLayers();

  const landmarks = [
    {name:"Dartford Grammar School",lat:51.44515,lon:0.20547},
    {name:"Dartford Grammar School for Girls",lat:51.44340,lon:0.20396},
    {name:"Dartford Railway Station",lat:51.44742,lon:0.21912},
{name:"Crayford Railway Station",lat:51.44828,lon:0.178936},
{name:"Slade Green Railway Station",lat:51.4678,lon:0.1904},
{name:"Erith Railway Station",lat:51.4816,lon:0.1754},
{name:"Barnehurst Railway Station",lat:51.4648,lon:0.1597},
{name:"Bexley Railway Station",lat:51.4402,lon:0.1483},
{name:"Bexleyheath Railway Station",lat:51.4635,lon:0.1335},
{name:"Albany Park Railway Station",lat:51.4358,lon:0.1264},
{name:"Sidcup Railway Station",lat:51.4344,lon:0.1038},
{name:"Stone Crossing Railway Station",lat:51.451397,lon:0.263925},
{name:"Greenhithe Railway Station",lat:51.450636,lon:0.278981},
{name:"Swanscombe Railway Station",lat:51.4491,lon:0.3095},
{name:"Northfleet Railway Station",lat:51.4459,lon:0.3243},
{name:"Ebbsfleet International Railway Station",lat:51.4431,lon:0.3208},
{name:"Gravesend Railway Station",lat:51.4413,lon:0.3667},
{name:"Swanley Railway Station",lat:51.3934,lon:0.1692},
{name:"Farningham Road Railway Station",lat:51.4019,lon:0.2355},
{name:"Longfield Railway Station",lat:51.3961,lon:0.3004}
  ];

    const combined = [...landmarks, ...extraSchools];
const unique = [...new Map(
  combined.map(place => [place.name, place])
).values()];

unique.forEach(place => {
    const category = place.name.endsWith('Railway Station')
      ? 'showStations'
      : /\bgrammar\b/i.test(place.name)
        ? 'showGrammar'
        : 'showSchools';

    if ($r(category)?.checked === false) return;
    L.circleMarker([place.lat, place.lon], {
      radius: 5,
      color: '#ffffff',
      weight: 2,
      fillColor: place.name.endsWith('Railway Station')
  ? '#16a34a'
  : /\bgrammar\b/i.test(place.name)
    ? '#dc2626'
    : '#ff7800',
      fillOpacity: 1,
      interactive: false
    }).addTo(rentalLandmarkLayer);
    if (rentalMap.getZoom() < 14) return;

    L.marker([place.lat, place.lon], {
      interactive: false,
      icon: L.divIcon({
        className: 'local-map-label',
        html: '<span style="font-size:11px;font-weight:bold;color:#303030;white-space:nowrap;text-shadow:1px 1px 2px white,-1px -1px 2px white,1px -1px 2px white,-1px 1px 2px white;">'+esc(place.name)+'</span>',
                iconSize: [0,0],
        iconAnchor: [-9,7]
      })
    }).addTo(rentalLandmarkLayer);
  });

  $r('rentalNearby').textContent =
    '';
}

let rentalStarted = false;

function initialiseVisibleRentalMap() {
  const container = $r('rentalMap');

  if (!container || !container.clientWidth ||
      !container.clientHeight) return;

  if (!rentalStarted) {
    rentalStarted = true;
    loadRentals();
  } else if (rentalMap) {
    rentalMap.invalidateSize();
  }
}

const rentalObserver = new ResizeObserver(
  initialiseVisibleRentalMap
);

rentalObserver.observe($r('rentalMap'));

window.addEventListener('hashchange', () => {
  setTimeout(initialiseVisibleRentalMap, 150);
});

initialiseVisibleRentalMap();
function updateMarkerVisibility() {
  if (!rentalMap) return;

  if ($r('showProperties').checked) {
    rentalMap.addLayer(rentalLayer);
  } else {
    rentalMap.removeLayer(rentalLayer);
  }

  loadDefaultLandmarks();
}
