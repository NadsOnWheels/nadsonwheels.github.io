(() => {
  function polishAway() {
    const away = document.getElementById('adventure');
    const road = document.getElementById('roadEssentials');
    if (!away || !road || document.getElementById('awayDestination')) return;

    const style = document.createElement('style');
    style.textContent = `
      #adventure details.card summary {
        cursor:pointer;
        font-weight:bold;
        padding:8px 0;
      }
      #awayQuickLinks {
        display:grid;
        grid-template-columns:1fr 1fr;
        gap:10px;
        margin:14px 0;
      }
      #awayQuickLinks a {
        display:flex;
        align-items:center;
        justify-content:center;
        text-align:center;
        min-height:48px;
      }
    `;
    document.head.appendChild(style);

    // Condense the adventure-base settings.
    const baseCard = document.getElementById('quickBase')?.closest('.card');
    const adventureCard = document.getElementById('chosen')?.closest('.card');

    if (baseCard && adventureCard) {
      const settings = document.createElement('details');
      settings.className = 'card';

      const summary = document.createElement('summary');
      summary.textContent = '⚙️ Adventure settings';

      settings.appendChild(summary);
      baseCard.before(settings);
      settings.appendChild(baseCard);
      baseCard.style.margin = '0';
      baseCard.style.padding = '10px 0';

      const baseHeading = baseCard.querySelector('h2');
      if (baseHeading) baseHeading.hidden = true;

      const baseLine = document.createElement('p');
      baseLine.className = 'small';

      function updateBaseLine() {
        baseLine.textContent = '📍 Starting from: ' + adventureBase();
      }

      updateBaseLine();
      adventureCard.querySelector('h2')?.after(baseLine);

      new MutationObserver(updateBaseLine).observe(
        document.getElementById('baseStatus'),
        {childList:true,subtree:true,characterData:true}
      );

      const change = document.createElement('button');
      change.className = 'secondary';
      change.textContent = 'Change starting point';
      change.onclick = () => {
        settings.open = true;
        settings.scrollIntoView({behavior:'smooth'});
      };
      baseLine.after(change);
    }

    // Remove the redundant map shortcut from the main view.
    const osm = document.getElementById('osmExplore');
    if (osm) {
      if (osm.previousElementSibling?.tagName === 'P') {
        osm.previousElementSibling.hidden = true;
      }
      osm.hidden = true;
      osm.style.display = 'none';
    }

    // Preserve saved places and existing parking information.
    const pins = document.getElementById('myPlacesPanel');
    const parking = document.getElementById('parkingDetails');

    // Keep the old elements available to the existing engine.
    const oldPanel = document.createElement('div');
    oldPanel.style.display = 'none';

    while (road.firstChild) {
      oldPanel.appendChild(road.firstChild);
    }
    road.appendChild(oldPanel);

    // Build the streamlined destination search.
    const panel = document.createElement('div');
    panel.innerHTML = `
      <div class="eyebrow">THE USEFUL BIT</div>
      <h2>Where are you heading?</h2>
      <input id="awayDestination"
        placeholder="Town, postcode or destination"
        aria-label="Search destination">
      <div id="awayQuickLinks"></div>
      <p class="note">Opens live results in Google Maps.
      Always check parking tariffs and restrictions.</p>
    `;
    road.prepend(panel);

    const destination = document.getElementById('awayDestination');
    const links = document.getElementById('awayQuickLinks');

    const categories = [
      ['🅿️ Free parking', 'free car parking'],
      ['🅿️ All parking', 'car parks'],
      ['⛽ Petrol stations', 'petrol stations'],
      ['🕌 Mosques', 'mosques']
    ];

    function refreshLinks() {
      const place = destination.value.trim() || adventureBase();
      destination.placeholder = adventureBase() + ' or another destination';

      links.replaceChildren();

      categories.forEach(([label, term]) => {
        const a = document.createElement('a');
        a.className = 'btn secondary';
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.textContent = label;
        a.href = 'https://www.google.com/maps/search/?api=1&query='
          + encodeURIComponent(term + ' near ' + place);
        links.appendChild(a);
      });
    }

    destination.addEventListener('input', refreshLinks);
    destination.addEventListener('focus', refreshLinks);
    refreshLinks();

    // Saved places in their own collapsible panel.
    if (pins) {
      const details = document.createElement('details');
      details.className = 'card';
      const summary = document.createElement('summary');
      summary.textContent = '📌 My Places';
      details.appendChild(summary);

      pins.removeAttribute('id');
      pins.classList.remove('hidden');
      details.appendChild(pins);

      // Preserve the original engine's expected element.
      const placeholder = document.createElement('div');
      placeholder.id = 'myPlacesPanel';
      oldPanel.appendChild(placeholder);

      road.after(details);
      renderMyPlaces();
    }

    // Retain individual Dartford parking locations.
    if (parking) {
      const details = parking.querySelector('details');
      if (details) {
        details.open = false;
        details.className = 'card';
        road.after(details);
      }
    }

    // Keep destination links current when the base changes.
    const status = document.getElementById('baseStatus');
    if (status) {
      new MutationObserver(refreshLinks).observe(status, {
        childList:true,
        subtree:true,
        characterData:true
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', polishAway);
  } else {
    polishAway();
  }
})();
