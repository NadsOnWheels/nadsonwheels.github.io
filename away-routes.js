(() => {
  const circuits = {
    "Darenth and Wilmington loop":
      ["Darenth, Kent","Sutton at Hone, Kent","Wilmington, Kent"],
    "Greenhithe and Swanscombe loop":
      ["Greenhithe, Kent","Swanscombe, Kent","Bean, Kent"],
    "Crayford and Bexley loop":
      ["Crayford, Kent","Bexley Village, London","Wilmington, Kent"],
    "Eynsford and Shoreham loop":
      ["Eynsford, Kent","Shoreham, Sevenoaks, Kent","West Kingsdown, Kent"],
    "Cobham and Shorne loop":
      ["Longfield, Kent","Cobham, Gravesend, Kent","Shorne, Kent"],
    "Bexley and Sidcup loop":
      ["Bexley Village, London","Sidcup, London","Swanley, Kent"],
    "Sevenoaks and Otford loop":
      ["Otford, Kent","Sevenoaks, Kent","West Kingsdown, Kent"],
    "Rochester and Upnor loop":
      ["Rochester, Kent","Upper Upnor, Kent","Higham, Kent"],
    "Westerham and Brasted loop":
      ["Westerham, Kent","Brasted, Kent","Eynsford, Kent"],
    "Maidstone and Aylesford loop":
      ["Aylesford, Kent","Maidstone, Kent","Wrotham, Kent"],
    "Whitstable and Canterbury loop":
      ["Whitstable, Kent","Canterbury, Kent","Chilham, Kent"],
    "Deal and Dover loop":
      ["Sandwich, Kent","Deal, Kent","Dover, Kent"],
    "Rye and Tenterden loop":
      ["Goudhurst, Kent","Rye, East Sussex","Tenterden, Kent"],
    "Margate and Broadstairs loop":
      ["Margate, Kent","Broadstairs, Kent","Ramsgate, Kent"],
    "Hastings and Battle loop":
      ["Hawkhurst, Kent","Hastings, East Sussex","Battle, East Sussex"],

    "Gravesend area loop 1":
      ["Cobham, Kent","Shorne, Kent","Higham, Kent"],
    "Gravesend area loop 2":
      ["Higham, Kent","Cliffe, Kent","Cooling, Kent"],
    "Rochester area loop 1":
      ["Upper Upnor, Kent","Cliffe, Kent","Higham, Kent"],
    "Rochester area loop 2":
      ["Halling, Kent","Snodland, Kent","Cuxton, Kent"],
    "Erith area loop 1":
      ["Bexleyheath, London","Bexley Village, London","Crayford, London"],
    "Erith area loop 2":
      ["Thamesmead, London","Abbey Wood, London","Belvedere, London"],
    "Slade Green area loop 1":
      ["Crayford, London","Bexley Village, London","Barnehurst, London"],
    "Slade Green area loop 2":
      ["Erith, London","Belvedere, London","Northumberland Heath, London"],
    "Crayford area loop 1":
      ["Bexley Village, London","Sidcup, London","Wilmington, Kent"],
    "Crayford area loop 2":
      ["Dartford, Kent","Wilmington, Kent","Bexley Village, London"],
    "Bexleyheath area loop 1":
      ["Bexley Village, London","Sidcup, London","Welling, London"],
    "Bexleyheath area loop 2":
      ["Eltham, London","Shooters Hill, London","Welling, London"],
    "Belvedere area loop 1":
      ["Erith, London","Northumberland Heath, London","Abbey Wood, London"],
    "Belvedere area loop 2":
      ["Abbey Wood, London","Welling, London","Bexleyheath, London"],
    "Barnehurst area loop 1":
      ["Bexley Village, London","Sidcup, London","Bexleyheath, London"],
    "Barnehurst area loop 2":
      ["Erith, London","Belvedere, London","Northumberland Heath, London"]
  };

  function initialiseRoutes() {
    const chosen = document.getElementById('chosen');
    if (!chosen) return;

    const library = [
      ...escapes,
      ...Object.values(regionalEscapes).flat()
    ];

    library.forEach(item => {
      if (item.kind === 'drive' && circuits[item.name]) {
        item.waypoints = circuits[item.name];
        item.desc = 'A proposed scenic circuit with intermediate stops. Check the route and total mileage before departure.';
      }
    });

    function improveResult() {
      const result = chosen.querySelector('.result');
      if (!result || result.querySelector('.routeExtras')) return;

      const link = result.querySelector('a.btn');
      if (!link) return;

      const url = new URL(link.href);
      const stops = (url.searchParams.get('waypoints') || '')
        .split('|').filter(Boolean);

      const destination = url.searchParams.get('destination');

      const extras = document.createElement('div');
      extras.className = 'routeExtras';
      extras.style.marginTop = '16px';

      let locations = stops.length ? stops : [destination];
      locations = locations.filter(Boolean);
      if (!locations.length) return;

      if (stops.length) {
        url.searchParams.set('avoid','highways');
        link.href = url.toString();
        link.textContent = '🚗 Open scenic circuit';

        const itinerary = document.createElement('p');
        itinerary.className = 'small';
        itinerary.textContent =
          [adventureBase(), ...stops, adventureBase()].join(' → ');
        extras.appendChild(itinerary);
      }

      const heading = document.createElement('strong');
      heading.textContent = '📍 Useful stops';
      extras.appendChild(heading);

      const select = document.createElement('select');
      select.setAttribute('aria-label','Choose destination for amenities');

      locations.forEach(place => {
        const option = document.createElement('option');
        option.value = place;
        option.textContent = place;
        select.appendChild(option);
      });

      extras.appendChild(select);

      const buttons = document.createElement('div');
      buttons.style.display = 'grid';
      buttons.style.gridTemplateColumns = '1fr 1fr';
      buttons.style.gap = '8px';
      buttons.style.marginTop = '10px';

      function refresh() {
        buttons.replaceChildren();

        [
          ['🅿️ Free parking','free car parking'],
          ['🅿️ All parking','car parks'],
          ['⛽ Petrol','petrol stations'],
          ['🕌 Mosques','mosques']
        ].forEach(([label,term]) => {
          const a = document.createElement('a');
          a.className = 'btn secondary';
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
          a.textContent = label;
          a.href = 'https://www.google.com/maps/search/?api=1&query='
            + encodeURIComponent(term + ' near ' + select.value);
          buttons.appendChild(a);
        });
      }

      select.addEventListener('change',refresh);
      refresh();
      extras.appendChild(buttons);

      const note = document.createElement('p');
      note.className = 'note';
      note.textContent = 'Check parking restrictions, prices and opening hours.';
      extras.appendChild(note);

      result.appendChild(extras);
    }

    new MutationObserver(improveResult).observe(chosen,{
      childList:true,
      subtree:true
    });

    improveResult();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded',initialiseRoutes);
  } else {
    initialiseRoutes();
  }
})();
