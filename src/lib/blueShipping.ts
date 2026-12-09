/**
 * Tarifas de referencia de Blue Express para emprendedoras (todas con IVA).
 * Fuente: https://www.blue.cl/s/tarifario-pyme (revisado el 08-12-2026). Las zonas por región salen de tiendas que despachan con Blue.
 * Son valores de referencia: Blue puede cambiarlos. Quien usa la app siempre puede corregir el monto.
 * Cada envío se calcula como salido desde Santiago.
 */
export type DeliveryType = 'domicilio' | 'punto';
export type ShippingSize = 'XS' | 'S' | 'M' | 'L';
export type ShippingZone = 'misma' | 'centro' | 'extremo';

// [misma zona y región, Santiago ↔ Centro, Extremo]
const RATES: Record<DeliveryType, Record<ShippingSize, [number, number, number]>> = {
  domicilio: {
    XS: [3100, 4300, 5200],
    S: [4200, 5600, 9500],
    M: [4800, 7300, 14500],
    L: [5400, 9200, 17000],
  },
  punto: {
    XS: [2600, 3800, 4700],
    S: [3700, 5100, 9000],
    M: [4300, 6800, 14000],
    L: [4900, 8700, 16500],
  },
};

const ZONE_INDEX: Record<ShippingZone, number> = { misma: 0, centro: 1, extremo: 2 };

export const BLUE_TARIFF_URL = 'https://www.blue.cl/s/tarifario-pyme';
export const BLUE_QUOTER_URL = 'https://app.bluex.cl/';

export function blueRate(delivery: DeliveryType, size: ShippingSize, zone: ShippingZone): number {
  return RATES[delivery][size][ZONE_INDEX[zone]];
}

export const ZONE_OPTIONS: { value: ShippingZone; label: string }[] = [
  { value: 'misma', label: 'Santiago (misma zona)' },
  { value: 'centro', label: 'Otra región del centro del país' },
  { value: 'extremo', label: 'Zona extrema (norte o sur lejano)' },
];

export const SIZE_OPTIONS: { value: ShippingSize; label: string }[] = [
  { value: 'XS', label: 'XS · joyas, llaveros, bisutería' },
  { value: 'S', label: 'S · caja pequeña' },
  { value: 'M', label: 'M · caja mediana' },
  { value: 'L', label: 'L · caja grande' },
];
