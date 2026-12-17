# Ofoq (أُفق)

Flight fare comparison and full trip planning web application with an interactive 3D WebGL globe, built with React, TypeScript, and Three.js. Supports Arabic (RTL) and English (LTR) layouts out of the box.

Live demo: [ziivy12.github.io/ofoq](https://ziivy12.github.io/ofoq/)

> منصة ويب لمقارنة أسعار تذاكر الطيران وتخطيط الرحلات اليومية من أ إلى ي مع كرة أرضية تفاعلية ثلاثية الأبعاد، ودعم كامل للغتين العربية والإنجليزية.

## Overview

Ofoq combines meta-search flight comparison with a day-by-day trip planner in a single workspace:

- **Interactive 3D Globe**: Built directly with Three.js using `world-atlas` TopoJSON vector coastlines rendered to an offscreen canvas texture, paired with a custom GLSL Fresnel atmospheric shader, great-circle flight arcs, an animated 3D aircraft mesh, and raycasted airport markers with projected 2D price pins.
- **Flight Fare Comparison**: Search round-trip and one-way routes across 20 destinations (including Muscat and Salalah hubs), compare quotes across multiple booking providers, inspect a 15-day flexible fare chart, filter by stops, airline, baggage, and max fare, and preview flights on a 3D-tilted boarding pass card.
- **End-to-End Trip Planner**: Generate and customize multi-day itineraries linked directly to a selected flight, switch hotel tiers with live budget recalculation, review airport transfer, transit, eSIM, visa, and local phrase notes, manage a destination-aware packing checklist, and export/print or copy a trip summary.
- **3D Budget Explorer**: Filter reachable destinations by round-trip ticket budget and region directly against the 3D globe.
- **Persistence & Localization**: Saves trip plans and price alerts in `localStorage`, defaults to Omani Rial (`OMR`) alongside 5 additional currencies (`SAR`, `AED`, `KWD`, `USD`, `EUR`), and switches cleanly between Arabic (`dir="rtl"`) and English (`dir="ltr"`).

## Project Structure

```text
src/
├── components/
│   ├── Globe3D.tsx               # Three.js globe, TopoJSON map canvas, GLSL halo, flight arcs
│   ├── FlightSearchBar.tsx       # Route, date, traveler, and cabin search controls
│   ├── FlightResultsSection.tsx  # Flexible fare matrix, filters, sorting, and offer cards
│   ├── FlightDealModal.tsx       # Multi-provider comparison sheet and booking preview
│   ├── BoardingPass3D.tsx        # Interactive perspective-tilt boarding pass
│   ├── TiltCard3D.tsx            # Reusable 3D pointer-tilt wrapper
│   ├── TripPlannerSection.tsx    # Day-by-day timeline, live budget, hotels, visa, packing list
│   ├── ExploreDealsSection.tsx   # Budget slider and 3D destination discovery grid
│   └── SavedHubDrawer.tsx        # Saved trip plans and active fare alerts drawer
├── data/
│   ├── airports.ts               # 18 global hubs with coordinates, transit, visa & phrase guides
│   ├── airlinesAndProviders.ts   # Airline fleet metadata and booking partner definitions
│   └── destinationGuides.ts      # Curated landmarks, dining spots, and tiered hotel picks
├── engine/
│   ├── flightEngine.ts           # Deterministic distance-based fare & multi-provider pricing
│   └── tripPlannerEngine.ts      # Itinerary assembly, budget calculation, and packing builder
├── types/
│   └── travel.ts                 # Shared domain types
└── utils/
    └── currency.ts               # Currency conversion, formatting, and haversine helpers
```

## Getting Started

Prerequisites: Node.js 20+ and npm.

```bash
git clone https://github.com/ziivy12/ofoq.git
cd ofoq
npm install
npm run dev
```

The app starts locally at `http://localhost:5173`.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start Vite development server with HMR |
| `npm run build` | Run TypeScript project check and production bundle |
| `npm run preview` | Preview the production build locally |
| `npm run lint` | Run `oxlint` across the codebase |

## Tech Stack

- React 19 & TypeScript
- Vite 8 & Tailwind CSS v4
- Three.js, `world-atlas`, and `topojson-client`
- Framer Motion & Lucide Icons

## Notes

Flight pricing and availability use a deterministic local pricing engine (`src/engine/flightEngine.ts`) so the full search, comparison, and budgeting flow works offline without requiring third-party API keys. Live GDS/NDC feeds (such as Amadeus or Duffel) can be wired in behind `searchFlights()`.

## License

[MIT](./LICENSE)
