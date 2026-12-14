# Architektura

## Diagram

```
┌─────────────────────────────────────────────────────────────────┐
│                      Internet (IPv4 / IPv6)                     │
└─────────────────────────────────────────────────────────────────┘
                              │ HTTPS 443
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│  OVH VPS-2  (Ubuntu 24.04 LTS, 6 vCPU, 12 GB RAM, 100 GB SSD)   │
│                                                                 │
│   ┌──────────────────────────────────────────────────────────┐  │
│   │  Nginx                                                   │  │
│   │   • SSL termination (Let's Encrypt)                      │  │
│   │   • reverse proxy → 127.0.0.1:3000                       │  │
│   │   • static serve: /var/ctyrlistkoteka/generated/         │  │
│   │   • gzip / brotli, cache-control pro obrázky             │  │
│   └───────────────────────────┬──────────────────────────────┘  │
│                               │                                 │
│   ┌───────────────────────────▼──────────────────────────────┐  │
│   │  Next.js (PM2 cluster mode, 2 instance)                  │  │
│   │   • App Router, SSR + ISR                                │  │
│   │   • Server Actions pro admin akce (žádné zatím)          │  │
│   └───────────┬────────────────────────────────┬─────────────┘  │
│               │                                │                │
│   ┌───────────▼──────────┐         ┌───────────▼─────────────┐  │
│   │  PostgreSQL 16       │         │  Redis (volitelný)      │  │
│   │  + PostGIS 3         │         │  • cache agregací stats │  │
│   │  (127.0.0.1:5432)    │         │  (127.0.0.1:6379)       │  │
│   └──────────────────────┘         └─────────────────────────┘  │
│                                                                 │
│   Filesystem:                                                   │
│     /var/ctyrlistkoteka/                                        │
│     ├── data/           ← uživatel sem nahrává přes SCP         │
│     │   ├── finds/      (HEIC/PNG/JPEG)                         │
│     │   ├── maps/       (PNG lokačních map)                     │
│     │   └── meta/       (LokaceStavyPoznamky.json)              │
│     └── generated/      ← aplikace sem generuje                 │
│         ├── web/        (WebP ~1600 px)                         │
│         └── thumb/      (WebP ~400 px)                          │
└─────────────────────────────────────────────────────────────────┘
```

## Rendering strategie

| Stránka | Strategie | Důvod |
| --- | --- | --- |
| `/` | SSG / ISR (revalidate 1 h) | statická, shrnutí dat |
| `/sbirka` | SSR + klientský filtr | velký dataset, potřeba paginace |
| `/sbirka/[id]` | ISR (revalidate 24 h) | detail se mění zřídka, SEO |
| `/mapa` | CSR po hydrataci (dynamic import Leaflet) | Leaflet nemá SSR |
| `/statistiky` | ISR (revalidate 6 h) + Redis cache | drahé agregace |
| `/api/*` | Dynamic (Node.js) | live dotazy |
| `sitemap.xml` | ISR (revalidate 24 h) + zahodí se po každém syncu | SEO; do 2026-10-28 byl omylem dynamický (gotchas #37) |

**Kořenové layouty (od 2026-10-28):** žádný `app/layout.tsx`. Veřejný web má
kořen `[locale]/layout.tsx` (jazyk z URL přes `next/root-params`), sekce
`/admin`, `/d` a `/tym` mají každá vlastní český kořen; všechny sdílí
`RootShell` a `buildRootMetadata`. Přechod mezi kořeny je celé načtení
stránky. Podrobnosti a pasti: gotchas #36.

## Cache vrstvy (shora dolů)

1. **Browser cache** — `Cache-Control: public, max-age=31536000, immutable` pro `/generated/*` (obrázky mají obsahový hash v názvu).
2. **Nginx cache** — zbytečný pro dynamické HTML (ISR to řeší), ale zapnutý pro `/generated/*` (výrazný výkon u velkých obrázků).
3. **Next.js ISR** — revalidace podle tabulky výše.
4. **Redis** (volitelný) — drahé agregace pro `/statistiky` (top lokality, time series). Bez Redisu → in-memory LRU cache (nepřežije restart, ale s ISR stačí).
5. **PostgreSQL query plan cache** — automatický; pro těžké dotazy zvažme materializované views.

## Škálovatelnost

- **17k → 100k záznamů**: DB indexy pokryjí, paginace cursor-based.
- **Mapa se 100k body**: nálezy kreslí jedna canvas vrstva (`src/components/map/find-dots-canvas.ts`, od 2026-04) — předrenderované sprity a jeden `drawImage` na bod, žádné DOM markery ani clustering; překreslení zůstává v jednotkách ms i směrem ke 100k. Kdyby to nestačilo → server-side tiles (`/api/finds/tiles/{z}/{x}/{y}`) z PostGIS (`ST_ClusterDBSCAN`). `leaflet.markercluster` se od té doby nepoužíval a 2026-12 byl odebrán.
- **Obrázky**: `/generated/` se servíruje přímo Nginxem, ne Next.js. Při 100k nálezech × 1,5 fotky × (200 KB web + 30 KB thumb) ≈ **35 GB** — na 100 GB SSD bezpečně.
- **Originály HEIC**: na VPS se nedrží. Pokud se v budoucnu objeví potřeba archivace online, přidá se abstrakce `ImageStorage` a druhá implementace (OVH Object Storage / S3).

## Zabezpečení

- **UFW** firewall: povoleno jen 22, 80, 443.
- **SSH**: jen klíče, `PermitRootLogin no`, nestandardní port volitelně.
- **fail2ban** pro SSH a Nginx.
- **Rate limiting** v Nginxu pro `/api/*` (60 req/min/IP).
- **CSP hlavičky** v Next.js `next.config.ts` — whitelist `self` + OSM tile servers + Leaflet CDN není potřeba (Leaflet je v bundle).
- **HSTS** zapnutý po úspěšné instalaci SSL.
- **Automatické aktualizace**: `unattended-upgrades` pro security patche.
- **Zálohy DB**: `pg_dump` denně cronem, 14 dní retence, rsync volitelně na externí stroj.

## Logování a monitoring

- Aplikační logy přes PM2 → `/var/log/ctyrlistkoteka/`.
- Nginx access + error logy → rotace logrotatem.
- **Bez externí telemetrie** (uživatel si nepřeje).
- Volitelně v budoucnu: self-hosted Uptime Kuma na stejném VPS (subdoména `status.ctyrlistkoteka.cz`).

## Rozhodovací body (na co si dát pozor)

- **HEIC v prohlížeči nefunguje** (kromě Safari). V DB uchováváme jen cesty k WebP variantám. Sloupec `original_path` odkazuje na offline archiv (info pro případný export v budoucnu, nepoužívá se v UI).
- **Leaflet a SSR**: komponenty s Leafletem **musí** být `"use client"` a načtené přes `next/dynamic` s `{ ssr: false }`.
- **Server Components + Prisma**: Prisma klient se vytváří jako singleton v `src/lib/db.ts`, aby se při HMR nerozjela konexe.

## Počátek měření vzdáleností

Všechny vzdálenosti („N km od Safrona" na `/sbirka`, `/lokality`, v sekci
„Vzdálenosti" i v panelu Nejvzdálenější/Nejbližší) se počítají od jednoho
bodu: `DISTANCE_ORIGIN_LOCATION_ID` v `src/lib/constants.ts`, dnes domovská
lokalita autora (158) — místo, na které je `/mapa` výchozí.

**Proč je to vlastní konstanta a ne `DEFAULT_LOCATION_ID`:** ta má i druhý,
nesouvisející význam — je to zástupná lokalita, kterou web podstrkuje místo
skutečné u *anonymizovaných* nálezů. Přepsáním jedné konstanty na jiné id by
se tiše přesunula i anonymizace, což by nebyla kosmetická změna, ale
bezpečnostní chyba. Ty dva významy proto zůstávají oddělené.

Změna počátku **nepotřebuje migraci dat** — žádná vzdálenost se neukládá, vše
se počítá za běhu ze souřadnic. Stačí změnit konstantu a nechat vypršet (nebo
shodit) statistickou cache.

Když lokalita s tímto id v DB neexistuje, `WITH ref` vrátí NULL a vzdálenosti
se prostě nezobrazí — stránky se nerozbijí (ověřeno).

**Zbývá:** volitelnost přes `/admin` (fáze 3), aby se bod dal přepnout bez
zásahu do kódu.
