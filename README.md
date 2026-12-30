# SmartRoute AI

SmartRoute AI is a hackathon-ready full-stack prototype for ticket OCR, travel-detail extraction, nearby bus-station discovery and assisted cab handoff.

## Requirements
- Node.js 20 or later
- npm
- Internet connection for map/station lookup

## Run locally
1. Open this folder in VS Code.
2. Open a terminal in the project root.
3. Run:
   ```bash
   npm run install:all
   npm run dev
   ```
4. Open http://localhost:5173

The API runs at http://localhost:5000.

## How it works
- PDF pages are rendered in the browser using PDF.js.
- Tesseract.js performs OCR in the browser; uploaded ticket files are not sent to the server.
- The user reviews and corrects OCR results before searching.
- The server geocodes the destination with Nominatim and queries nearby bus stations through Overpass.
- Cab handoff opens Google Maps directions and an Uber deep link. It does not book or pay for a ride.

## Important prototype limitations
1. OCR accuracy depends on ticket quality, language, layout and lighting. Always verify extracted fields.
2. Nominatim and Overpass are public OpenStreetMap services. They have usage policies, rate limits and no production SLA. For a public launch, use a contracted geocoding/places provider and cache results.
3. A destination city/address is not necessarily the exact arrival terminal. Ask the user to verify the station before cab handoff.
4. Real booking confirmation, fare quotes, driver tracking and payment require an authorized cab provider API/partnership and credentials. Never claim a booking succeeded based only on opening a link.
5. This prototype is not an official railway/bus ticket validator. Do not treat OCR as proof of ticket validity.

## Production hardening checklist
- Add authentication, consent, retention/deletion controls and audit logs.
- Add encrypted storage only if ticket retention is required.
- Add multilingual OCR and ticket-layout-specific extraction models.
- Add provider-backed places search, route distance/time and live traffic.
- Add a real cab-provider integration after reviewing its API terms.
- Add automated tests, monitoring, accessibility checks and load testing.
