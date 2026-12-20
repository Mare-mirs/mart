// Calcul du temps liturgique (rite romain) pour une date donnée.
function easterSunday(year) {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100;
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month - 1, day);
}

const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const day0 = d => new Date(d.getFullYear(), d.getMonth(), d.getDate());

function adventStart(year) {
  const xmas = new Date(year, 11, 25);
  const w = xmas.getDay();
  return addDays(xmas, -(w === 0 ? 7 : w) - 21);
}

function baptismOfLord(year) {
  const epiphany = new Date(year, 0, 6);
  const w = epiphany.getDay();
  return addDays(epiphany, w === 0 ? 7 : 7 - w);
}

const SEASONS = {
  avent: {
    id: 'avent', label: "Temps de l'Avent", short: 'Avent',
    gradient: ['#5B2A86', '#2E1450'],
    blurb: 'Veillons dans l’attente : le Seigneur vient.',
    suggestions: ['Viens Emmanuel', 'Rorate caeli', 'Maranatha', 'Veni Veni Emmanuel'],
  },
  noel: {
    id: 'noel', label: 'Temps de Noël', short: 'Noël',
    gradient: ['#C9A227', '#7A5A06'],
    blurb: 'Gloire à Dieu au plus haut des cieux !',
    suggestions: ['Il est né le divin enfant', 'Adeste fideles', 'Minuit chrétiens', 'Gloria in excelsis'],
  },
  careme: {
    id: 'careme', label: 'Temps du Carême', short: 'Carême',
    gradient: ['#6B3A8C', '#34174D'],
    blurb: 'Convertissez-vous et croyez à l’Évangile.',
    suggestions: ['Miserere', 'Parce Domine', 'Stabat Mater', 'Pitié Seigneur'],
  },
  paques: {
    id: 'paques', label: 'Temps pascal', short: 'Pâques',
    gradient: ['#D4AF37', '#8A6D0B'],
    blurb: 'Le Christ est ressuscité, alléluia !',
    suggestions: ['Regina caeli', 'Alléluia', 'Victimae paschali', 'Haec dies'],
  },
  ordinaire: {
    id: 'ordinaire', label: 'Temps ordinaire', short: 'Temps ordinaire',
    gradient: ['#2F7D54', '#164730'],
    blurb: 'Chantez au Seigneur un chant nouveau.',
    suggestions: ['Magnificat', 'Ave Maria', 'Salve Regina', 'Te Deum'],
  },
};

export function getSeason(date = new Date()) {
  const d = day0(date);
  const y = d.getFullYear();
  const easter = easterSunday(y);
  const ash = addDays(easter, -46);
  const pentecost = addDays(easter, 49);
  if (d >= adventStart(y)) {
    return d >= new Date(y, 11, 25) ? SEASONS.noel : SEASONS.avent;
  }
  if (d <= baptismOfLord(y)) return SEASONS.noel;
  if (d >= ash && d < easter) return SEASONS.careme;
  if (d >= easter && d <= pentecost) return SEASONS.paques;
  return SEASONS.ordinaire;
}
