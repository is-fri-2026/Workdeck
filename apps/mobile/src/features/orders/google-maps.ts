// Google Maps directions URL (PRD section 10, Tech.md 9). Deliberately no `dir_action`.
export function googleMapsDirectionsUrl(address: string): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(address)}&travelmode=driving`;
}
