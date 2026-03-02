# SENTINEL — Global Awareness System
## Design Document
**Date:** 2026-03-02
**Status:** Approved

---

## Overview

A personal real-time world monitoring dashboard with a Hollywood-style tactical ops center UI. Tracks military naval assets, aircraft, satellites, and global conflict zones using 34 free/free-tier public data sources. Self-hosted via Docker + Portainer, exposed publicly via Cloudflare tunnel.

---

## Goals

- Monitor naval surface assets (carrier strike groups, destroyers, warships) via AIS + curated data
- Monitor military aircraft via ADS-B (unfiltered, includes mil traffic)
- Track military satellites via DoD/NORAD public catalog
- Display active conflict zones, events, and humanitarian crises
- Show live news ticker with conflict-relevant headlines
- Feel cinematic and live — modern tactical ops center aesthetic
- Shareable/demo-able publicly via Cloudflare tunnel
- Onboarding wizard for API key configuration on first launch

---

## Architecture

```
Cloudflare Tunnel
      │
   nginx:80  (Docker container)
   ├── /*       → React SPA (static build served by nginx)
   └── /api/*   → Node.js/Express backend :3001
         ├── WebSocket server (real-time push to frontend)
         ├── In-memory cache (node-cache, per-source TTL)
         ├── Poller workers (setInterval per data source)
         └── config.json (API keys stored server-side)
```

**Two Docker services in a single `docker-compose.yml`:**
- `frontend` — nginx serving React/Vite static build
- `backend` — Node.js/Express + WebSocket server

Managed via Portainer. Single entry point on port 80 via nginx reverse proxy. No ports exposed to internet directly — all traffic through Cloudflare tunnel.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 19 + Vite |
| 3D Globe | `globe.gl` (Three.js-based, lightweight) |
| Styling | CSS Modules + custom tactical theme |
| Backend | Node.js + Express |
| Real-time | WebSocket (`ws` library) |
| Caching | `node-cache` (in-memory, per-source TTL) |
| Containerization | Docker + docker-compose |
| Reverse Proxy | nginx |
| Tunnel | Cloudflare cloudflared |

---

## Data Sources (34 Free Sources)

### Aircraft
| # | Source | Key Required | Notes |
|---|---|---|---|
| 1 | `adsb.fi` | No | Global ADS-B, unfiltered military traffic |
| 2 | `api.adsb.lol` | No | Community military-tagged squawks |
| 3 | OpenSky Network | No | Global flights, anonymous rate limit |
| 4 | `hexdb.io` | No | ICAO hex → aircraft type, owner, country |
| 5 | AviationStack | Free reg (500/mo) | Flight enrichment data |
| 6 | AirLabs | Free reg (1000/mo) | Flight data enrichment |

### Naval / Surface Vessels
| # | Source | Key Required | Notes |
|---|---|---|---|
| 7 | `aisstream.io` | Free reg | WebSocket AIS stream, global |
| 8 | Marine Cadastre (marinecadastre.gov) | No | Official US Government AIS data |
| 9 | Kystverket (kystverket.no) | No | Norway AIS — North Sea / Arctic coverage |
| 10 | VesselFinder | Free reg | Global vessel positions |
| 11 | Copernicus Marine Service | Free reg | EU satellite ocean + vessel data |

### Satellites
| # | Source | Key Required | Notes |
|---|---|---|---|
| 12 | Space-track.org | Free reg | Official DoD/NORAD catalog — military satellites |
| 13 | N2YO API | Free reg (1000/day) | Satellite tracking + pass predictions |
| 14 | CelesTrak | No | TLE orbital element data, always free |

### Conflict Events
| # | Source | Key Required | Notes |
|---|---|---|---|
| 15 | ACLED (acleddata.com) | Free reg | Precise lat/lng conflict events, highly accurate |
| 16 | GDELT 2.0 | No | Massive global event database, real-time |
| 17 | UCDP API (Uppsala Uni) | No | Academic conflict dataset |
| 18 | ReliefWeb API | No | UN humanitarian crisis data |
| 19 | NASA FIRMS | No | Real-time fire/thermal anomalies — detects airstrikes, artillery |
| 20 | US State Dept Travel Advisories | No | Official danger zone JSON by country |

### Humanitarian / UN
| # | Source | Key Required | Notes |
|---|---|---|---|
| 21 | UNHCR API | No | Refugee flows, displacement data |
| 22 | OCHA / HDX | No | UN crisis coordination data |
| 23 | UN Peacekeeping | No | Active UN mission locations |

### News & Alerts
| # | Source | Key Required | Notes |
|---|---|---|---|
| 24 | GDELT DOC 2.0 | No | Global news article search |
| 25 | The Guardian API | Free reg | Quality conflict journalism |
| 26 | GNews | Free reg (100/day) | News search |
| 27 | NewsAPI | Free reg (100/day) | Developer tier news |
| 28 | BBC / Reuters / Al Jazeera RSS | No | Live news ticker feeds |
| 29 | NATO News RSS | No | Official alliance announcements |
| 30 | US State Dept RSS | No | Diplomatic statements |

### Country Context & Weather
| # | Source | Key Required | Notes |
|---|---|---|---|
| 31 | REST Countries API | No | Country metadata, flags, borders |
| 32 | Wikipedia API | No | Conflict background articles |
| 33 | Open-Meteo | No | Global weather, no key ever |
| 34 | NOAA / NWS | No | Official US weather data |

### Polling / Caching Strategy

| Source Type | Poll Interval | Cache TTL |
|---|---|---|
| Aircraft (ADS-B) | 30 seconds | 30 seconds |
| Naval (AIS WebSocket) | Live stream | 60 seconds |
| Conflict events (ACLED) | 30 minutes | 30 minutes |
| NASA FIRMS | 10 minutes | 10 minutes |
| News feeds / RSS | 5 minutes | 5 minutes |
| Satellite TLE | 6 hours | 6 hours |
| State Dept advisories | 1 hour | 1 hour |
| Carrier groups (curated) | 1 hour | 1 hour |

---

## Frontend UI Design

### Layout

```
┌─────────────────────────────────────────────────────────────────────┐
│  ◈ SENTINEL  ══  GLOBAL AWARENESS SYSTEM  ══  UTC 14:32:07Z  [⚙]  │
├──────────────┬────────────────────────────────────┬─────────────────┤
│              │                                    │                 │
│  ASSETS      │                                    │  CONFLICT FEED  │
│  PANEL       │         3D GLOBE                   │                 │
│              │    (globe.gl, interactive,         │  ► Ukraine...   │
│  ■ 2 CVN     │     rotating, asset markers,       │  ► Syria...     │
│  ■ 14 DDG    │     arc flight paths,              │  ► Sudan...     │
│  ■ 87 ACFT   │     sweep radar overlay,           │  ► Myanmar...   │
│  ■ 12 SAT    │     pulsing conflict rings)        │  ► Gaza...      │
│              │                                    │                 │
│ [selected    │                                    │  [NEWS TICKER]  │
│  asset card] │                                    │  scrolling...   │
│              │                                    │                 │
└──────────────┴────────────────────────────────────┴─────────────────┘
```

### Visual Style (Modern Ops Center — Option B)

| Element | Value |
|---|---|
| App background | `#13151a` (dark gray) |
| Panel background | `#1e2028` (slightly lighter gray) |
| Panel borders | `#00d4ff22` (faint cyan glow) |
| Primary accent | `#00d4ff` (cyan) |
| Naval markers | `#00ff88` (green pulse) |
| Aircraft markers | `#ffd700` (amber moving dots with arc trails) |
| Conflict zones | `#ff4444` (red pulsing rings) |
| Satellite tracks | `#a855f7` (purple orbital arcs) |
| NASA FIRMS hotspots | `#ff6b35` (orange thermal blooms) |
| Headers font | `Orbitron` (Google Fonts, free) |
| Data/body font | `Space Mono` (Google Fonts, free) |
| Globe ocean | `#0d1b2a` (deep navy) |
| Globe land | `#1a2744` (dark blue-gray) |

### Globe Features
- Dark ocean with subtle latitude/longitude grid lines
- Animated radar sweep overlay (rotating line with fade)
- Asset markers with glow pulses (different colors per type)
- Aircraft rendered as moving amber dots with short trail arcs showing heading
- Flight path arcs for active aircraft (curved lines)
- Conflict zones rendered as pulsing red rings at event coordinates
- NASA FIRMS thermal anomalies as orange bloom markers
- Satellite orbital path arcs in purple
- CRT scanline texture overlay (subtle, for atmosphere)
- Glassmorphism panels with faint cyan border glow

### Components

- `Globe` — globe.gl 3D scene, asset layer management
- `TopBar` — app title, UTC clock, system status indicators, settings gear
- `AssetsPanel` — left sidebar, categorized asset list, selected asset card
- `ConflictFeed` — right sidebar, scrolling conflict events + news ticker
- `AssetMarker` — individual marker component (type-specific icon + tooltip)
- `ConflictRing` — animated pulsing ring for conflict zones
- `ThermalBloom` — NASA FIRMS hotspot marker
- `OnboardingWizard` — first-launch API key setup modal
- `SettingsPanel` — gear icon → update API keys anytime
- `StatusBar` — shows which data sources are active/inactive

---

## Backend API Endpoints

```
GET  /api/status          — health check + data source status
GET  /api/aircraft        — active military aircraft (ADS-B)
GET  /api/vessels         — surface vessels (AIS + curated)
GET  /api/carriers        — carrier strike group positions (curated)
GET  /api/satellites      — active satellite tracks (Space-track + CelesTrak)
GET  /api/conflicts       — conflict events (ACLED + GDELT + UCDP)
GET  /api/firms           — NASA thermal anomalies
GET  /api/advisories      — State Dept travel advisories
GET  /api/news            — conflict news feed (Guardian + GNews + RSS)
WS   /ws                  — WebSocket: pushes updates for aircraft + vessels

POST /api/config          — save API keys (onboarding + settings)
GET  /api/config/status   — which keys are configured (never returns key values)
```

### Key Storage
- API keys POSTed to `/api/config` and saved to `config.json` on the server
- Keys are **never** returned to the frontend or stored in browser
- `/api/config/status` returns only `{ acled: true, aisstream: true, ... }` booleans
- Features gracefully degrade when keys are missing (greyed out with lock icon)

---

## Onboarding Wizard

Shown on first visit (detected via `localStorage` flag `sentinel_onboarded`).
Full-screen modal overlay with tactical styling.

**Steps:**
1. **Welcome** — app overview, what SENTINEL tracks
2. **aisstream.io** — naval tracking WebSocket key
3. **ACLED** — conflict event data key
4. **Space-track.org** — satellite tracking credentials (username + password)
5. **Guardian / GNews / NewsAPI** — news feed keys
6. **Optional extras** — AviationStack, AirLabs, VesselFinder, N2YO
7. **Complete** — show dashboard with active/inactive feature indicators

Each step:
- Explains what the API provides + what's unlocked
- Direct registration link
- Input field for key(s)
- "Test Connection" button (backend validates key)
- "Skip for now" — feature shows with lock icon on dashboard
- Progress bar at top

Settings gear (⚙) in top bar reopens key configuration at any time.

---

## Docker Deployment

### Structure
```
sentinel/
├── docker-compose.yml
├── .env                    (gitignored — override vars)
├── frontend/
│   ├── Dockerfile
│   ├── nginx.conf
│   └── src/               (React + Vite)
└── backend/
    ├── Dockerfile
    ├── config.json         (gitignored — API keys)
    └── src/               (Node.js + Express)
```

### docker-compose.yml
```yaml
services:
  frontend:
    build: ./frontend
    ports:
      - "8080:80"
    depends_on:
      - backend
    restart: unless-stopped

  backend:
    build: ./backend
    ports:
      - "3001:3001"
    volumes:
      - ./backend/config.json:/app/config.json
    restart: unless-stopped
```

nginx reverse proxies `/api/*` and `/ws` to `backend:3001`, everything else serves the React build.

Cloudflare tunnel points at `localhost:8080`.

---

## Carrier Strike Group Curated Data

Since carrier positions aren't available via free real-time API, positions are maintained as a curated JSON file (`/backend/data/carriers.json`) updated from:
- USNI News RSS feed (US Naval Institute — publishes deployment news)
- NavySite.de deployment tracker
- Pentagon / CENTCOM / INDOPACOM press releases (RSS)

The backend polls USNI News RSS every hour and surfaces relevant deployment articles in the news feed for manual position updates.

---

## Error Handling & Graceful Degradation

- Each data source has an independent status (active/degraded/inactive)
- Failed sources show as "OFFLINE" in top status bar
- Missing API keys show locked features with configuration prompt
- Cached data served during source outages with "STALE" timestamp indicator
- WebSocket auto-reconnects with exponential backoff
- Rate limit detection — backs off automatically when 429 received

---

## v1 Scope

**In v1:**
- Naval surface vessels (AIS)
- Military aircraft (ADS-B)
- Conflict zones (ACLED + GDELT + NASA FIRMS)
- News ticker
- Onboarding wizard
- Docker deployment
- 3D globe with all marker types

**v2+ (future):**
- Satellite tracking (Space-track + CelesTrak)
- Historical playback / timeline scrubber
- Alert notifications (push/email when new conflict event)
- Mobile-responsive layout
- User accounts / saved views
