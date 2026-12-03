/* Gemeinsame Daten und Rechnungen für Präsentation und Mitmach-Seite */
window.AW = (() => {
  const fmt = (x, d = 0) => x.toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });

  /* Startwerte des Rechners (Annahmen innerhalb der OECD/NEA-Spannen) */
  const DEF = { zins: 6, preis: 90, aCapex: 9000, aBau: 10, aEnts: 5, wCapex: 5000, wVls: 4800, wEco: 11 };

  /* Ein Kraftwerk für 1 Mrd. €: statische und dynamische Kennzahlen */
  function plant(capex, bau, life, vls, omKW, varC, i, p) {
    const f = ((1 + i) ** bau - 1) / (i * bau);              // Aufschlag für Bauzinsen
    const crf = i * (1 + i) ** life / ((1 + i) ** life - 1);  // Annuitätenfaktor
    const lc = { kap: capex * f * crf / vls * 1000, betr: omKW / vls * 1000, rest: varC };
    lc.total = lc.kap + lc.betr + lc.rest;                    // Stromgestehungskosten €/MWh
    const I = 1e9, kW = I / capex, MWh = kW * vls / 1000, erl = MWh * p;
    const afa = I / life, zins = I / 2 * i, betr = omKW * kW, vc = MWh * varC;
    const gew = erl - (afa + zins + betr + vc);
    const rent = (gew + zins) / (I / 2);
    const amort = gew + afa > 0 ? I / (gew + afa) : Infinity;
    const cf = erl - betr - vc;
    const npv = -I * f + cf * (1 - (1 + i) ** -life) / i;
    return { lc, MW: kW / 1000, GWh: MWh / 1000, gew, rent, amort, npv };
  }
  function both(v) {
    const i = v.zins / 100, p = v.preis;
    return {
      a: plant(v.aCapex, v.aBau, 60, 7800, 120, 10 + v.aEnts, i, p),
      w: plant(v.wCapex / (1 - v.wEco / 100), 4, 80, v.wVls, v.wCapex / (1 - v.wEco / 100) * 0.015, 0, i, p)
    };
  }

  /* Nutzwertanalyse */
  const costScore = t => Math.round(Math.min(10, Math.max(1, 10 - (t - 50) / 15)) * 2) / 2;
  const D = { o: ['Ökonomisch', '#6b5a1e'], l: ['Ökologisch', '#1d6b3a'], s: ['Sozial', '#3b4f8f'] };
  const crit = [
    { k: 'kosten', n: 'Stromkosten', d: 'o', a: null, b: null },
    { k: 'projekt', n: 'Projektrisiko', d: 'o', a: 2, b: 6, ra: 'im Schnitt +102,5 %', rb: 'Fischaufstieg kostet Millionen' },
    { k: 'politik', n: 'Umsetzbarkeit in Deutschland', d: 'o', a: 1, b: 6, ra: 'Ausstieg seit 2023', rb: 'Naturschutzauflagen' },
    { k: 'co2', n: 'CO₂-Bilanz', d: 'l', a: 9, b: 8, ra: '12 g je kWh', rb: 'klimafreundlich (Uniper)' },
    { k: 'abfall', n: 'Abfall und Langzeitfolgen', d: 'l', a: 2, b: 9, ra: 'Endlager offen', rb: 'kein Abfall' },
    { k: 'natur', n: 'Eingriff in die Natur', d: 'l', a: 6, b: 4, ra: 'Uranabbau, Kühlwasser', rb: 'Turbinen gefährden Fische' },
    { k: 'sicher', n: 'Versorgungssicherheit', d: 's', a: 9, b: 7, ra: 'planbar, bei Hitze teils gedrosselt', rb: 'steuerbar, gleicht mit Speichern aus' },
    { k: 'menge', n: 'Zusätzliche Strommenge', d: 's', a: 8, b: 2, ra: 'ein Block gut 12 TWh im Jahr', rb: 'Potenziale weitgehend erschlossen' },
    { k: 'risiko', n: 'Unfallrisiko', d: 's', a: 4, b: 7, ra: 'selten, aber schwer', rb: 'Beispielbewertung' }
  ];
  const presets = {
    'Ausgewogen': { kosten: 3, co2: 3, menge: 2, sicher: 2, abfall: 2, risiko: 2, natur: 2, projekt: 2, politik: 1 },
    'Finanzvorstand': { kosten: 5, co2: 1, menge: 2, sicher: 3, abfall: 1, risiko: 1, natur: 0, projekt: 5, politik: 2 },
    'Klimaschutz': { kosten: 2, co2: 5, menge: 5, sicher: 3, abfall: 1, risiko: 1, natur: 1, projekt: 1, politik: 1 },
    'Netzbetreiber': { kosten: 2, co2: 2, menge: 4, sicher: 5, abfall: 1, risiko: 1, natur: 1, projekt: 1, politik: 1 },
    'Naturschutz': { kosten: 1, co2: 3, menge: 1, sicher: 1, abfall: 4, risiko: 3, natur: 5, projekt: 1, politik: 1 }
  };
  function scores(c, res) {
    const isK = c.k === 'kosten';
    return [isK ? costScore(res.a.lc.total) : c.a, isK ? costScore(res.w.lc.total) : c.b];
  }
  function nwa(res, wts) {
    let sw = 0, sa = 0, sb = 0; const dims = { o: [0, 0, 0], l: [0, 0, 0], s: [0, 0, 0] };
    for (const c of crit) {
      const [a, b] = scores(c, res), w = wts[c.k];
      sw += w; sa += w * a; sb += w * b;
      dims[c.d][0] += w; dims[c.d][1] += w * a; dims[c.d][2] += w * b;
    }
    return sw ? { A: sa / sw, B: sb / sw, dims } : null;
  }

  /* Quiz */
  const Q = [
    ['Wie viel CO₂ verursacht Atomstrom über den ganzen Lebenszyklus etwa (IPCC-Median)?', ['12 g je kWh', '120 g je kWh', '490 g je kWh', '820 g je kWh'], 0, 'Rund 12 g, so viel wie Wind auf See. Kohle kommt auf etwa 820 g.'],
    ['Wie viel des Wasserkraftstroms, den Uniper verkauft, ist nicht EEG-förderfähig?', ['14 %', '50 %', '86 %', '100 %'], 2, '86 %. Die Anlagen verdienen deshalb vor allem über den Börsenstrompreis (Uniper-Broschüre „Kraftwerksgruppe Main“).'],
    ['Wann steht laut Bundesgesellschaft für Endlagerung frühestens der Standort für ein Endlager fest?', ['Er steht schon fest', '2031', '2046', '2100'], 2, 'Frühestens 2046. Im Gesetz stand ursprünglich 2031.'],
    ['Hinkley Point C sollte 18 Mrd. Pfund kosten. Mit wie viel rechnet der Betreiber heute?', ['20 Mrd. Pfund', 'bis zu 46 Mrd. Pfund', '12 Mrd. Pfund', 'genau wie geplant'], 1, 'Bis zu 46 Mrd. Pfund in heutigen Preisen, und der erste Strom kommt erst 2030.'],
    ['Wie viele Aale werden am Main jedes Jahr gefangen und an den Turbinen vorbeigebracht?', ['rund 100', 'rund 1.000', 'rund 10.000', 'rund 1 Million'], 2, 'Rund 10.000 Aale. Sie werden Richtung Rhein gebracht, die Maßnahme heißt „Catch & Carry“ (Uniper).'],
    ['Wofür steht das „E“ in ESG?', ['Economy', 'Environmental', 'Energy', 'Efficiency'], 1, 'Environmental, also Umwelt. S steht für Social, G für Governance (Unternehmensführung).'],
    ['Mit welchem Verfahren wählt man in der 12. Klasse BWL eine Investition aus, wenn auch nicht messbare Kriterien zählen?', ['Bilanzanalyse', 'Nutzwertanalyse', 'Balanced Scorecard', 'Buchführung'], 1, 'Mit der Nutzwertanalyse (Scoring-Modell). Kriterien werden gewichtet und mit Punkten bewertet.'],
    ['Was sagt die Amortisationsrechnung?', ['Wie viel Gewinn pro Jahr entsteht', 'Nach wie vielen Jahren das Kapital zurückgeflossen ist', 'Wie hoch die Zinsen sind', 'Wie viel Strom erzeugt wird'], 1, 'Sie zeigt, nach wie vielen Jahren die Investition über Gewinne und Abschreibungen zurückgeflossen ist.'],
    ['Warum hängen die Kosten von Atomstrom so stark vom Zinssatz ab?', ['Uran wird mit Krediten gekauft', 'Fast alle Kosten entstehen vor dem ersten Strom', 'Der Strompreis steigt mit dem Zins', 'Weil Atomkraftwerke Steuern zahlen'], 1, 'Bau und Bauzinsen machen den Großteil aus. Je länger Kapital gebunden ist, desto teurer wird jeder Prozentpunkt Zins.'],
    ['Hochradioaktiver Abfall macht in Deutschland unter 5 % des Volumens aus. Wie viel der gesamten Radioaktivität steckt darin?', ['rund 5 %', 'rund 25 %', 'rund 60 %', 'rund 99 %'], 3, 'Rund 99 %. Wenig Volumen, aber fast die ganze Strahlung (BASE).'],
    ['Aus welchem Land kam 2023/24 der größte Teil der weltweiten Uranproduktion?', ['Australien', 'Kasachstan', 'Kanada', 'Russland'], 1, 'Kasachstan mit rund 38 %. Fast 90 % kommen aus nur fünf Ländern: ein Beschaffungsrisiko (Red Book 2026).'],
    ['Was unterscheidet die Kapitalwertmethode (13. Klasse) von statischen Verfahren?', ['Sie ignoriert Zinsen', 'Sie berücksichtigt, wann Zahlungen anfallen', 'Sie rechnet nur ein Jahr', 'Sie braucht keinen Zinssatz'], 1, 'Die dynamische Rechnung zinst alle Zahlungen auf einen Zeitpunkt ab. Darum erfasst sie auch lange Bauzeiten.']
  ];

  /* QR-Code als SVG; nur auf der echten Website sinnvoll */
  const isPublic = /^https?:$/.test(location.protocol) && !/claude|anthropic|usercontent|localhost|127\.0\.0\.1/.test(location.hostname);
  function qr(el, url) {
    if (!window.qrcode || !el) return false;
    const q = qrcode(0, 'M'); q.addData(url); q.make();
    el.innerHTML = q.createSvgTag({ cellSize: 4, margin: 8, scalable: true });
    return true;
  }

  return { fmt, DEF, plant, both, costScore, D, crit, presets, scores, nwa, Q, isPublic, qr };
})();
