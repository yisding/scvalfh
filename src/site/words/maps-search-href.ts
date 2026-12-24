/** A Google Maps search link for a street address, the Directions pill's target (GameRow, the team page, a bracket). */
export function mapsSearchHref(a: { street: string; city: string; region: string; postalCode: string }): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${a.street}, ${a.city}, ${a.region} ${a.postalCode}`)}`;
}
