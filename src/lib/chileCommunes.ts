import { ShippingZone } from './blueShipping';

/**
 * Comunas de Chile por región (346) y la zona de tarifa de Blue Express que les corresponde
 * cuando el envío sale desde Santiago. Blue no publica el mapa de zonas como texto: la regla
 * por región sale de tiendas que despachan con Blue (Derman, Obio, Mataquito) y coincide entre ellas.
 * Es una estimación: la app avisa cuando una comuna merece confirmarse en el cotizador de Blue.
 */
interface Region {
  name: string;
  zone: ShippingZone;
  communes: string[];
}

const REGIONS: Region[] = [
  {
    name: 'Arica y Parinacota',
    zone: 'extremo',
    communes: ['Arica', 'Camarones', 'Putre', 'General Lagos'],
  },
  {
    name: 'Tarapacá',
    zone: 'extremo',
    communes: ['Iquique', 'Alto Hospicio', 'Pozo Almonte', 'Camiña', 'Colchane', 'Huara', 'Pica'],
  },
  {
    name: 'Antofagasta',
    zone: 'extremo',
    communes: [
      'Antofagasta', 'Mejillones', 'Sierra Gorda', 'Taltal', 'Calama', 'Ollagüe',
      'San Pedro de Atacama', 'Tocopilla', 'María Elena',
    ],
  },
  {
    name: 'Atacama',
    zone: 'centro',
    communes: [
      'Copiapó', 'Caldera', 'Tierra Amarilla', 'Chañaral', 'Diego de Almagro', 'Vallenar',
      'Alto del Carmen', 'Freirina', 'Huasco',
    ],
  },
  {
    name: 'Coquimbo',
    zone: 'centro',
    communes: [
      'La Serena', 'Coquimbo', 'Andacollo', 'La Higuera', 'Paiguano', 'Vicuña', 'Illapel', 'Canela',
      'Los Vilos', 'Salamanca', 'Ovalle', 'Combarbalá', 'Monte Patria', 'Punitaqui', 'Río Hurtado',
    ],
  },
  {
    name: 'Valparaíso',
    zone: 'centro',
    communes: [
      'Valparaíso', 'Casablanca', 'Concón', 'Juan Fernández', 'Puchuncaví', 'Quintero', 'Viña del Mar',
      'Isla de Pascua', 'Los Andes', 'Calle Larga', 'Rinconada', 'San Esteban', 'La Ligua', 'Cabildo',
      'Papudo', 'Petorca', 'Zapallar', 'Quillota', 'Calera', 'Hijuelas', 'La Cruz', 'Nogales',
      'San Antonio', 'Algarrobo', 'Cartagena', 'El Quisco', 'El Tabo', 'Santo Domingo', 'San Felipe',
      'Catemu', 'Llaillay', 'Panquehue', 'Putaendo', 'Santa María', 'Quilpué', 'Limache', 'Olmué',
      'Villa Alemana',
    ],
  },
  {
    name: 'Región Metropolitana',
    zone: 'misma',
    communes: [
      'Cerrillos', 'Cerro Navia', 'Conchalí', 'El Bosque', 'Estación Central', 'Huechuraba',
      'Independencia', 'La Cisterna', 'La Florida', 'La Granja', 'La Pintana', 'La Reina', 'Las Condes',
      'Lo Barnechea', 'Lo Espejo', 'Lo Prado', 'Macul', 'Maipú', 'Ñuñoa', 'Pedro Aguirre Cerda',
      'Peñalolén', 'Providencia', 'Pudahuel', 'Quilicura', 'Quinta Normal', 'Recoleta', 'Renca',
      'San Joaquín', 'San Miguel', 'San Ramón', 'Santiago', 'Vitacura', 'Puente Alto', 'Pirque',
      'San José de Maipo', 'Colina', 'Lampa', 'Tiltil', 'San Bernardo', 'Buin', 'Calera de Tango',
      'Paine', 'Melipilla', 'Alhué', 'Curacaví', 'María Pinto', 'San Pedro', 'Talagante', 'El Monte',
      'Isla de Maipo', 'Padre Hurtado', 'Peñaflor',
    ],
  },
  {
    name: "O'Higgins",
    zone: 'centro',
    communes: [
      'Rancagua', 'Codegua', 'Coinco', 'Coltauco', 'Doñihue', 'Graneros', 'Las Cabras', 'Machalí',
      'Malloa', 'Mostazal', 'Olivar', 'Peumo', 'Pichidegua', 'Quinta de Tilcoco', 'Rengo', 'Requínoa',
      'San Vicente', 'Pichilemu', 'La Estrella', 'Litueche', 'Marchihue', 'Navidad', 'Paredones',
      'San Fernando', 'Chépica', 'Chimbarongo', 'Lolol', 'Nancagua', 'Palmilla', 'Peralillo',
      'Placilla', 'Pumanque', 'Santa Cruz',
    ],
  },
  {
    name: 'Maule',
    zone: 'centro',
    communes: [
      'Talca', 'Constitución', 'Curepto', 'Empedrado', 'Maule', 'Pelarco', 'Pencahue', 'Río Claro',
      'San Clemente', 'San Rafael', 'Cauquenes', 'Chanco', 'Pelluhue', 'Curicó', 'Hualañé', 'Licantén',
      'Molina', 'Rauco', 'Romeral', 'Sagrada Familia', 'Teno', 'Vichuquén', 'Linares', 'Colbún',
      'Longaví', 'Parral', 'Retiro', 'San Javier', 'Villa Alegre', 'Yerbas Buenas',
    ],
  },
  {
    name: 'Ñuble',
    zone: 'centro',
    communes: [
      'Chillán', 'Bulnes', 'Chillán Viejo', 'El Carmen', 'Pemuco', 'Pinto', 'Quillón', 'San Ignacio',
      'Yungay', 'Cobquecura', 'Coelemu', 'Ninhue', 'Portezuelo', 'Quirihue', 'Ránquil', 'Treguaco',
      'Coihueco', 'Ñiquén', 'San Carlos', 'San Fabián', 'San Nicolás',
    ],
  },
  {
    name: 'Biobío',
    zone: 'centro',
    communes: [
      'Concepción', 'Coronel', 'Chiguayante', 'Florida', 'Hualqui', 'Lota', 'Penco',
      'San Pedro de la Paz', 'Santa Juana', 'Talcahuano', 'Tomé', 'Hualpén', 'Lebu', 'Arauco', 'Cañete',
      'Contulmo', 'Curanilahue', 'Los Álamos', 'Tirúa', 'Los Ángeles', 'Antuco', 'Cabrero', 'Laja',
      'Mulchén', 'Nacimiento', 'Negrete', 'Quilaco', 'Quilleco', 'San Rosendo', 'Santa Bárbara',
      'Tucapel', 'Yumbel', 'Alto Biobío',
    ],
  },
  {
    name: 'La Araucanía',
    zone: 'centro',
    communes: [
      'Temuco', 'Carahue', 'Cholchol', 'Cunco', 'Curarrehue', 'Freire', 'Galvarino', 'Gorbea', 'Lautaro',
      'Loncoche', 'Melipeuco', 'Nueva Imperial', 'Padre Las Casas', 'Perquenco', 'Pitrufquén', 'Pucón',
      'Saavedra', 'Teodoro Schmidt', 'Toltén', 'Vilcún', 'Villarrica', 'Angol', 'Collipulli',
      'Curacautín', 'Ercilla', 'Lonquimay', 'Los Sauces', 'Lumaco', 'Purén', 'Renaico', 'Traiguén',
      'Victoria',
    ],
  },
  {
    name: 'Los Ríos',
    zone: 'centro',
    communes: [
      'Valdivia', 'Corral', 'Lanco', 'Los Lagos', 'Máfil', 'Mariquina', 'Paillaco', 'Panguipulli',
      'La Unión', 'Futrono', 'Lago Ranco', 'Río Bueno',
    ],
  },
  {
    name: 'Los Lagos',
    zone: 'centro',
    communes: [
      'Puerto Montt', 'Calbuco', 'Cochamó', 'Fresia', 'Frutillar', 'Los Muermos', 'Llanquihue', 'Maullín',
      'Puerto Varas', 'Castro', 'Ancud', 'Chonchi', 'Curaco de Vélez', 'Dalcahue', 'Puqueldón', 'Queilén',
      'Quellón', 'Quemchi', 'Quinchao', 'Osorno', 'Puerto Octay', 'Purranque', 'Puyehue', 'Río Negro',
      'San Juan de la Costa', 'San Pablo', 'Chaitén', 'Futaleufú', 'Hualaihué', 'Palena',
    ],
  },
  {
    name: 'Aysén',
    zone: 'extremo',
    communes: [
      'Coyhaique', 'Lago Verde', 'Aysén', 'Cisnes', 'Guaitecas', 'Cochrane', "O'Higgins", 'Tortel',
      'Chile Chico', 'Río Ibáñez',
    ],
  },
  {
    name: 'Magallanes',
    zone: 'extremo',
    communes: [
      'Punta Arenas', 'Laguna Blanca', 'Río Verde', 'San Gregorio', 'Cabo de Hornos', 'Antártica',
      'Porvenir', 'Primavera', 'Timaukel', 'Natales', 'Torres del Paine',
    ],
  },
];

/** Otros nombres con los que la gente escribe una comuna. */
const ALIASES: Record<string, string> = {
  'La Calera': 'Calera',
  'San José de la Mariquina': 'Mariquina',
  'Puerto Natales': 'Natales',
  Coihaique: 'Coyhaique',
  'Rapa Nui': 'Isla de Pascua',
  Stgo: 'Santiago',
  'Santiago Centro': 'Santiago',
  'Ciudad de Los Ángeles': 'Los Ángeles',
};

/** Comunas muy lejos del centro de Santiago: Blue podría no incluirlas en su zona de Santiago. */
const OUTLYING_RM = new Set([
  'Alhué', 'Curacaví', 'María Pinto', 'San Pedro', 'Melipilla', 'Tiltil', 'Lampa', 'Colina', 'Pirque',
  'San José de Maipo', 'Paine', 'Buin', 'Isla de Maipo', 'El Monte', 'Talagante', 'Peñaflor',
  'Padre Hurtado', 'Calera de Tango',
]);

/** Sur de Los Lagos (Chiloé y Palena): Blue podría cobrarlas como zona extrema. */
const FAR_SOUTH_LAGOS = new Set([
  'Castro', 'Ancud', 'Chonchi', 'Curaco de Vélez', 'Dalcahue', 'Puqueldón', 'Queilén', 'Quellón',
  'Quemchi', 'Quinchao', 'Chaitén', 'Futaleufú', 'Hualaihué', 'Palena',
]);

const ISLANDS = new Set(['Isla de Pascua', 'Juan Fernández']);

/** Nombres que también son calles muy comunes: no se usan si solo aparecen en la dirección. */
const STREET_LIKE = new Set(["O'Higgins"]);

export interface CommuneMatch {
  commune: string;
  region: string;
  /** null cuando no hay tarifa estándar (comunas insulares). */
  zone: ShippingZone | null;
  /** Aviso para confirmar en el cotizador de Blue. */
  warning?: string;
}

const normalize = (text: string): string =>
  ` ${text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\bpto\b/g, 'puerto')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()} `;

interface Entry {
  key: string;
  commune: string;
  region: Region;
}

const ENTRIES: Entry[] = (() => {
  const list: Entry[] = [];
  const byCommune = new Map<string, Region>();
  for (const region of REGIONS) {
    for (const commune of region.communes) {
      byCommune.set(commune, region);
      list.push({ key: normalize(commune), commune, region });
    }
  }
  for (const [alias, commune] of Object.entries(ALIASES)) {
    const region = byCommune.get(commune);
    if (region) list.push({ key: normalize(alias), commune, region });
  }
  // Los nombres más largos primero: "San Pedro de la Paz" gana sobre "San Pedro".
  return list.sort((a, b) => b.key.length - a.key.length);
})();

export const ALL_COMMUNE_COUNT = REGIONS.reduce((n, r) => n + r.communes.length, 0);

function toMatch(entry: Entry): CommuneMatch {
  const { commune, region } = entry;
  if (ISLANDS.has(commune)) {
    return {
      commune,
      region: region.name,
      zone: null,
      warning: 'Es una comuna insular: consulta el valor en el cotizador de Blue.',
    };
  }
  let warning: string | undefined;
  if (region.zone === 'misma' && OUTLYING_RM.has(commune)) {
    warning =
      'Está lejos del centro de Santiago: Blue podría no incluirla en la zona de Santiago. Confírmalo en su cotizador.';
  } else if (region.name === 'Los Lagos' && FAR_SOUTH_LAGOS.has(commune)) {
    warning = 'Está en el sur de Los Lagos: Blue podría cobrarla como zona extrema. Confírmalo en su cotizador.';
  }
  return { commune, region: region.name, zone: region.zone, warning };
}

/** Busca el último nombre de comuna que aparece en el texto (la comuna suele ir al final). */
function lastMatch(text: string, skipStreetLike: boolean): Entry | null {
  const hay = normalize(text);
  let best: { entry: Entry; end: number } | null = null;
  for (const entry of ENTRIES) {
    if (skipStreetLike && STREET_LIKE.has(entry.commune)) continue;
    const at = hay.lastIndexOf(entry.key);
    if (at < 0) continue;
    const end = at + entry.key.length;
    if (!best || end > best.end) best = { entry, end };
  }
  return best?.entry ?? null;
}

/**
 * Detecta la comuna. Primero mira el campo «comuna»; si no la reconoce, busca en la dirección
 * completa (sin usar nombres que suelen ser calles, como O'Higgins).
 */
export function detectCommune(communeField: string, address = ''): CommuneMatch | null {
  const fromField = communeField.trim() ? lastMatch(communeField, false) : null;
  if (fromField) return toMatch(fromField);
  const fromAddress = lastMatch(`${address} ${communeField}`, true);
  return fromAddress ? toMatch(fromAddress) : null;
}
