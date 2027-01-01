# Changelog

Pozoruhodné změny ve Čtyřlístkotéce. Formát volně dle
[Keep a Changelog](https://keepachangelog.com/); projekt zatím nemá
verzovaná vydání (kontinuální deploy z `main`), proto jsou položky
seskupené po datech. Vyčerpávající historie je v `git log` — sem patří
jen to, co stojí za zapamatování. **Každou podstatnou změnu sem přidej**
(pravidlo: docs / changelog / readme se drží aktuální).

## 2027-01

### Post-kvantová výměna klíčů v TLS (01.01.2027)
- `deploy/nginx-conf.d/ssl-hardening.conf`: `ssl_conf_command Groups
  X25519MLKEM768:X25519:secp384r1:secp256r1` — hybridní ML-KEM-768 +
  X25519 jako první volba, klasické křivky jako fallback pro starší
  klienty. Reakce na USG Joint Statement on PQC (30.12.2026: ECC mimo
  P-384/P-521 „rychle převést“). Certifikát je ECDSA P-384 (mimo seznam).
  Certbotův `options-ssl-nginx.conf` zůstává nedotčený.
- `deploy/nftables-rustdesk-guard.nft`: zavře nepoužívané porty webového
  klienta RustDesku (21118/21119).

### Závislosti (01.01.2027)
- Dependabot #61 (minor/patch): lucide-react 1.96.0, next-intl 4.17.5,
  react-easy-crop 6.3.0, svg2pdf.js 2.10.0, vite 8.4.6.
- Bezpečnostní spodní hranice v `pnpm-workspace.yaml` pro vývojové
  nástroje (eslint, sonarjs, typescript-estree): `minimatch` ≥ 11.0.25,
  `@isaacs/nonrecursive-glob-match` ≥ 1.1.11, `js-yaml` ≥ 4.3.3 (dřív
  4.3.2). Do produkčního bundlu nejdou; `pnpm audit` je čistý i s dev
  závislostmi.
- Dependabot #62 (prisma 8, major) zatím odložen — migrace CLI
  i `@prisma/client` bude samostatný úkol.

## 2026-12

### Diagnostika paměti procesu (30.12.2026, dočasné)
- PM2 restartuje web při překročení `max_memory_restart` (1 GB) — od
  listopadu několikrát denně, 23.12.2026 21×. Nový `src/instrumentation.ts`
  při startu (jen produkce, Node runtime) spustí `src/lib/memorySampler.ts`:
  každých 10 min jeden řádek `process_memory` (rss, heapUsed, heapTotal,
  external, arrayBuffers v MB, uptime) do PM2 logu. Jen čísla. Rozliší
  únik v JS heapu od nativní paměti (sharp/libvips, buffery). Po zjištění
  příčiny odstranit.
- Restarty v 06:0x a 18:0x UTC jsou záměrné: `ctyrlistkoteka-sync.timer`
  (`pnpm sync && pm2 reload` dvakrát denně).
- `max_memory_restart` zvýšen z 1G na **2G** (rozhodnutí majitele;
  restart = krátký výpadek, VPS má ~12 GB RAM). Deploy (`pm2 reload`) ho
  nenačte — na serveru se jednou aplikuje `pm2 delete` + `pm2 start
  deploy/ecosystem.config.cjs` + `pm2 save`.
- Zjištění: 23.12.2026 crawlery ~95 tisíc požadavků (ClaudeBot 81 tisíc),
  z toho ~49 tisíc na varianty `/mapa?find=…` — na mapu odkazuje každý
  detail nálezu a `/mapa` je nejdražší dynamická stránka (~2,3 s).

### Vánoční efekt detailu + oprava odhlašování po reloadu (30.12.2026)
- **Nový efekt `christmas` („Vánoční noc“)** pro `/admin/special`: tmavě
  modrá noční obloha s třpytivými hvězdami za obsahem, nahoře blikající
  řetěz světýlek, padající sníh a vánoční ozdoby (dárečky ve třech barvách,
  stromeček, betlémská hvězda, zvoneček, červená baňka se čtyřlístkem).
  Čisté CSS + inline SVG, `pointer-events: none`, `prefers-reduced-motion`
  vše zastaví. Tmavé pozadí detailu je zobecněné (`DARK_TONE`: `hellish`
  beze změny, nový `night`).
- **Admin: po přihlášení plné načtení stránky** (`window.location.assign`
  místo `router.replace` + `refresh`) v loginu i setupu. Session cookie je
  `SameSite=Strict`; když se admin poprvé otevřel odkazem z jiné aplikace,
  reload se počítal jako cross-site a cookie se nepošle → nové přihlášení.
  Strict zůstává (docs/gotchas.md #40).
- Uložení efektu na `/admin/special` revaliduje i detail `/sbirka/[id]`.
  **Oprava popisu (30.12.2026):** původně tu stálo, že detail je ISR 24 h a
  efekt se bez toho ukáže až po dni — to neplatí. Detail se renderuje
  dynamicky (`ƒ` v tabulce tras buildu) a data čte bez cache, takže efekt
  i změny ze syncu jsou vidět hned; revalidace je jen pojistka pro případ,
  že by se detail někdy stal ISR. Efekt u 31820/31821 chyběl, protože ještě
  nebyl přiřazený.
- `AGENTS.md`, který od Next 16.5 zapisuje `next dev`, je v `.gitignore`
  (kontext pro AI drží `CLAUDE.md` + `ops/`; rozhodnutí majitele).
- **Odstraněno dočasné měření renderu** (`renderTiming.ts`, log
  `admin_render_timing`). Výsledek: `/admin` 2–9,7 s → 0,2–0,3 s,
  `/admin/files/finds|crops` 2–3,8 s → ~0,4 s (ověřeno 29.12.2026).

### Admin: kontroly konzistence v samostatném procesu (27.12.2026)
- Souhrn 15 kontrol (2–4 s převážně CPU) pro kartu na přehledu teď počítá
  `scripts/checks-summary.ts` v podprocesu (vzor sync runneru) a ukládá do
  `data/.admin/checks-summary.json`; přehled jen čte soubor. Dřív běžel ve
  webovém procesu a i přepočet `unstable_cache` „na pozadí“ zablokoval
  ostatní požadavky na 2,3–2,8 s (měřeno 25.12.2026).
- Přepočet po syncu, po auditované změně a když je výsledek starší 10 min;
  nejvýš jeden běh, nával se sloučí, běh nad 2 min se zabije. Karta
  ukazuje „spočteno před X min“ / „aktualizuje se…“.
- Ručně: `pnpm checks-summary`. Odpadla cache `admin-checks`
  (`revalidateTag`), konstanty `ADMIN_CHECKS_CACHE_*` nahrazeny
  `ADMIN_CHECKS_MAX_AGE_MS` a `ADMIN_CHECKS_RECOMPUTE_TIMEOUT_MS`.

### Bezpečnost: CodeQL triáž (27.12.2026)
- **CaSQB vlastní logo:** `style.custom.data` se vkládá do atributu SVG
  (`href="data:image/png;base64,…"`), schéma ale hlídalo jen délku. Teď
  povoluje jen standardní base64 — uvozovka ani jiný znak už do SVG
  nepronikne (CodeQL js/xss). Jen admin; v prohlížeči to navíc tlumila CSP.
- **Tokeny `/go/`:** losování bez vychýlení (rejection sampling); dřív
  `bajt % 57` zvýhodňoval 28 znaků o 25 %. Stávající tokeny beze změny.
- **`deploy.yml`:** `permissions: contents: read` jako ostatní workflow.
- Zavřeno s odůvodněním: path-injection v importu ZIP (6×, `uploadId`
  hlídá UUID regex), SHA-256 v `crewMap.ts` (jen srovnání stejné délky,
  ne ukládání hesla), `rejectUnauthorized: false` v runtime kontrole TLS
  (záměr — čte expiraci a neověřený řetěz sama hlásí).

### Závislosti: Dependabot #60 + mysql2 (27.12.2026)
- **mysql2 3.24.4 → 3.27.0** (alert #68, high, GHSA-f763-mv98-7rv9: SQL
  injection při `NO_BACKSLASH_ESCAPES`). Tahá ho jen `prisma@7.10.1`, která
  ho pinuje natvrdo; s PostgreSQL se nenačítá, reálné riziko nulové.
  Bezpečnostní floor v `pnpm-workspace.yaml` zvednut na `mysql2@<3.25.0 →
  ^3.25.0`. Dependabotí security update na tom 22.12.2026 selhal.
- Dependabot #60: next + eslint-config-next 16.5.3 (jen backporty oprav),
  next-intl 4.17.4, lucide-react 1.94.0.
- `pnpm audit`: žádné zranitelnosti. Lint (0 chyb), typecheck, 686 testů,
  `prisma validate` + `generate`, build OK.

### Závislosti: Next.js 16.5.2 (bezpečnostní vydání) a drobné aktualizace
- **next + eslint-config-next 16.5.2** (vydáno 2026-12-15, 5 high a 3
  moderate advisory: DoS přes HEAD u route handlerů a v optimalizaci
  obrázků, redirecty v Server Actions, XSS přes prefetch…). Dependabot ho
  nenabídl, jeho týdenní běh byl dřív; aktualizováno ručně.
- @simplewebauthn/server 14.2.1, next-intl 4.17.3, lucide-react 1.93.0;
  dev: vite 8.4.4, postcss 8.5.35, tsx 4.23.16, @types/react 19.3.4.
- Critical advisory vite GHSA-p4f5-76q4-ffq7 se nás netýká (8.3.x a
  starší + dev server vystavený do sítě).
- Alert #67 (`glob` 7 přes exceljs → archiver) zavřen jako nevyužitelný:
  oprava existuje jen v glob 14 (jiné API, rozbilo by export xlsx), novější
  exceljs není a zranitelnou funkci (`ignore` vzory při procházení složek)
  nevoláme — exceljs přes archiver jen balí buffery do zipu.
- Lint (64 warningů, 0 chyb), typecheck, 681 testů, build OK.

### Admin: přehled bez čekání na kontroly konzistence
- Měření na produkci: přehled `/admin` trval 2–9,7 s, skoro celý čas
  zabralo všech 15 kontrol konzistence (část z nich prochází desítky tisíc
  souborů) — a po tu dobu stál celý Node proces, takže zdržoval i veřejný
  web. Souběžné rendery (rychlé klikání tam a zpět) se navzájem dusily.
- Souhrn kontrol je teď v cache (`admin-checks`, max 10 min) a karta se
  streamuje přes `Suspense`, takže přehled naskočí hned. Cache se maže po
  každém syncu a po každé auditované změně v adminu; `/admin/checks` dál
  počítá naživo. `/admin/sync` místo všech kontrol čte jen počet nálezů
  bez EXIF data (jediné, co gate syncu potřebuje).
- Stránky souborů (`/admin/files/*`) už neukazují „X MB na disku“ za
  složku — součet byl jeden `fs.stat` na každý z 31k+ souborů (~3,4 s,
  zahltil vlákna pro práci se soubory, takže čekal i výpis stránky).
  Zůstává „zbývá … volných“ (jeden `statfs`). Rozhodnutí majitele.
- Výpis souborů řadil 31k+ názvů přes `localeCompare(…, "cs", {…})`, který
  při každém porovnání staví nový collator (~1,4–1,9 s na render). Teď
  jeden sdílený `Intl.Collator` (`compareScopeNames`), stejné pořadí,
  ~0,1 s.
- Odhad „≈ vejde se ještě N nálezů“ na přehledu procházel všech 31k+
  originálů a výřezů (`fs.stat` každého, ~2,5 s, zahltilo threadpool —
  i čtení auditu pak čekalo). 30min cache při první návštěvě po pauze
  nepomohla (2,7–5,6 s, měřeno 2026-12-16). Teď náhodný vzorek 200 souborů
  na složku (`estimateDirBytes`), jednotky ms, bez cache; přesnost
  ± několik procent na hrubý odhad stačí.

### Admin: dočasné měření doby renderu
- Navigace v adminu trvá několik sekund (`/admin` → `/admin/files/finds`
  ~4 s). Přehled `/admin` a `/admin/files/[scope]` zapisují do PM2 logu
  jeden řádek `admin_render_timing` na render: trasa, názvy fází,
  milisekundy a počty (nikdy hodnoty, názvy souborů, poznámky ani GPS).
  Přehled měří i každou z 15 kontrol konzistence zvlášť.
- Dočasné (`src/lib/admin/renderTiming.ts`) — po nalezení a opravě
  pomalých fází se odstraní.

### Závislosti: Dependabot #59
- Minor/patch: `@simplewebauthn/browser` + `server` 14.2.0 (jen přísnější
  ověřování — cross-origin u registrace, kontrola `counter`; naše same-origin
  passkeys beze změny), next + eslint-config-next 16.5.1, next-intl 4.17.2,
  lucide-react 1.90.0, vite 8.4.2, @types/node 24.19.5. Konflikt s odebraným
  markerclusterem vyřešen (lockfile = PR bez markercluster).

### Závislosti: Dependabot #57 a úklid `leaflet.markercluster`
- Dependabot #57 (minor/patch) mergnut: next a eslint-config-next 16.5.0,
  lucide-react 1.88.0, next-intl 4.16.3, recharts 3.11.3, sharp 0.35.6,
  vite 8.4.1. Bezpečnostní opravy Next.js (16.4.5) jsme už měli.
- `leaflet.markercluster` + `@types/leaflet.markercluster` odebrány: od
  2026-04 kreslí nálezy na mapě canvas vrstva a markercluster nic
  neimportuje. Místo majoru 2.0.0
  z Dependabot #58 (ESM, breaking změny) tedy pryč úplně. S nimi i
  nepoužitá konstanta `MAP_CLUSTER_RADIUS`.

### Vývojové závislosti: minimatch 11.0.10 (Dependabot alerty)
- Tři alerty na `minimatch` jen ve vývojových nástrojích:
  GHSA-g3hv-75wg-m249 a GHSA-c859-jr93-m5j4 (10.2.6 přes `typescript-eslint`
  8.72.2) a GHSA-3924-r96c-gp9w (11.0.9 přes `eslint-plugin-sonarjs`).
- Jen aktualizace lockfile v rámci rozsahů: `typescript-eslint` 8.74.0
  (8.75.0 ještě blokoval `minimumReleaseAge`), minimatch 11.0.10. Do
  produkce se nic z toho nedostane.
- Lint (64 warningů, 0 chyb, beze změny), typecheck, 664 testů OK.

### Bezpečnostní podlahy: dompurify 3.5.1 a unzipper 0.12.5
- Runtime security 2026-12-07 hlásil high v **dompurify** 3.4.17 (přes
  jsPDF v adminových QR exportech; GHSA-hrxw-jjj6-2g2j a
  GHSA-qm7q-q8h9-jg8q, bypass `SAFE_FOR_TEMPLATES`). Override zvednut na
  `dompurify@<3.5.1 → ^3.5.1`. jsPDF `.html()` nepoužíváme, reálný dopad
  byl nulový.
- 2026-12-07 večer přibyl high v **unzipper** ≤ 0.12.3 (Zip Slip,
  GHSA-2756-j7rr-9464) přes `exceljs → unzipper` 0.10.14. exceljs ho
  používá jen ve streamovém readeru (`Parse`, ne `Extract` na disk), my
  voláme `xlsx.load`, takže nezneužitelné. Přesto override
  `unzipper@<0.12.4 → ^0.12.5`, jinak by audit dál padal.
- unzipper 0.12 rozbil Turbopack build (líný `require('@aws-sdk/client-s3')`)
  → `exceljs` přidán do `serverExternalPackages` (gotchas #39).
- Zbývá moderate **glob** 7.2.3 (GHSA-c6wh-w8c3-cv3g) přes
  `exceljs → archiver → archiver-utils`. Oprava je až v glob 14 (jiné API,
  žádný backport do 7.x) a týká se jen `ignore` vzorů, které archiver
  v exceljs nepoužívá. Override by xlsx export rozbil, takže glob necháváme.
  Audit práh je high, kontrolu neshazuje.
- Lint (64 warningů, 0 chyb, beze změny), typecheck, 664 testů, build OK.
  Smoke test exceljs (stream writer, stream reader přes unzipper 0.12.5,
  `xlsx.load`) i přes externalizovaný symlink z `.next/node_modules` prošel.

### Bezpečnostní podlaha pro `cross-spawn` (GHSA-ghv9-86vm-4v8m)
- `pnpm audit --prod` hlásil critical: command injection v `cross-spawn`
  7.0.x při spouštění `.bat`/`.cmd` **na Windows** (tahá ho `@prisma/client
  → prisma → @prisma/dev → foreground-child`). Na Linuxu ani macOS
  nezneužitelné, ale shodilo by týdenní Runtime security — přidán override
  `cross-spawn@>=7.0.0 <7.1.2 → ^7.1.2` v `pnpm-workspace.yaml` (lock: 7.1.2).
  Odebrat, až Prisma zvedne závislost sama.

### Závislosti: iron-session 9.1.1 + patch/minor bumpy (Dependabot #56)
- **iron-session 9.1.0 → 9.1.1** — `destroy()` už nepřebije neawaitovaný
  `save()` (uživatel by zůstal přihlášený). Nás se to netýkalo: všechna
  volání `session.save()` jsou awaitovaná.
- **next-intl 4.16.2** (rychlejší párování cest v middlewaru, oprava
  `localeCookie` flagů — `localeCookie` máme vypnutý), **recharts 3.11.2**
  (themy, opravy Tooltip/Brush), **lucide-react 1.82**, **vite 8.4.0**,
  **vitest 5.1.2**, **postcss 8.5.34**, **eslint-plugin-sonarjs 4.2.3**,
  typy `@types/{node,react,leaflet}`. #56 nahradil #55.
- Lint (64 warningů, 0 chyb — beze změny), typecheck, 664 testů, build OK
  (6 varování Turbopacku — stejná jako před bumpem).

### Test koše: časovaná bomba
- Test `findUpdateImport` „one trash bucket“ měl v mocku natvrdo bucket
  `20261028T1200ss`; po 30 dnech ho auto-prune v `prepareTrashDir` smazal
  hned po vytvoření a test padal i na `main`. Prefix teď bere skutečné
  hodiny. Produkční kód beze změny.

## 2026-11

### Bezpečnostní podlaha pro `effect` (GHSA-7589-6fvf-x4pw)
- Týdenní kontrola Runtime security padla na `pnpm audit`: high ReDoS
  v `effect` ≤ 3.22.0, který přes `prisma → @prisma/config` (pevně
  `effect@3.20.0` i v nejnovější 7.10.1) tahá `@prisma/client`. Prakticky
  nezneužitelné (`@prisma/config` `Schema.TemplateLiteral` nepoužívá a čte
  jen náš `prisma.config.ts`), ale audit má být zelený — přidán override
  `effect@<3.22.1 → ^3.22.1` v `pnpm-workspace.yaml` (lock: 3.22.5).
  Odebrat, až Prisma zvedne `effect` sama.

### Web přes HTTP/2
- Hlavní web nově odpovídá přes HTTP/2 (dosud HTTP/1.1; `qr.casqb.org`
  ho už měl). Šablona `deploy/nginx.conf.template` přešla na samostatný
  `http2 on;` místo zastaralého `listen … http2`, který `certbot --nginx`
  při přepisu svých `listen` řádků ztrácí.

### Závislosti: next 16.4.6 (bezpečnostní opravy) + patch/minor bumpy
- **next / eslint-config-next 16.4.3 → 16.4.6** — 16.4.5 opravuje sedm
  hlášení (moderate), mj. GHSA-mfr8-8qww-v76h (únik mezi uživateli přes
  `unstable_cache`, který používáme v sedmi souborech) a GHSA-pc58-hwjq-p385
  (self-hosted aplikace přeposílající fetch odpovědi). 16.4.6 přidává
  kompresi odpovědí route handlerů a opravy Turbopacku.
- **@simplewebauthn/server 14.1.0** (neplatné `expectedRPID`/`expectedOrigin`
  teď vyhodí chybu — naše hodnoty jsou vždy vyplněné), **iron-session 9.1.0**
  (`destroy()` po spotřebovaném těle odpovědi hází; logout volá `destroy()`
  ještě před odpovědí), **next-intl 4.15.1**, **lucide-react 1.72**
  (přejmenované `*-alert`/`*-warning` ikony mají dál staré aliasy — všech 85
  importovaných ikon ověřeno proti typům), **svg2pdf.js 2.9.0**,
  **tailwindcss 4.3.5**, **vitest 5.1.0**, **vite 8.3.8**, **d3-geo 3.1.2**,
  **dotenv 18.0.10**, **react-easy-crop 6.2.5**, **eslint-plugin-security
  4.2.1**; CI: **pnpm/action-setup 6.1.1**. Dependabot #54 (nahradil #53) a #52.
- Lint (64 warningů, 0 chyb — beze změny), typecheck, 664 testů, build OK
  (6 varování Turbopacku o trasování souborů — stejná jako před bumpem).

### /statistiky: Washington D.C. na mapě USA je vidět
- Počet nálezů v D.C. (61) se na mapě USA neukazoval: SVG kreslí v pořadí
  dokumentu a číslo se kreslilo se svým „státem“, takže ho překryly
  později kreslené Maryland a Virginie. Čísla se teď kreslí až po všech
  plochách (i na mapě krajů ČR, kde je Praha před Středočeským krajem).
- D.C. je na mapě jen ~4 body velké, zelená výplň nebyla vidět — oblasti
  menší než 12 bodů s nálezy dostanou zelený kroužek s číslem.

## 2026-10

### Provoz: upgrade databáze serveru
- Podrobnosti v neveřejné provozní dokumentaci.

### 404: řádek „8+“ v tabulce rychlosti + „Jak hrát?“
- Kola nad 8 (obtížnost už se nezvyšuje) se v tabulce rychlosti nezobrazovala
  a „Dnes“ u kola 8 ukazoval čas kola 8, i když rekord patřil kolu 11. Teď
  mají společný řádek „8+“ (rekord a nejlepší dnešní čas + počet kol).
- Nad loukou je krátký úvod a rozbalovací „Jak hrát?“ s pravidly a
  ovládáním pro danou hru (myš, prst, klávesnice), CZ/EN.

### Provoz: upgrade operačního systému serveru + hlídání selhaných služeb
- Podrobnosti v neveřejné provozní dokumentaci.

### /sbirka na mobilu: číslo nálezu v dlaždici zase celé
- V horní liště dlaždice se pěticiferné číslo (#31420) na telefonu
  ořezávalo na „#31…“. Pod 768 px se palec s hlasy přesunul do pravého
  horního rohu fotky (jedna instance tlačítka, jen jinak umístěná) na
  poloprůhledném čipu 4 px od rohu, vlajka se přesunula doprava, takže
  „🍀 #31684“ sedí přesně uprostřed. Štítky stavu nechávají palci místo.
  Tablet a desktop beze změny.

### 404 Lupa: na dotyku lupa nad prstem
- Prst zakrýval místo, které lupa zvětšovala. Na dotyku teď lupa pluje nad
  prstem (jako lupa v iOS), zvednutí prstu nic nevybírá a čtyřlístek se
  vybírá klepnutím na místo, které je v lupě vidět. Klepnutí se počítá
  jako jeden pokus (dopočítaný `click` po dotyku se ignoruje). Myš, pero a
  šipky beze změny; nápověda CZ/EN upravena.

### /admin/qr: průhledné PNG je průhledné i pod obrázkem ve středu
- Volba „průhledné pozadí“ mazala jen podklad celé karty; pod čtyřlístkem
  nebo smajlíkem ve středu (a pod logem CaSQB) zůstával bílý čtverec —
  nahlášeno u QR nálezů, platilo ve všech čtyřech záložkách i v PDF
  Darování. Renderery teď výplně pozadí značí `data-qr-bg` a strip maže
  všechny (`stripBackgroundFills`). Moduly pod středem se nekreslí, takže
  nic neprosvítá; ověřeno rasterizací skutečného SVG kartičky nálezu.

### Provoz: off-site zálohy — hlídání a vlastnictví
- Podrobnosti v neveřejné provozní dokumentaci.

### Provoz: aktualizace runtime + týdenní bezpečnostní kontrola
- Podrobnosti v neveřejné provozní dokumentaci.

### Provoz: týdenní kontrola runtime rozšířena
- Podrobnosti v neveřejné provozní dokumentaci.

### Provoz: zálohy a aktualizace pomocných služeb
- Podrobnosti v neveřejné provozní dokumentaci.

### Provoz: týdenní kontrola runtime rozšířena
- Podrobnosti v neveřejné provozní dokumentaci.

### Provoz: vývojové služby na serveru jen na loopback
- Podrobnosti v neveřejné provozní dokumentaci.

### Provoz: týdenní kontrola runtime rozšířena
- Podrobnosti v neveřejné provozní dokumentaci.

### Oprava: opravný balíček se už nerozdělí do dvou složek koše
- Zápis opravy (`commitFindUpdateZip`) trashuje tři kategorie (originály,
  ořezy, předchozí LSP). Každá si brala vlastní časové razítko po
  sekundách, takže oprava, která přešla přes hranici sekundy, skončila ve
  **dvou** složkách `data/.trash/<čas>/` — a výsledková karta i hláška
  o návratu ukazovaly jen tu první, bez zálohy LSP.
- Teď má celý zápis jedno razítko. Projevovalo se jako nestabilní test
  (1 z 25 plných běhů); nový test simuluje tikající hodiny a chybu vyvolá
  vždy. Po opravě 0 z 25. Ostatní místa (`prepareTrashDir`) prověřena —
  trashují jedinou kategorii, nebo už razítko sdílí.

### 404 hra: osobní rekordy, obtížnost, tabulka rychlosti, celá šířka
- **Osobní rekordy** po kolech pro každou hru, uložené jen v prohlížeči
  návštěvníka (`localStorage`, nic se neposílá) — schválená výjimka
  v CLAUDE.md §3; čtení validuje `parseBests` (nedůvěryhodný vstup).
- **Měřič obtížnosti** (Lehká → Střední → Těžká → Mistrovská, 8 dílků)
  a rozbalovací **tabulka rychlosti**: kolo, obtížnost, tvůj rekord, dnešní čas.
- Louka se roztáhne **přes celou šířku stránky**: sloupce podle šířky
  (~46 px buňky na mobilu, ~58 px jinde), řádky podle kola — desktop je
  záměrně těžší (víc lístků). Lupa drží stejnou hustotu na jakékoli ploše.
  Rozměr se pro kolo zafixuje (otočení telefonu nepřeskupí louku).

### Vlastní 404: hledání čtyřlístku (Louka / Lupa) s časomírou
- Místo černé anglické 404 od Next.js je 404 hra v duchu webu, CZ i EN,
  s navigací a patičkou. Server pro každý požadavek náhodně vybere
  **Louku** (mřížka trojlístků, jeden čtyřlístek) nebo **Lupu** (rozmazaná
  louka, ostrá jen pod lupou — myš, prst i šipky).
- Po nalezení: skutečný náhodný čtyřlístek ze sbírky (`/api/random-find`)
  a **další kolo**, každé těžší (`hunt.ts`, s testy): Louka roste až na
  12×10, ztrácí barevné rozlišení, lístky se posouvají a **překrývají**,
  přibývají „podvodníci“ s pupenem; Lupa přidává lístky, zmenšuje lupu a
  víc rozmazává.
- **Časomíra**: stopky kola, čas v hlášce, nejlepší čas a průměr, „Nový
  rekord! 🏆“ — jen pro návštěvu (nic se neukládá ani neposílá).
- Bezpečnost/soukromí: hra běží jen v prohlížeči (seed z crypto), stránka
  nevypisuje nic z adresy (slouží i maskovanému `/admin`), CSP beze změny;
  přístupnost: neutrální popisky buněk, živý region, `prefers-reduced-motion`.

### Bezpečnost: veřejné logy Actions jen s kategoriemi nálezů
- Repo je veřejné, a tak i logy GitHub Actions. *Runtime security* do nich
  psala stav OS a jména čekajících bezpečnostních balíčků — seznam toho,
  co na serveru není opravené. V Actions teď jen kategorie nálezu
  (`os-release`, `apt-security`, …) + odkaz na VPS; `pnpm audit` jen *že*
  ne *co*. Lokálně/na VPS plný výpis beze změny. E-mail o selhání chodí
  dál (běh pořád selže).
- `.gitleaks.toml`: výjimka pro abecedu QR tokenů v `qrToken.ts` — plný
  sken historie (gitleaks v8.28.0) je teď čistý.
- Ukázkové konfigurace: zástupná hodnota místo osobního e-mailu.

### Bezpečnost: maska `/admin` je od skutečné 404 nerozeznatelná
- **Zjištěno:** nginx maska (`@admin_notfound`) vracela cizím IP 120 B HTML
  bez CSP, kdežto skutečná 404 je celá stránka s CSP (~70 kB) → útočník
  poznal, že `/admin` „je jiná“. Do adminu se tím nedostal (allowlist +
  WebAuthn), ale maska neplnila účel. Stejně tak `return 404` u
  loopback-only rout posílal stránku Nginxu.
- **Oprava:** masku vyřizuje appka. Stránky: nginx pošle požadavek
  s `X-Ctyr-Cloak: 1` (u povolených ho maže), middleware ho pošle do 404
  stejnou cestou jako neznámou adresu. API: nginx přepíše na
  `/api/__cloak…` → nový catch-all `api/[...rest]` → holé „Not found“,
  stejné jako pro jakékoli neznámé `/api/…` (dřív to byla HTML stránka,
  která vypisovala cestu). Bloky masky jsou klony napodobované lokace,
  takže sedí i rate limit (jinak by masku prozradila chybějící 429).
- `X-Robots-Tag` / `Cache-Control: private` jen na skutečném `/admin…`,
  ne na `/adminx` apod. (dřív prefix prozrazovaly).
- **Ověřeno** skutečným nginx 1.28 v Dockeru: maska ≡ skutečná 404 až na
  samotnou cestu (stránky i API, GET i POST); povolená IP se do adminu
  dostane i s podvrženou hlavičkou; `deploy/cloak-check.sh` starou masku
  označí 6× ❌, novou 6× ✅.
- Nginx část: `deploy/nginx-cloak-app404.py` (spouští majitel na VPS).

### i18n: jazyk přes `next/root-params` (pryč deprecated `setRequestLocale`)
- next-intl 4.13.5 označil `setRequestLocale` a `requestLocale` za
  zastaralé. Jazyk se teď čte přes `next/root-params` — viditelně se nic
  nemění, jde o kompatibilitu s budoucí verzí knihovny.
- `next/root-params` vidí jen kořenový layout, proto zmizel
  `app/layout.tsx`: kořenem veřejného webu je `[locale]/layout.tsx`,
  `/admin`, `/d` a `/tym` mají každá vlastní český kořen (sdílený
  `RootShell`). Přechod admin ↔ web je teď celé načtení stránky.
- Neznámé adresy drží uvnitř správného kořene catch-all stránky
  (`notFound()`); vypadají jako dřív, jen bez atributu `lang`.
- Vedlejší efekt: `sitemap.xml` je konečně ISR (24 h), jak byl napsaný —
  dřív ho omylem zdynamičtělo čtení hlaviček ve starém `requestLocale`.
  Sync ho po dokončení zahodí, nové nálezy v něm jsou hned.
- Ověřeno proti baseline buildu `main`: stejná tabulka rout (kromě výše
  uvedeného) a shodné odpovědi u 19 z 22 testovaných adres.

### Bezpečnost: `/api/admin/revalidate` odpovídá na chybné ověření 404
- Vracela 401 (špatný token) a 503 (token nenastaven). Pravidlo pro
  `/api/admin/*` (nejsou spolehlivě za nginx maskou) je holá 404 — teď
  platí i tady, s testem. CLI sync 404 v hlášce vysvětlí.

### Provoz: týdenní kontrola runtime rozšířena
- Podrobnosti v neveřejné provozní dokumentaci.

### /admin/import: opravný balíček — sync sám (F3) + pojistky proti duplicitním fotkám (F4)
- **F3:** po potvrzení opravného balíčku se hned spustí plný sync (audit
  `sync.start`, `trigger: "import-find-update"`); po úspěchu obnoví cache
  veřejného webu. Odmítnutý start (už běží jiný sync) oprava přežije —
  soubory i LSP jsou zapsané, karta to řekne žlutě. Jen u opravného
  balíčku; balíčky map a nových nálezů se chovají jako dřív.
- **F4 sync:** víc souborů téhož čísla v `finds/` nebo `crops/` se dřív
  tiše vyřešilo (vyhrál abecedně poslední). Teď každý běh hlásí
  `duplicate_find_id` (který soubor je použit, které ignorovány); vítěz
  se nemění.
- **Oprava:** `reconcileFindLinks` bral u duplicit **první** soubor,
  zbytek syncu **poslední** — přiřazení k lokalitě tak mohlo sledovat
  fotku, kterou web neukazuje. Teď oba berou stejný; originál má před
  ořezem přednost jako dřív.
- **/admin/checks:** nová kontrola „Víc fotek téhož nálezu“ — po řádku
  na každý ignorovaný soubor, s odkazem na jeho detail.
- **Náhled běžného balíčku** (jen text, import beze změny) varuje, když
  jeho nálezy už na serveru jsou (stavy a anonymizaci LSP jen doplní,
  na opravu je opravný balíček), a když je v jedné složce totéž číslo
  víckrát (zapsaly by se oba soubory — tak duplicity vznikají).

### /admin/import: opravný balíček nálezů — F2 zápis
- **Potvrdit opravu** v náhledu (jen u bezchybného balíčku) zapíše opravu.
  Server nejdřív znovu projde všechny kontroly a odmítne, když běží sync
  spuštěný z adminu (sync z terminálu na VPS vidět není — UI to říká).
- Po nálezech vznikne **právě jeden originál a jeden ořez** pod novým
  názvem: **stejné bajty se jen přejmenují** (sync pak WebP
  nepřegeneruje), nové se zapíšou, staré soubory téhož čísla jdou do koše.
  Webový přepis poznámky (cs+en) se smaže, když balíček změní text
  poznámky (R8). **LSP se zapíše poslední**, po rotující záloze a snímku
  do koše.
- **Vše, nebo nic:** každý krok na disku se zaznamená a při chybě se vrátí
  v opačném pořadí (soubory z koše, přepisy poznámek z původního textu).
  Test vynucuje selhání těsně před zápisem LSP a ověřuje, že data skončí
  bit po bitu jako předtím; vypnutý rollback test shodí.
- Opakovaný import téhož balíčku nic nezmění (idempotence, test).
- Pojistka: `removeFindNoteOverrides` u nečitelného souboru přepisů
  **odmítne zapisovat** (dosavadní čtení by ho bralo jako prázdný a zápis
  by všechny přepisy smazal). Názvy z manifestu nesmí obsahovat oddělovač
  cesty (V3), zápis navíc jde přes `safeJoin`.
- Živé LSP se nově čte benevolentně jako u slučování (blok `metadata`
  z exportu desktopu se zahodí), dřív by ho analýza odmítla.
- DB se nemění — oprava se na webu projeví po syncu (F3 ho spustí sám).

### /admin/import: opravný balíček nálezů — F1 analýza
- Nový druh balíčku `"typ": "oprava-nalezu"` z desktopu: oprava dat
  nálezů, které už jsou na webu (stav, poznámka, anonymizace, mapa, fotky).
  Smlouva formátu je společná s desktopem (`docs/WEB_aktualizace_nalezu.md`
  v repu desktopové aplikace, revize 2, schválená 2026-10-28).
- **F1 = jen analýza, nic nezapisuje:** validace V1–V10 (nález na webu
  existuje, názvy a čísla sedí, v ZIPu přesně soubory z manifestu, sha1
  sedí na bajty, výřez LSP mluví jen o nálezech z manifestu, lokace = číslo
  mapy z názvu a mapa na webu existuje, ANO v názvu ⇔ ANONYMIZOVANE, NE na
  anonymizované mapě = chyba, žádný GIGANT ani neznámý stav). Náhled po
  nálezech: stavy / poznámka / anonymizace / mapa PŘED → PO, fotky beze
  změny vs. nové (sha1 proti `find_images`), ohlášení smazání webového
  přepisu poznámky (R8). Jediná chyba = nic se nepoužije.
- Výřez LSP je **plná pravda** pro uvedené nálezy: sloučení
  (`applyFindUpdateToLsp`) je u nich náhrada, ne doplnění; klíč `stavy`,
  který výřez nenese (GIGANT, webový), zůstává. Nedotčené řádky LSP si
  drží přesné formátování. Spočítá se už v analýze, F2 ho jen zapíše.
- **Pojistka:** commit opravný balíček zatím výslovně odmítne — jinak by
  propadl do klasického importu, který by soubory přepsal a LSP jen
  doplnil. Rozpoznání jde jako první, protože manifest s `typ`, který mapový
  import nezná, by jinak vzal za balíček map (test to drží).
- Testy: `findUpdatePackage.test.ts` (32), `findUpdateImport.test.ts` (7,
  skutečný ZIP + dočasný DATA_DIR). Ověřeno i tím, že vypnutí pravidla V7b
  test shodí.

### Dokumentace: opravené tři nepřesnosti o datech nálezů
- **Formát názvů souborů:** docs tvrdily, že se na disku `+` i diakritika
  přepisují na `_` a parser oddělovače „rekonstruuje". Neplatí: názvy `+`
  i diakritiku zachovávají, parser je `split('+')` a plně transliterovaný
  název odmítne. Opraveno v `filename-convention.md` (A, B, C),
  `sync-workflow.md`, `data-schema.md` (`code_transliterated`) a `CLAUDE.md`.
- **Zdroj lokace nálezu:** přiřazení find→lokalita určuje číslo mapy v názvu
  souboru, **ne** JSON `lokace` (ta slouží jen kontrolám). Opraveno
  v `filename-convention.md` (D, E), `data-schema.md`, `CLAUDE.md` a komentáři
  v hlavičce `scripts/sync.ts`. Upřesněna i anonymizace: NEBO ze tří zdrojů,
  JSON ji umí jen zapnout.
- **Admin a sbírkové tabulky:** `admin-overview.md` tvrdil, že admin do
  `finds`/`find_images` nikdy nepíše. Tři výjimky (přeřezání výřezu, smazání
  výřezů = celých fotek, kód pro odemčení) jsou teď vyjmenované.

### Závislosti: next 16.4.3 + patch/minor bumpy
- **next / eslint-config-next 16.4.2 → 16.4.3** — jen backportované
  opravy (mj. Google font URL bez přípony, OpenTelemetry trasy); žádné
  změny API. **dotenv 18.0.9**, **vite 8.3.5**, **postcss 8.5.32**,
  **lucide-react 1.62** (jen nové ikony). Nahrazuje Dependabot #50.
  lucide 1.63 zatím blokuje `minimumReleaseAge`.

### Server: komprese odpovědí (nginx drop-in)
- Produkční nginx komprimoval **jen HTML**: v `nginx.conf` je `gzip on;`,
  ale `gzip_types` zakomentované, a blok ze šablony se do živého vhostu
  nikdy nedostal. JSON z `/api` a SVG mapy kontinentů tak šly ven
  nekomprimované (Asie 342 KB místo ~120 KB).
- Nový `deploy/nginx-gzip.conf` → `/etc/nginx/conf.d/` (úroveň `http {}`):
  `gzip_vary`, `gzip_proxied any`, `gzip_comp_level 6`, `gzip_min_length`,
  `gzip_types` vč. JSON, JS, SVG. Nesahá na vhost ani distribuční config.
  **Vyžaduje ruční nasazení na VPS** (příkaz v `docs/deployment.md`,
  „Komprese").

### Závislosti: dompurify 3.4.17, fast-uri 3.1.9 (tranzitivní), lucide-react 1.61
- **dompurify 3.4.16 → 3.4.17** (přes jsPDF v adminových QR exportech):
  GHSA-cg2g-xh64-v4q7 (critical, `SAFE_FOR_TEMPLATES` + shadow root),
  GHSA-mrv2-3pqr-j5jr (high, `IN_PLACE` hook), GHSA-c6gr-qvv4-5v3f (low).
  Reálná expozice nulová — jsPDF volá DOMPurify jen v `.html()`, kterou
  nepoužíváme — ale oprava je zvednutí jedné spodní hranice.
- **fast-uri 3.1.8 → 3.1.9** (přes vývojové nástroje Prismy, ne runtime webu):
  čtyři hlášení o spoofingu schématu/hostu a normalizaci cest.
- Obojí jako zvednuté spodní hranice v `pnpm-workspace.yaml` → `overrides`;
  dependabot tranzitivní balíčky sám nebumpuje. `pnpm audit`: čisto.
- **lucide-react 1.61** (místo 1.60 z dependabot #49): jen nové ikony.
- Lint (64 warningů, 0 chyb — beze změny), typecheck, 535 testů, build OK.

### /statistiky: mapy kontinentů jemně, rozdělení Evropa–Asie, 3 nové kontinenty
- **Záložky:** Svět · Evropa · Asie · Afrika · **S. Amerika · J. Amerika ·
  Austrálie a Oceánie** · ČR · USA.
- **Jemné hranice:** kontinenty kreslí 50m data místo hrubých 110m, s
  projekcí vystředěnou na poledník kontinentu (světová projekce se středem
  na nultém poledníku tvary Asie a Amerik zkosila). Body bližší než ~1 px se
  zahazují (oko je nerozliší) a souřadnice jsou zaokrouhlené na 0,1, takže
  přesnost zůstane tam, kde je vidět, ale bez zbytečné váhy. Obrys je
  tenčí, se zaoblenými spoji.
- **Donačítání:** mapy kontinentů nejsou v HTML stránky. Endpoint
  `GET /api/stats/continent-map/<kontinent>?locale=` (validovaný proti
  6 kontinentům × 2 jazykům) vrátí SVG; záložka si ho stáhne při prvním
  kliknutí (už při najetí myší) a pak drží. Bez HTTP `max-age`, jen ETag →
  304: po syncu jsou počty hned čerstvé (bere z `getStatsGeo`, které sync
  revaliduje). Geometrie se počítá jednou na kontinent a drží v paměti
  (první render < 80 ms, další < 1 ms). Po gzipu 32–120 KB na kontinent.
- **Rozdělení Evropa–Asie:** Rusko, Kazachstán, Turecko, Gruzie
  a Ázerbájdžán se na obou mapách kreslí jen na „své" straně konvenční
  čáry Ural → řeka Ural → Kaspik → hřeben Kavkazu → Bospor/Dardanely
  (SVG ořez při kreslení; data i počty zůstávají za celý stát). Obrys
  Evropy se uzavírá podél Uralu, Asie už nemá evropské Rusko. Test drží,
  na které straně leží známá města (Moskva, Samara, Groznyj, Derbent,
  evropský Istanbul vs. Jekatěrinburg, Aktobe, Tbilisi, Baku, Kadıköy,
  Çanakkale).
- **Obrys z topologie** (`topojson.mesh`) místo sloučení polygonů: jen
  hrany s členem na jedné straně (nebo pobřeží člena), takže vnitřní
  hranice nikdy nezesílí do obrysu. Rozdělené státy se v SVG zapisují
  jednou (`<defs>` + `<use>`) — Rusko v 50m je nejtěžší tvar na mapě.
- **Příslušnost** (`src/lib/continents.ts`) pokrývá všech 241 prvků 50m
  dat: mimo zůstávají jen Antarktida a tři antarktická/oceánská území
  (test). Kypr nově jen v Evropě, Arménie jen v Asii (leží celá jižně od
  hřebene Kavkazu). Francouzská Guyana je v datech součástí Francie, proto je
  na mapě J. Ameriky ztlumená.
- Barevná škála zůstává globální (stejná jako u Světa), aby si stát
  při přepnutí záložky zachoval odstín.
- Světová mapa (`WorldChoroplethMap`) je zpět jen světová; kontinentální
  logika žije v `src/lib/continentMap.ts`. Testy: `continents.test.ts`,
  `continentMap.test.ts` (535 celkem), typecheck, lint (64 = beze změny).

### /statistiky: Asie už není dole useknutá
- Okno Asie končilo na 2° s. š., takže Indonésie (do −10,4°) a Timor byly
  useknuté. Nové okno −12° až 78° s. š., 25° až 160° v. d. (Kamčatka),
  rámeček 980 × 686 podle skutečného poměru stran promítnutého okna.

### /statistiky: jednotná barva akčních tlačítek
- Vedle zeleného „Ukázat N 🍀 →" / „Otevřít 🍀" seděla šedá „Detail
  lokality" a „Na mapě" (text i ikona). Na zbytku webu (domů, Top lokality,
  řádky lokalit, panel na mapě) mají tyhle čipy všude `text-brand-700`;
  na `/statistiky` byly dvě odchylky se šedou `text-gray-600`: `CHIP`
  v `highlight-cards.tsx` (nejvýše položená lokalita, první/poslední
  a nejvzdálenější nález) a „Na mapě" v dlaždicích odchylek. Obě sjednocené;
  `CHIP_PRIMARY` zrušen (po sjednocení byl totožný s `CHIP`) a barva
  `DEVIATION_BTN` je teď přímo v konstantě místo přepisů u odkazů.
- Na přání sjednocena i patička „Na mapě" pod dlaždicemi v sekci
  Jubilejní (byla trvale šedá `text-gray-500`, zelená jen při najetí).

### /statistiky: kontinent na mapě zvýrazněný obrysem, sousedé ztlumení
- Záložky Evropa / Asie / Afrika byly jen výřez světové mapy, takže stát
  na okraji, který do kontinentu nepatří, vypadal stejně jako člen. Teď:
  **státy mimo kontinent** jsou ploché bledé (bez barvy podle nálezů, bez
  tooltipu), **členové** normálně a kolem celého kontinentu vede **výrazný
  tmavě zelený obrys** — hranice členů sloučené přes `topojson.merge`
  (vnitřní hranice se rozpustí), takže je to jedna linka kolem kontinentu.
- Příslušnost v `src/lib/continents.ts`: sady podle alpha-2 kódu, jak ho
  vrací `alpha2FromNumeric` — u sedmi zemí je to **historický kód** (FX
  Francie, SU Rusko, YU Srbsko, UK, HV Burkina Faso, DY Benin, TP Timor),
  ne dnešní ISO. Tři prvky bez ISO (Kosovo, Severní Kypr, Somaliland) mají
  v datech všechny `id = ""`, proto se zařazují podle názvu. Transkontinentální
  Rusko, Turecko, Kypr, Gruzie, Arménie a Ázerbájdžán jsou v Evropě i Asii;
  Egypt schválně jen v Africe (jinak by na Asii vtáhl Afriku od západu),
  Grónsko nikam (Severní Amerika).
- Opraven i latentní duplicitní React klíč: ty tři prvky s prázdným `id`
  sdílely `key=""`; klíč je teď `id || name || index`.
- `continents.test.ts` (6): členové, transkontinentální, historické kódy,
  bezkódové podle názvu, sousedé venku, obrys je MultiPolygon a cachuje se.
  Typecheck, lint (64 = beze změny), 506 testů zelené; vizuálně ověřeno.

### /statistiky „Podle států a měst": mapy kontinentů + USA po státech
- Přepínač mapy rozšířen ze dvou na **šest záložek** v pořadí **Svět ·
  Evropa · Asie · Afrika · ČR · USA** (`GeoMapToggle` zobecněn z pevné
  dvojice na pole záložek; pořadí a popisky řídí stránka).
- **Evropa / Asie / Afrika** = stejný formát jako Svět (choropleth po
  zemích), jen `WorldChoroplethMap` dostal volitelný `focus`: projekce se
  `fitSize` nafituje na okno kontinentu a `clipExtent` ořízne na rámeček.
  **Znovupoužívají `byCountry`** — žádná nová data ani resolver. Okraje
  sousedních zemí zůstávají vidět jako v atlasu.
- **USA po státech** = analogie ČR dle krajů: nová `UsStatesChoroplethMap`
  (projekce `geoAlbersUsa` s insety Aljašky a Havaje, 50 států + DC, čísla
  v centroidech) + GPS→stát resolver `usStateFromCoords`
  (`src/lib/us-states.ts`, zrcadlí `cz-regions.ts`). Data jsou **bundlovaný
  statický GeoJSON** `src/lib/data/us-states.json` (z `us-atlas`, veřejná
  doména, zaokrouhleno na ~11 m, jen server) — **ne nová závislost**,
  přesně jako `cz-kraje.json`; `us-atlas` by jinak do stromu přitáhl
  desítky balíčků včetně zastaralých. `package.json`/lock beze změny.
  Agregace `byState` v `buildGeoBreakdowns` je **gated na zemi = USA**
  (`country.code === "840"`), takže ray-cast přes 50 států neběží pro
  český bod. Zatím prázdná (žádný americký nález) — mapa se **sama
  zaplní**, až nějaký přibude.
- **Gotcha, který kousal:** d3-geo čte lat/lng obdélník podle vinutí, a
  jako Polygon ho bral jako „celý svět *mimo* obdélník" → `fitSize`
  oddálil na celý svět. Fit proto jde přes **MultiPoint** navzorkovaných
  bodů hrany (body nemají vinutí), ne přes Polygon.
- Pojistka: `us-states.test.ts` (8) ověřuje resolver (DC/CA/NY/HI/AK →
  správný stát, ČR i oceán → null) a že dataset má 50 + DC bez teritorií.
  Typecheck, lint (64 varování = beze změny), 500 testů, build zelené.
  Ověřeno i vizuálně (rámování kontinentů, insety AK/HI).

### /admin/qr: volitelně průhledné pozadí u stahovaných PNG
- Nový přepínač **„Průhledné pozadí PNG"** u stahování ve **všech čtyřech
  záložkách** (nálezy — jednotlivě i hromadný ZIP; stránky — generátor
  i evidence; CaSQB — po vytvoření i uložené; darování — přední strany
  kartiček v tiskovém archu, pro barevný papír). Vždy vypnuto při otevření,
  nikam se neukládá (per stažení).
- Mechanismus je **jeden a klientský**: `stripBackgroundRect` v
  `qr-download.ts` smaže z SVG úplně první `<rect x="0" y="0" …>` — pozadí,
  které oba renderery (`qr.ts` → `theme.bg`, `casqbQr.ts` → `style.bg`)
  kreslí jako první. Nic jiného v SVG nezačíná na počátku (moduly, oči,
  finder, panel i otvor loga mají nenulový posun), takže se odstraní jen
  pozadí a kód zůstane; `svgToPngBlob` canvas nepředvyplňuje, takže alfa
  projde. Žádné volání serveru navíc, SVG a vektorové PDF beze změny.
- **Jen pro světlé kódy** — tmavý motiv (světlé moduly) na světlém podkladu
  nenaskenuje; přepínač to u sebe píše. U „panelu" zůstává tónovaný panel,
  zprůhlední jen přesah kolem.
- Pojistka: `qr-download.test.ts` ověřuje strip proti **reálnému výstupu
  obou rendererů** (změna tvaru pozadí spadne v testu, ne u uživatele).
  Typecheck, lint (64 varování = beze změny), build i 492 testů zelené.

### Závislosti: Next 16.4.2 (kritické bezpečnostní opravy), Prisma 7.10.1, React 19.3.1
- Dependabot #46 (skupina 16 balíčků; nahradil zavřený #45) — vzato jako
  jeden commit na `main`, #47 (vite 8.3.3) je podmnožina.
- **Next 16.3.8 → 16.4.2 je bezpečnostní update (16.4.1):** dvě kritické
  RCE — v `use cache` funkcích vracejících typed arrays a v Image
  Optimization API při SVG — a DoS přes Server Actions. Přímá expozice
  je malá (`use cache` nepoužíváme, `dangerouslyAllowSVG` není zapnuté),
  ale Server Actions používáme v 60 souborech, i veřejně; spěchalo to. 16.4.0 samotná: Cache
  Components zůstávají opt-in, `middleware.ts` dál funguje, kratší názvy
  CSS Modules (nemáme), export mangling v Turbopacku. Build, lint,
  typecheck, 486 testů beze změny (64 warningů = stejný stav jako před).
- **Prisma 7.10.1**: oprava vnořeného `$transaction`, který přepisoval
  předaný options objekt (další nesouvisející transakce pak mohla spadnout
  na P2028 nebo běžet jako savepoint v cizí transakci); Migrate odmítne
  shadow DB shodnou s hlavní (P3025). Tranzitivní bezpečnostní bumpy
  (mysql2, fast-uri, source-map-js) — proto je `fast-uri`/`source-map-js`
  override z 4ff5a7e zbytečný, ale neškodí.
- **React 19.3.1**: jen vylepšený RSC transport protokol.
- **zod 4.6.7**: 4.6.6 je první vydání po incidentu z 21. 9. 2026
  (kompromitovaný git credential, 6 škodlivých commitů na `main`,
  tentýž den vráceno; **na npm se nikdy nic nedostalo**, provenance
  4.6.6 odkazuje na čistý commit).
- Dál: lucide-react 1.58 (jen nové ikony, nic odstraněno), react-easy-crop
  6.2.4 (obnova „cover" ořezu při prvním načtení), dotenv 18.0.8, postcss,
  vite 8.3.4, vitest 5.0.5, @types/*.
- Hned nato dependabot #48: lucide-react 1.59 (upravená ikona chess-queen,
  nic odstraněno), postcss 8.5.31 (source mapy u escapování `</style>`).

### /statistiky po syncu: zastaralá data (PM2 cluster + nesdílená cache)
- Po syncu `/statistiky` ukazovala „něco čerstvé, většina ne" i hodinu poté.
  Příčina **nebyl** chybějící `REVALIDATE_TOKEN` (ten byl nastavený) — app
  běžela ve **2 cluster workerech bez sdíleného cacheHandleru**, takže ping
  `revalidateTag("stats")` trefil jen jeden worker; druhý držel stará čísla
  (`unstable_cache`, 6 h) a prohlížeč se ho přes keep-alive držel. Potvrzeno
  tím, že to srovnal až `pm2 reload` (restart obou). Gotcha 33.
- **Oprava:** `deploy/ecosystem.config.cjs` → `instances: 1`. Cache je tím
  koherentní, ping po syncu vždy trefí „ten" worker a data jsou hned aktuální.
  (Chceš-li zpět víc workerů, nejdřív sdílený cacheHandler přes Redis.)
  ⚠️ Na VPS se to nenasadí samo přes `pm2 reload` — viz postup v odpovědi /
  README: `pm2 scale ctyrlistkoteka 1 && pm2 save`.
- **Zpevnění:** `sync.ts` teď na konci **nahlas** (stderr banner) oznámí, když
  revalidace přeskočila/selhala — dřív jen zahrabaný `warn`. (Nechytne ale
  „doletělo jen na jeden worker", proto ta jedna instance.) A `revalidate.ts`
  revaliduje lokalizované routy správným tvarem `/[locale]/…, "page"` jako
  admin akce (není to příčina téhle potíže — stránky jsou dynamické —, ale je
  to správně, kdyby se někdy vrátily na ISR).

### Závislosti: Next 16.3.8 (bezpečnostní opravy), sharp 0.35.5
- Dependabot #42 (skupina 13 balíčků; nahradil zavřený #41) a #43
  (dompurify).
- **Next 16.3.5 → 16.3.8 je bezpečnostní update:** RCE v `next/og`
  `ImageResponse` (GHSA-vcvr-r3jv-pc5j; používá ho naše `/og`), SSRF v Image
  Optimization (`next/image` máme v 7 souborech) a několik cache poisoning /
  únikových chyb v SSG/ISR a `use cache`. Žádná změna API.
- **sharp 0.35.4 → 0.35.5**: v typech odstranili neexistující pojmenovaný
  export. Ověřeno, že `require("sharp")` je pořád volatelné (gotcha 12)
  a že `default` z ESM importu funguje. Převod do WebP projde.
- **eslint-plugin-security 4.2** přidal pravidlo `detect-invisible-characters`.
  Výstup lintu je i tak totožný s předchozím stavem (64 warningů, 0 chyb).
- **dompurify 3.4.16** (tranzitivní) — hardening proti obcházení sanitizace
  a DOM clobberingu.
- Dál: lucide-react 1.50, next-intl 4.14.9, dotenv 18.0.5 (`dotenv/config`
  je zase ve výchozím stavu potichu), @simplewebauthn/server 14.0.3, vite,
  vitest, tsx, @types/node, sonarjs — samé opravy.

## 2026-09

### Provoz: oprava off-site záloh
- Podrobnosti v neveřejné provozní dokumentaci.

### Závislosti: React 19.3, Next 16.3.5, zod 4.6, dotenv 18
- Zbylé dva Dependabot PR (#37 skupina 13 balíčků, #39 dotenv). Žádné CVE,
  žádná změna chování v našem kódu.
- **React 19.3 + Next 16.3.5 + next-intl 4.14.5**: samé opravy a přírůstky
  (`<ViewTransition>`, Fragment refs; next-intl opravuje cookie base path
  a `$` v hodnotách route parametrů). Nic odstraněného.
- **zod 4.5.4 → 4.6.5** řeší OOM regresi z 4.5 u rekurzivních schémat.
  `z.properties()` jako samostatné schéma přišlo v 4.6.0 a v 4.6.3 zase
  zmizelo — nepoužíváme ho, takže se nás ta houpačka netýká.
- **dotenv 17 → 18**: changelog říká „Remove preloading“, ale to se týká
  jen `-r dotenv/config` s `dotenv_config_*` přepínači. Export
  `dotenv/config` (náš `prisma.config.ts` a sedm skriptů) zůstal a byl
  ověřen — hláška o injektáži jde nově do stderr, ne stdout.
- **sonarjs 4.2.1** přestal hlásit `no-hardcoded-passwords` u dev fallbacku
  v `session.ts`, takže tamní `eslint-disable` komentář šel pryč jako mrtvý.

### Závislosti: iron-session 9, SimpleWebAuthn 14, Vitest 5, pnpm/action-setup 6.1
- Pět Dependabot PR (#30, #32–#35) vzato najednou. Všechny tři majory
  mají jediný společný breaking change — **Node ≥ 22.13** — a VPS běží na
  v24.18, takže runtime beze změny.
- **iron-session 8 → 9**: `AdminSessionData` má jen primitiva a volitelná
  pole, `logout` po `destroy()` nezapisuje, cookies v8↔v9 se čtou navzájem
  → nikdo se neodhlásí. Balíček je ESM-only.
- **@simplewebauthn/server 13 → 14**: `transports` je nově `string[]`,
  takže zmizely casty na `AuthenticatorTransportFuture` (typ už není
  exportovaný — jediná věc, kterou bump rozbil). Server nově preferuje
  ML-DSA-44 při registraci, existující ES256 passkeys to nemění.
- **Vitest 4 → 5**: 41 souborů / 485 testů beze změny. Konfigurace je teď
  `vitest.config.mts` s `import.meta.dirname` — Vite hlásil ESM syntaxi
  v CJS souboru a plánuje to přestat načítat.
- **brace-expansion 5.0.9** přes override: `pnpm audit` hlásil dvě high
  DoS (GHSA-rgw5-rvv9-x895) jen přes `eslint-plugin-sonarjs → minimatch`,
  tj. lint, ne runtime. Dependabot na tranzitivní balíček PR nezakládá.
  Audit je čistý.

### Odkazy z QR a přesměrování už nevedou přes http
- Při ověřování brány vyšlo najevo, že `/go/<token>` posílal návštěvníka na
  **`http://`** — na VPS je `NEXT_PUBLIC_SITE_URL` bez TLS a tři místa tu
  proměnnou četla přímo. Nginx sice hned přesměruje na https, ale je to skok
  navíc a okamžik bez TLS. Nejhorší z toho: **QR kódy na stránky kódovaly
  `http://ctyrlistkoteka.cz/go/<token>`** — a to se tiskne.
- Všechna čtyři místa (`/go/<token>`, `/n/<id>`, generátor QR stránek a
  výchozí adresa CaSQB) teď jdou přes `printableSiteUrl()`, který https
  vynucuje všude mimo localhost — helper, co přesně pro tohle existoval,
  jen se na tahle místa nedostal. **QR nálezů ani kartičky do světa
  postižené nebyly**, ty ho používaly od začátku.
- Už vytištěné kódy fungují dál (nginx je přesměruje); nové nesou https.

### CaSQB brána `qr.casqb.org` — spuštěna
- Nasazeno a ověřeno z obou konců: admin ukazuje `qr.casqb.org/<token>`,
  telefon po naskenování zobrazí doménu CaSQB a skončí na cíli. Zvenku
  změřeno: token → 302, kořen i ostatní cesty 404, `:80` → 301, certifikát
  do 21. 12. 2026 s automatickou obnovou, HSTS, funkční po IPv4 i IPv6.
- Kratší adresa zmenšila kód z **37 × 37 na 33 × 33 modulů** — při stejné
  velikosti tisku jsou body o pětinu větší, takže se čte z větší dálky.

### CaSQB brána `qr.casqb.org`: šablona otestovaná proti nginx 1.28
- DNS je hotové (`qr` CNAME → ctyrlistkoteka.cz → 51.68.123.44). Šablona
  `deploy/nginx-casqb-go.conf.template` prošla testem v kontejneru se
  stejnou řadou nginx jako na VPS: `/abc123` dorazí na backend jako
  `/go/abc123`, jiné délky tokenu i `/wp-admin` vrací 404, `:80` přesměruje
  na https, hlavičky sedí a ACME challenge se obslouží.
- Opraveno `listen 443 ssl http2` → `listen 443 ssl` + `http2 on`; ve staré
  formě nginx 1.28 hlásil dvě varování při `nginx -t`.
- **HSTS** (`max-age=31536000; includeSubDomains`) stejně jako hlavní web —
  dědí se jen směrem dolů, takže na casqb.org ani jiné subdomény CaSQB
  nesahá; posílá se výhradně přes https (ověřeno, na :80 hlavička není).
  Změřeno i to, co platí bez volitelných certbotích parametrů: nginx 1.28
  odmítá TLS 1.0 i 1.1 a nabízí jen 1.2 a 1.3.
- Postup v hlavičce souboru přepsán na **dvoufázový** a opraven: tvrzení, že
  ACME pro nové jméno obslouží hlavní `:80` blok, bylo **chybné** — ostrý
  config přesměrovává na https i `/.well-known/acme-challenge/`, takže první
  pokus o certifikát skončil `unauthorized` (404). Správně: nejdřív nasadit
  jen `:80` blok nového jména, pak `certonly --webroot`, teprve pak blok s
  `listen 443 ssl`. Gotcha 31; ověřeno i to, že Let's Encrypt validuje přes
  IPv6 (CNAME dědí AAAA), takže `listen [::]` je podmínka, ne ozdoba.
- Certbotí `options-ssl-nginx.conf` i `ssl-dhparams.pem` na VPS existují →
  v šabloně odkomentované.

### Patička: kratší odznak AbuseIPDB
- „Počet IP reportováno: 10 140“ → **„IP: 10 140“** (anglicky „IPs: …“).
  Delší text posílal počítadlo návštěv na druhý řádek i na širokém monitoru;
  vysvětlení zůstává v tooltipu.

### pnpm: přepisy do `pnpm-workspace.yaml` a 24h karence nových verzí
- Všechny běhy „Dependabot Updates“ padaly. Příčina v logu: Dependabot ověřuje
  zámek proti **24h karenci** nových verzí a dnešní přepis `mysql2` přitáhl
  `sql-escaper@1.5.2` vydaný týž den v noci — celý zámek pak odmítl. Karence
  je teď stejná i lokálně (`minimumReleaseAge: 1440`), pnpm vzal 1.5.1 a
  do zámku už nic mladšího než den nevleze.
- Zároveň stejný log říká, že novější pnpm 10 už **nečte `package.json#pnpm`**
  — to je kořen týden staré příhody se zámkem bez `overrides` (gotcha 28).
  Přepisy jsou proto v `pnpm-workspace.yaml`, kde je čte každá verze.
  Zámek se nezměnil jinak než v té jedné verzi. Gotcha 30.

### CaSQB: čitelnost soudí čtečka, riskantní kombinace jdou uložit, nastavení se pamatuje
- Majitel chtěl tmavé tečky s červenými zornicemi na Quality Blue a formulář
  to odmítal kvůli 2,5 : 1 u zornice. Změřeno: poměr kontrastu čtení
  nepředpovídá — ta červená sedí přesně na prahu šedi dekodéru (`jsqr` ji
  přečte ve 3 ze 4 velikostí), zatímco šedá zornice 3,4 : 1 na bílé nepřečte
  vůbec. Proto teď **každý náhled projde skutečnou čtečkou** ve čtyřech
  velikostech: nepřečtené nikde se neuloží, přečtené jen někde jde uložit
  tlačítkem *Vytvořit i tak* s jasným varováním a výzvou vyzkoušet na
  telefonu. Tvrdě se blokují jen moduly a rámečky očí pod 3 : 1.
- **Poslední nastavení** (cíl + styl) se ukládá na serveru do `qr-prefs.json`
  a formulář jím po obnovení začíná; popisek se maže, ostatní zůstává.
- `jsqr` se tím stává běžnou závislostí (dřív jen v testech).

### CaSQB: co telefon ukáže po naskenování je nastavitelné
- Telefon ve štítku ukazuje **zakódovanou doménu**, ne cíl — přesměrování
  dopředu nesleduje žádný, je to ochrana proti phishingu. Aby štítek říkal
  casqb.org, musí být v kódu doména CaSQB, která na naše `/go/<token>`
  skočí. Nová proměnná `CASQB_QR_BASE_URL` (výchozí = náš `/go`) říká, co
  nové kódy kódují; admin i statistiky ukazují tu skutečnou adresu.
  Vytištěné kódy fungují dál, `/go/<token>` u nás nikdy nepřestane platit.
- K tomu vzor `deploy/nginx-casqb-go.conf.template` pro variantu
  „subdoména `qr.casqb.org` namířená na VPS“: obsluhuje jen `/<token>`,
  proxyuje na `/go/<token>`, jinak 404; postup (DNS → nginx → certbot →
  .env) je v hlavičce souboru.

### Bezpečnostní přepisy: js-yaml a mysql2
- Zavřena tři hlášení Dependabotu, obě tranzitivní: **js-yaml** (přes
  ESLint, jen vývoj — přepis posunut na 4.3.2) a **mysql2** (vysoké +
  střední; Prisma ho nese napevno 3.15.3 jako MySQL driver, který se
  s Postgresem nikdy nenačte — přepis na ^3.24.4). Ověřeno: `prisma
  validate` i `generate` projdou, lint a testy beze změny.

### /admin/qr: záložka CaSQB — QR kódy na libovolnou adresu ve firemních barvách
- Čtvrtá záložka pro **Czech and Slovak Quality Board**: kód míří na
  libovolnou https adresu (typicky casqb.org), ale kóduje `/go/<token>` — jen
  tak jde naskenování spočítat — a teprve redirect pošle dál s
  `utm_source=qr&utm_medium=casqb&utm_campaign=<popisek>`. Adresa i vzhled se
  dají kdykoli změnit **bez přetisku**, token zůstává. V panelu je návod, kde
  to v GA4 / Plausible / Matomo najít.
- **Vzhled podle design manuálu** (casqb.visualbook.pro): barvy z palety
  1 : 1, tvar modulů (čtverec, zaoblený, tečky, plynulý), tvar očí, a
  uprostřed **oficiální logo** — symbol Q nebo základní logo jako vektor
  zkopírovaný ze stažených SVG, nikdy překreslený ani přebarvený (červené na
  světlém, bílé na tmavém — dvě varianty, které manuál vydává). Otvor v kódu
  se počítá z ochranné zóny manuálu (25 % u symbolu, 40 % u loga) a export do
  PDF odmítne šířku, při které by logo kleslo pod 5 mm. Vlastní obrázek jde
  nahrát (SVG/PNG); na serveru se vždy přerastruje na PNG, takže do
  stahovatelného SVG nic spustitelného nevleze.
- **Čitelnost se hlídá, ne doufá**: kontrast pod 3 : 1 se neuloží, korekce
  chyb je vždy H a testy každou předvolbu i každý tvar dekódují (`jsqr`), na
  velkém obrázku i na třech pixelech na modul. Quality Blue je proto jen
  pozadí — na bílé má 1,5 : 1.
- **Export**: SVG, PNG 2048 px, **vektorové PDF** se stránkou přesně na kód
  (`svg2pdf.js`, křivky místo obrázku — tiskárna dostane artwork) a rastrový
  A4 arch jako u ostatních kódů.
- **Statistiky** z pouhého času skenu: celkem, horizont 7/30/90/365 dní,
  skeny po dnech, denní doba, den v týdnu, nejsilnější den, CSV. Nic
  jiného se neukládá — žádná IP, zařízení ani jazyk, a proto ani „unikátní
  návštěvníci“: bez otisku zařízení se nepoznají a otisk je osobní údaj.
- **Vyřazený kód dál přesměrovává** (vizitka na stole žije i za rok), jen se
  nepočítá mezi aktivní; skeny po vyřazení se ukazují zvlášť. Vynulování maže
  log skenů, smazání i kód.
- Kódy stránek a CaSQB sdílí tabulku `qr_codes` (`kind`, `target_url`,
  `style`) i generátor tokenů (`lib/admin/qrToken.ts`, dřív dvakrát
  opsaný). CaSQB tokeny mají 6 znaků — o jednu verzi QR menší, což se na
  vizitce pozná.

### Bezpečnostní aktualizace závislostí
- **Next 16.3.2 → 16.3.4** zavírá dvě hlášení o neautentizovaném RCE:
  [GHSA-p293-qw3h-jr36](https://github.com/vercel/next.js/security/advisories/GHSA-p293-qw3h-jr36)
  (jen hosti na Windows — nás se netýká, VPS je Ubuntu) a
  [GHSA-2xp9-vwfh-vxw4](https://github.com/vercel/next.js/security/advisories/GHSA-2xp9-vwfh-vxw4)
  (Image Optimization API při AVIF vstupu). To druhé se týkat mohlo:
  `next.config.ts` nemá blok `images`, takže `/_next/image` běží na výchozím
  nastavení a je veřejně dostupné. Sbírka sama servíruje hotové WebP přes Nginx,
  takže stojí za samostatnou úvahu, jestli ten endpoint vůbec potřebujeme mít
  otevřený — to je ale úkol na jindy, ne součást bumpu.

### Údržba závislostí
- Bump skupiny `minor-and-patch` (12 balíčků). Kromě Nextu výše: **Prisma 7.10.0**
  (v rámci v7, beze změny enginu — novinka `@prisma/prisma7` je jen kompatibilní
  obal pro souběh s Prisma 8 a k ničemu nás nenutí; opravy jsou v mapování
  PG chyb, deadlock → P2034), **sharp 0.35.4** (libvips 8.18.6, meze u resize
  a composite), **zod 4.5.4**, **next-intl 4.14.2**, `postcss` 8.5.28,
  `tsx` 4.23.13 a `@types/react-dom` 19.2.7.
- Dvě věci, které typecheck nechytí, a proto stály za ruční kontrolu:
  - **lucide-react 1.33 → 1.41** odebral ikonu `trash` ve prospěch `trash-2`.
    V repu se používá výhradně `Trash2`, takže bez dopadu.
  - Tentýž release **překreslil ikonu `leaf`**. Ta je v `theme-toggle.tsx` ikonou
    motivu „Čtyřlístkové“, tedy prvek viditelný v hlavičce každé stránky.
    Vzhled se změnil; ponecháno vědomě, ne omylem.
  - **next-intl 4.14** má breaking poznámku k `useExtracted` a formátu `po` —
    `useExtracted` se v repu nikde nepoužívá.
- `sharp` se drží vzoru `as typeof import("sharp").default` (gotcha #12), patch
  s tím nehnul.

### Bump přišel se zámkem bez `overrides` a shodil deploy
- Dependabot vygeneroval `pnpm-lock.yaml` **úplně bez sekce `overrides:`**,
  zatímco `package.json` jich deklaruje sedm (ty z tranzitivních hlášení
  zavřených v srpnu). `pnpm install --frozen-lockfile` tuhle kombinaci odmítá
  s `ERR_PNPM_LOCKFILE_CONFIG_MISMATCH`, a protože `--frozen-lockfile` používá
  jak CI job, tak krok na VPS, **deploy spadl hned v prvním jobu** a na server
  se nedostalo nic. Produkce mezitím běžela dál na starém kódu.
- Zámek přegenerován přes `pnpm install --no-frozen-lockfile`; `overrides:` je
  zpátky a **žádná verze balíčku se přitom nehnula** (diff 129/125 řádků).
- Poučení: u skupinových bumpů typu „across 1 directory“ se vyplatí kouknout,
  jestli zámek pořád nese `overrides:` — zelené SonarCloud ani gitleaks tenhle
  druh rozpadu nezachytí, protože se láme až na `--frozen-lockfile`.

## 2026-08

### /mapa: ztlumené nálezy se přestaly sčítat do plné barvy
- Když je zvolená lokalita, ostatní nálezy se ztlumí — jenže krytí 20 % platilo
  na **každou ikonu zvlášť** a překryvy se skládaly. Dvanáct ztlumených ikon na
  jednom místě vydalo 93 %, což se od plné ikony okem nepozná. V poli u Ratiboře
  to nebyl kraj: z 16 646 ztlumených nálezů ve výřezu jich **11 028 leží v
  místech s 16+ překryvy**, takže zaostření na dílčí část tam prakticky nic
  neztlumilo a nálezy sousedních lokalit vypadaly, jako by patřily do vybrané.
- Ztlumené se teď kreslí na vlastní bitmapu a ta se ztlumí **naráz**. Osamocený
  nález zůstal na 19 %, hustý shluk končí na 54,5 % a výš už vrstva nejde —
  hustota je pořád čitelná, ale ztlumené nikdy nepředstírá plné.
- Nešlo o špatně zařazený nález: odchýlenost se počítá proti *vlastní* lokalitě
  nálezu, ne proti zakliknuté, a ten sporný nález patřil rodičovské lokalitě,
  uvnitř které správně leží. Ověřeno na produkčních datech — všech 5 266 nálezů
  lokality přeměřeno bodem v polygonu, mimo něj neleží ani jeden (tři jsou přesně
  na hranici, kterou `ST_Covers` počítá dovnitř).

### Údržba závislostí
- Bump skupiny `minor-and-patch` (4 balíčky), samé patch/minor bez zásahu do
  API: **Next 16.3.2** a `eslint-config-next` 16.3.2 (jen backportované opravy —
  catch-all routy ani asset prefix tenhle web nepoužívá, takže z nich reálně
  nic netěží), **lucide-react** 1.33.0 (jen nové ikony, nic se neodebírá) a
  **next-intl** 4.13.7.
- Jediná věc, která stála za pohled: next-intl 4.13.7 **připnulo `@swc/core`**
  na rozsah kompatibilní se svým extraktorovým pluginem, čímž ho v zámku stáhlo
  z **1.16.0 na 1.15.47**. Extraktor tu nepoužíváme (v `next.config.ts` je
  obyčejný `createNextIntlPlugin`), ale `@swc/core` visí v zámku na 39 místech,
  takže jde o build-time změnu, kterou typecheck nechytí.
- Ověřeno proti baseline na `main`: lint beze změny (0 chyb, 65 varování),
  typecheck čistý, **460 testů** zelených a log produkčního buildu je proti
  baseline **znak po znaku shodný** až na řádek s verzí Next — včetně
  „Compiled successfully“, což je právě ten důkaz, že přepnutí `@swc/core`
  nic nerozbilo. Build lokálně dojde jen ke „collecting page data“ a spadne na
  `ECONNREFUSED` k Postgresu (docker neběžel) — **stejně před bumpem i po něm**;
  úplný build tedy prokázal až deploy na VPS, kde databáze je.

### Bezpečnostní aktualizace závislostí
- Zavřeno pět hlášení Dependabotu, všechna tranzitivní: **deepmerge-ts**
  (vysoké — vyčerpání zásobníku na rekurzivním grafu; táhne ho `@prisma/config`),
  **uuid** (chybějící kontrola mezí; táhne ho `exceljs`) a **vite** + **esbuild**
  (jen vývojové; obě chyby ve vite jsou windowsové). Prisma ani exceljs opravenou
  verzi zatím nevydaly, takže první dvě jdou přes `pnpm.overrides` — mechanismus,
  který repo už používá.
- `vite` je nově **přímá vývojová závislost na 8.2.2**. U vitestu je to *optional
  peer*, a na ten `overrides` nesedne — proto zůstával na 7.3.2, i když se přepis
  do zámku zapsal. Vite 8 navíc esbuild nepotřebuje vůbec, takže s ním zmizela
  i ta pátá zranitelnost.
- Ověřeno, že to nic nerozbilo: `prisma validate` i `generate` projdou s
  deepmerge-ts 8, exceljs si uuid 11 vyžádá bez potíží (`v4` je v CJS dál) a
  celá sada testů běží na vite 8.

### /sbirka: datum česky, na střed a bez zbytečného místa
- Pole ukazovalo `14.06.2021`, zatímco jeho vlastní nápověda slibovala
  `d. m. rrrr`. Teď píše **`14. 6. 2021`** — tak, jak se to česky píše a jak to
  ukazuje zbytek webu. Skládá se ručně, ne přes `Intl`: hodnota se renderuje i
  na serveru a rozdíl ICU mezi Nodem a prohlížečem by z detailu formátu udělal
  chybu hydratace.
- Text je **na střed** a pole **široké přesně na nejdelší datum** (změřeno:
  `31. 12. 2026` i anglické `2026-12-31` se vejdou pod 7 rem). Šířka je pevná
  schválně — pole rostoucí během psaní by cukalo celým řádkem nástrojů.
- Formátování a parsování se přestěhovalo do `src/lib/dateInput.ts` a má testy:
  že se zobrazený tvar shoduje s nápovědou, že se přečte zpátky, že `31. 2.`
  neprojde a `29. 2. 2024` ano.

### /admin/import: historie nahrávání a popis třetího balíčku
- **Pod polem pro balíček je historie posledních nahrání** — dokončených,
  jen zkontrolovaných (analýza bez potvrzení), zrušených i chybných, s druhem
  balíčku, názvem souboru, velikostí a jednořádkovým souhrnem (kolik nálezů,
  map nebo fotek pro kolik lokalit). Import je dvoufázový a chunkovaný, takže
  „nedošlo to, nebo jsem to jen nepotvrdil?“ se nedalo zjistit odnikud;
  odpověď byla leda v serverovém logu. Zapisuje se do `secure/import-history.jsonl`
  (JSONL, drží se 200 posledních záznamů, ukazuje se 30). Zpětně to nejde
  dopočítat — historie začíná dnem, kdy se to nasadilo.
- **Popis stránky mluví o všech třech druzích balíčku**, včetně reálných fotek
  lokalit. Do té doby byl vidět jen ten první.
- „Balíček nálezů“ se jmenuje **„Balíček 🍀“** a **už nenese mapy** — od v2
  chodí vlastním balíčkem, takže je zbytečné je u něj vypisovat.

### /sbirka: přepínání zobrazení a filtry data
- **Přepnutí na dlaždice někdy nereagovalo** a projevilo se až po refreshi.
  Filtr, který se rovná výchozí hodnotě, se z URL maže, aby odkazy zůstaly
  čisté — jenže zobrazení si stránka pamatuje i v cookie, takže vykreslený
  stav se od výchozího lišil, zatímco v URL nebylo nic. Kliknutí pak vyrobilo
  úplně stejnou adresu, `router.push` to vzal jako „nikam se nejde“ a nestalo
  se nic; cookie se ale přepsala, proto po refreshi dlaždice naskočily. Když
  se dotaz nezmění, řekne se serveru, ať vykreslí znovu.
- **Datum od–do jde konečně vypsat rukou.** `<input type="date">` hlásí změnu
  ve chvíli, kdy tři části dají platné datum, takže psaní 15. 3. 2019 nejdřív
  odfiltrovalo rok 0002 a odtrhlo stránku pod rukama. Hodnota je teď lokální
  a filtr se použije až po opuštění pole nebo Enterem; výběr z kalendáře platí
  hned, protože kliknutí na den JE rozhodnutí. Esc vrátí původní hodnotu.
- **Vlastní kalendář s přeskakováním roků.** Nativní listuje po měsících a
  dostat se na 2019 znamenalo desítky kliknutí; roky přeskakovat neumí a
  přizpůsobit se nedá. Kliknutí na záhlaví teď rozbalí mřížku roků (jen ty,
  ve kterých sbírka něco má), pod ní je měsíc a dny, dole „Dnes“ a „Vymazat“.
  Psát datum jde dál rukou — `1.3.2022` i `2022-03-01` — a použije se až
  Enterem nebo odchodem z pole.
- Do textu se vejde i to, co první pokus rozbil: samostatné pole s rokem
  vedle data roztrhlo řádek nástrojů i na velkém monitoru, takže je pryč.

### Detail nálezu: stát a město nad mapkou lokality
- Nad mapou lokality je teď uprostřed nahoře **vlaječka, stát a město**. Mapa
  ukazuje ulice, ale nikdy neřekne čí — u sbírky, která sahá na Island a do
  Japonska, je to první, co čtenáře zajímá.
- Město se bere z katastrálního území a stát z těžiště lokality — stejnými
  cestami, jakými to počítají filtry na /sbirka, takže overlay a rozbalovačky
  říkají totéž. Jméno státu je lokalizované („Česko“, ne „Czechia“) a město
  se přepíše z verzálek („PRAHA“ → „Praha“); ten převod byl schovaný ve
  filtrech, teď je v `format.ts` a používají ho obě místa.
- U anonymizovaných nálezů a u lokality NEZNÁMÁ se nezobrazí nic — pojmenovat
  místo je přesně to, co první nesmí, a druhá žádné nemá.

### Import umí třetí druh balíčku: reálné fotky lokalit
- `/admin/import` bere balíček `typ: "fotky-lokaci"` z desktopové aplikace —
  fotky místa s vyznačenými plochami, párované **číslem lokace**
  (`00126_foto002.png` → `locations.id = 126`). Celé flow jako u ostatních
  balíčků: analýza (nic nezapíše) → přehled → potvrzení → zápis.
- **Přehled je po lokalitách**, ne po souborech: u každé je vidět, co balíček
  nese (pořadí + popisek), co už na webu je — zvlášť **z dřívějšího importu**
  a zvlášť **ručně nahrané** — a co se přepíše. Nahrazené soubory jdou do koše.
  Ručně nahranou fotku import nechá být, dokud se výslovně nezaškrtne, že má
  jít taky pryč.
- **Konverze při importu**: 9,4 MB PNG → 753 kB WebP (1600 px) + 39 kB náhled.
  Bez toho by veřejná stránka tahala deset megabajtů na fotku.
- **Lokalita může mít víc fotek** a stránka lokality je ukazuje jako galerii
  s náhledy, počítadlem a **popiskem z desktopu** pod fotkou. Jedna fotka
  vypadá přesně jako dřív; ručně nahrané fotky fungují dál a řadí se první.
- Detekce druhu balíčku jde podle `manifest.json` → `typ`. Mapová větev dřív
  brala **jakýkoli** manifest, takže by fotkový balíček spolkla a odmítla ho
  jako neplatný manifest map.
- Lokalita, kterou web nezná, se **nenaimportuje** a řekne se to — fotka
  přiřazená k neexistujícímu číslu by byla neviditelná a nedohledatelná.
- Admin říká, že se fotka na webu objeví **do pěti minut**, ne hned:
  index složky s fotkami je v paměti s 5min platností a PM2 běží v clusteru,
  takže commit vyčistí index jen svému workeru. Soubor je na disku okamžitě —
  ale dokud to admin netvrdil správně, vypadalo to, že se import nepovedl.

### Přejmenování v adminu píše stavy tak, jak je píše sbírka
- Oprava regrese z předchozí změny: „Označit jako darovaný“ začalo zapisovat
  `DAROVANÝ` s diakritikou, zatímco archiv používá `DAROVANY`. Parser sní
  obojí, ale `grep DAROVANY` by přestal nacházet všechno a v archivu by
  vznikla dvě psaní téhož stavu. Kanonická podoba k **zápisu** je teď
  `DAROVANY`, `ZTRACENY`, `NEUTRZEN` bez diakritiky a `NORMÁLNÍ` s ní —
  přesně jak to sbírka má. Hlídá to test.
- **Čtení** nově bere i `NORMALNI` bez diakritiky. Byl to jediný akcentovaný
  token, kterému ASCII varianta chyběla, zatímco DAROVANY/ZTRACENY/NEUTRZEN
  ji měly.
- **`ZTRACENY` přibyl do Kontrol konzistence.** Dřív se křížem kontrolovaly
  jen DAROVANY, BEZGPS a BEZFOTKY. Ověřeno na datech: všech sedm ztracených
  nálezů má stav v názvu i v JSONu, takže kontrola hlásí skutečné rozejití,
  ne šum.

### Název souboru unese víc stavů najednou
- Pole 4 (`STATE`) může nově nést **libovolný počet stavů oddělených čárkou**:
  `…+DAROVANÝ,ZTRACENÝ,BEZGPS+…`. Jeden stav i beze změny, jak to bylo.
- **Čárka, ne `|`.** Svislítko zakazuje exFAT a NTFS — obvyklý formát externího
  disku sdíleného s Windows — takže záloha archivu by název odmítla nebo
  zmršila. Čárka je legální všude, kam sbírka sahá, a v shellu je inertní.
  Čárka v poznámce nevadí, poznámka je segment 6 a parsuje se zvlášť.
- Parser **odmítne** (a sync to zaloguje do `sync-failures.jsonl`): `NORMÁLNÍ`
  v kombinaci s reálným stavem, prázdný kus (`A,,B`, `A,`) a neznámý token
  uvnitř jinak platného seznamu. Duplicita se jen sloučí, na pořadí nezáleží.
- Sync, kontroly konzistence i odznaky v adminu porovnávají **množiny**, ne
  řetězce — jinak by se `DAROVANÝ,ZTRACENÝ` a obrácené pořadí hlásilo jako
  neshoda.
- Akce *Označit jako darovaný* / *Zrušit darování* stav v názvu **přidávají
  a ubírají ze seznamu**, ne že by segment přepsaly celý — jinak by darování
  smazalo ostatní stavy. `NORMÁLNÍ` se z názvu vytratí, jakmile přibude reálný
  stav, a vrátí se, když poslední odejde.
- **Do DB se nic nemění**: stavy plní výhradně LSP.json a `find_state_assignments`
  je M:N. Multistav v názvu je jen čitelnější otisk téhož.

### Mapa pro tým — skupiny po lidech a zaostření z řádku
- Seznam je **seskupený po členech týmu** a každá skupina má svou barvu:
  pruh u seznamu a prstenec kolem čtyřlístku na mapě (samotný čtyřlístek dál
  drží barvu stavu). Skupina jde **sbalit**, **skrýt** — a skrytí platí i na
  mapě — nebo tlačítkem *jen tyhle* nechat jen ji. Míša si tak jedním klikem
  nechá svoje. Co je skryté, se vypisuje pod seznamem, ať prázdná mapa
  nevypadá jako chyba.
- Z řádku vede **„na mapě“**, které kartičku zaostří (přiblíží aspoň na 17,
  nikdy neoddálí) — protiváha k tomu, že kliknutí do mapy zvýrazní řádek.
- Animace přesunu se vynechá při `prefers-reduced-motion` **a ve skryté
  záložce**: `requestAnimationFrame` tam neběží, takže animovaný přesun by
  nikdy nedojel a mapa by zůstala stát. Leaflet z `animate: false` udělá
  obyčejný `setView`, který dorazí vždycky.

### Stav v režimu tabulky: tabulka rozhoduje, sken přebíjí
- *Připravený / vytištěný / schovaný* se v režimu tabulky berou **z buňky
  a odnikud jinud** — tým má vidět přesně to, co napsal.
- **Nalezený** jde opačným směrem: sken je důkaz, buňka jen záměr. Naskenovaná
  kartička zůstane nalezená, i kdyby tabulka tvrdila „schovaný“ (dřív ji příští
  synchronizace vrátila do hry, takže kartička s 60 skeny hlásila „schovaný“).
  A „nalezený“ z tabulky se respektuje i bez skenu — někdo to může říct osobně.
- Když se stavy takhle rozejdou, **náhled synchronizace to vypíše** i s čísly
  kusů; nic se neděje potichu. Zpátky do hry se kartička vrátí vynulováním
  naskenování.

### Mapa pro tým — všechno, co se dá přečíst
- U kartičky je **kompletní text**: česky, anglicky i bonus. Anglická část se
  staví **jen z anglických polí** — `resolveDropText` by pod nadpisem
  „Anglicky“ ukázal češtinu, což je horší než poctivá mezera.
- Dál **co je natištěné** (titulek nad QR, podpis pod ním, šířka v cm),
  **historie skenů** (kolikrát a kdy naposledy) a **pořadí v sadě** („4. ze 11“).
- **Filtr a seskupení podle člena týmu.** Každý má svou barvu — prstenec kolem
  čtyřlístku, samotný čtyřlístek dál drží barvu stavu. Při zvoleném člověku
  ostatní značky jen zešednou, nezmizí: cizí úkryt o dvě ulice dál je kontext.
- **Poznámka týmu je konečně popsaná** — tady i v adminu v sekci Kusy. Stála
  vedle nápovědy a nepopsané se ty dvě pletly.
- **Proklik do sdílené tabulky**, ale za přepínačem v sekci Google Sheets
  (`sheet_share_crew`, výchozí vypnuto). Odkaz je podle CLAUDE.md §9 admin-only
  data, protože tabulka nese úkryty **všech** oblastí a obvykle i právo je
  měnit — víc, než ukazuje jedna mapa pro tým. Pustit to ven je legitimní
  rozhodnutí, ale musí být zakliknuté, ne vedlejší efekt zapnutí mapy.

### Mapa pro tým — pravítko na souřadnice
- Klepnutí do mapy přečte souřadnice toho místa a nabídne je ke zkopírování
  **ve formátu, který bere sloupec GPS ve sdílené tabulce** (`formatGpsDecimal`
  — přesně to, co `parseGps` při importu spolkne; round-trip je otestovaný).
  Konec objížďky přes cizí mapovou appku, když člen týmu vyplňuje tabulku ručně.
- Je to **pravítko, ne pero**: odsud se nikam nic nezapisuje a panel to říká,
  aby klepnutí do mapy nevypadalo jako přesun kartičky. Klepnutí na značku
  kartičky ji dál jen vybere, souřadnice pod ní nečte.

### Mapa pro tým — heslo s „Č“ a řetěz v seznamu
- **Heslo s háčkem šlo vložit ze schránky, ale ne napsat.** Mrtvá klávesa na
  macOS pošle „Č“ jako `C` + U+030C (NFD), schránka jako jeden znak U+010C
  (NFC). Vypadá to stejně, hashuje se jinak → „Heslo nesedí“. Všechno hašování
  hesla teď jde přes NFC normalizaci na obou stranách porovnání i při ukládání
  (`src/lib/crewMap.ts`), takže se stará i nová uložená hesla chovají stejně.
  Stejná mina, jakou projekt zná u názvů souborů — dopsáno do `docs/gotchas.md`.
- **Na týmové stránce je vidět řetěz i nápovědy.** U kartičky je „Řetěz 2/3 →
  #103“ (poslední článek to řekne), nápověda, kterou vydává, a jestli je
  zveřejněná i na stránce nálezu, jen v řetězu, nebo zatím nikde. Chybějící
  nápověda u článku řetězu je označená — na ní by hledání skončilo. V souhrnu
  nahoře je délka řetězu.

### Mapa pro tým — doladění po první zkoušce
- **Admin: zapnutí a vypnutí je binární.** Dřív tam byl checkbox, který šel
  odškrtnout, i když ještě nebylo co vypínat, a druhé „Uložit“ vedle toho od
  oblasti. Teď je to buď *Zapnout* (jedno pole na heslo), nebo — když to
  běží — *Nový odkaz* a *Vypnout* s potvrzením.
- **Odkaz a heslo jsou vidět bez otevírání editace oblasti**, s tlačítky na
  zkopírování a okem na skrytí hesla. Přesně kvůli tomu se sem chodí.
- **Týmová stránka využívá celou obrazovku**: mapa vlevo, seznam vpravo (na
  mobilu pod sebou). Ta předchozí prťavá mapička byla k ničemu.
- Seznam nese **celou sadu** včetně nezařazených kusů — ale **souřadnice a
  značky jen z téhle oblasti**; odkaz pro Zlín nesmí vydat Ratiboř. U kusu
  je stav, kdo schoval, poznámka týmu, souřadnice na kliknutí do schránky,
  proklik na landing page, rozbalovací text kartičky a za přepínačem náhled
  QR. Nahoře souhrn skenů a **stav synchronizace s tabulkou + odpočet do
  další kontroly**.
- Náhledy QR se tahají po jednom z `/tym/<token>/qr/<itemId>`, chráněné
  stejnou cookie jako stránka — sto inline SVG je megabajt HTML, který si
  nikdo nevyžádal.
- **Oprava, na kterou by se přišlo až v terénu:** mapě teď velikost určuje
  layout, ne pevná výška, takže se mohla připojit do nulově vysokého boxu —
  Leaflet si ty rozměry zapamatuje, vykreslí jednu dlaždici do rohu a už se
  z toho nevzpamatuje. `ResizeObserver` mu říká pravdu a při první skutečné
  velikosti se pohled znovu nastaví; to samé řeší otočení telefonu.
- Když kus změní oblast (ručně i ze sheetu), maže se mu pozice v řetězu —
  pořadí platí jen uvnitř své oblasti, jinak by se kus vloudil do cizího
  řetězu. S testy.

### Řetězec čtyřlístků
- Hra přes **podmnožinu jedné oblasti**: vybrané kartičky dostanou pořadí
  (náhodně nebo podle čísla nálezu, s tlačítkem *Promíchat*) a kdo takovou
  kartičku najde, uvidí na její stránce tlačítko „Odkrýt nápovědu na
  čtyřlístek #X“.
- **Ven jde jen text nápovědy** — nikdy souřadnice ani token té další.
  Prokliknout se řetězem od stolu tedy nejde: každý krok chce fyzicky
  předchozí kartičku, protože nápověda se odkryje jen na stránce, na kterou
  se člověk dostane naskenováním.
- Když je další kartička už naskenovaná, řekne to („běž se podívat, je to
  hezká procházka“). Poslední článek řekne, že řetěz končí — nezacyklí se.
- **Vypnuto per oblast**, výchozí stav; vypnutí sestavené pořadí nezahodí.
  Admin varuje u kartiček bez nápovědy — na těch by řetěz utnul.
- Logika je čistá a otestovaná (`src/lib/dropChain.ts`). Pozor na jeden
  detail, který si vysloužil test: „je v řetězu“ se ptá `!= null`, ne
  `!== null` — kdyby dotaz zapomněl `chainOrder`, `undefined` by přepnul
  řetěz na celou vlnu.

### gitleaks: `.gitleaks.toml` s prověřenými výjimkami
- Scan spadl na `src/lib/crewMap.test.ts` — testovací fixture
  `Zm9vYmFyYmF6cXV1eHh4eA` (base64 „foobarbazquuxxxx“) vypadal jako
  uniklý klíč. **Nic neodemykal**, crew tokeny žijí v tabulce `drop_areas`.
  Ale gitleaks měl pravdu, že base64 blob ve zdrojáku je k nerozeznání od
  klíče, takže fixture je teď čitelný `crew-map-test-token-not-a-secret`.
- Nový `.gitleaks.toml` drží prověřené výjimky — vždy úzce, cesta + přesný
  řetězec, nikdy celé pravidlo nebo adresář. Kromě fixture je tam
  `TOKEN_ALPHABET` z `qr-actions.ts`: abeceda, ze které se tokeny skládají,
  ne token. Ta v historii ležela od června a nikdy nespadla, protože push
  scan kouká jen na nově pushnuté commity — plnou historii projde až ruční
  spuštění. Ověřeno lokálně (docker, 1055 commitů, čisté).

### Tiskový arch: rub, volné místo a náhled
- **Text na zadní straně** pro oboustranný tisk. Za každou stránku s kartičkami
  se vloží druhá, zrcadlená podle hrany, kterou tiskárna otáčí papír (delší je
  obvyklá, přepínač je i pro kratší — špatná volba se pozná hned na první
  zkušební stránce). Text jde k hornímu nebo dolnímu okraji a doladí se ±2 mm.
- **Volné místo nad a pod kartičkou** (0–30 mm): prázdný pruh, který se ustřihne
  *spolu* s ní — na dírkovačku, na přeložení nebo na ruční popisek. Ořezová
  linka i stránkování s ním počítají.
- **Náhled jedné hotové kartičky** ve skutečné velikosti, včetně volného místa
  a rubu. Milimetry v posuvnících si nikdo nepředstaví.
- Zadní text se rastruje v prohlížeči, ne přes `pdf.text()`: vestavěné fonty
  jsPDF jsou WinAnsi, takže by z „Čtyřlístkotéky“ udělaly kaši.
- Geometrie archu je nově čistý modul `src/lib/printSheet.ts` s testy. Chyba
  v ní je vidět až po vytištění, otočení a stříhání stovky kartiček; ověřeno
  navíc rozborem hotového PDF (zrcadlení, vycentrování, posun i volné místo
  sedí na setiny milimetru).

### Mapa pro tým (`/tym/<token>`)
- Čtecí mapa jedné oblasti pro lidi, kteří kartičky schovávají: pozice, stav,
  poznámka týmu, filtry podle stavu, hledání podle čísla a souřadnice na
  jedno kliknutí do schránky. Zapíná se **per oblast** v jejím formuláři
  v `/admin/qr/darovani/<id>`.
- **Je to vědomá výjimka z pravidla „souřadnice úkrytů nikdy na veřejnou
  routu“** (CLAUDE.md §6) a stojí na dvou zámcích: náhodná adresa
  (18 náhodných bajtů) **a heslo**. Bez hesla stránka neprozradí ani název
  oblasti; vypnutí i tlačítko *Nový odkaz* dělají ze starého odkazu 404,
  takže zneplatnění je na jedno kliknutí. Cookie je HttpOnly, odvozená
  z (token, heslo) — změna hesla odhlásí všechny — a scoped na
  `path=/tym/<token>`. Deset pokusů o heslo na 10 minut a IP.
- Heslo je v DB v čitelné podobě schválně: je to slovo do skupinového chatu,
  ne přihlašovací údaj, a majitel ho musí umět přečíst zpátky, aby ho měl
  komu říct. Hashování by jen předstíralo, že je to credential.
- Route je `noindex`, přidaná do `robots.txt` a testem držená mimo sitemap
  (`src/app/sitemap.test.ts`, nově i `src/app/robots.test.ts`).

### Režim tabulky zamyká i výchozí nastavení sady
- Sekce *Výchozí nastavení sady* šla v režimu tabulky editovat, přestože
  Google Sheets nese ty samé texty předvyplněné v každém řádku. Změna tady
  udělá z celého sloupce „zastaralý“ (`exportedDefaults` v `dropPlan.ts`)
  a příští synchronizace ho **tiše přeskočí** — tedy tichá cesta, jak přijít
  o editace týmu. Zamčené je teď totéž co u jednotlivého kusu: nadpisy,
  texty, bonus, nápověda, titulek a podpis u QR a velikost tisku. Název,
  poznámka, vzhled kódu, pozadí a seznam týmu editovat jdou dál.
- Zámek je i na serveru (`updateCampaignAction`), ne jen v UI — zapomenutá
  záložka nesmí zapsat něco, co příští sync smaže.
- **Zamčená pole konečně vypadají zamčeně.** `<fieldset disabled>` ovládání
  opravdu vypne, ale prohlížeč pole s vlastním `bg-white` nijak neobarví,
  takže „nejde měnit“ nebylo poznat. `INPUT_CLS`/`SELECT_CLS` a segmentové
  přepínače proto nesou `disabled:` variantu.

### Údržba závislostí
- Bump skupiny `minor-and-patch` (8 balíčků). Podstatný je **Next 16.3.0**,
  který aktualizuje vendorovaný lodash na 4.17.23 kvůli **CVE-2025-13465**;
  totéž nese `eslint-config-next` 16.3.0. Dál lucide-react 1.30, next-intl
  4.13.5, postcss 8.5.26, tsx 4.23.11 a typy `@types/d3-geo` / `@types/leaflet`.
- GitHub Actions: `pnpm/action-setup` 6.0.9 → 6.0.10 (pinnuté na SHA).
- Ověřeno proti baseline na `main`: lint beze změny (0 chyb, 65 varování),
  typecheck čistý, 335 testů zelených, produkční build projde a `/`, `/sbirka`,
  `/mapa` i `/statistiky` se v dev serveru vykreslují. Přejmenované emoji ikony
  v lucide 1.30 se nás netýkají — typecheck by chybějící export zachytil.
- `next-intl` označilo `setRequestLocale` za zastaralé (používá ho
  `src/app/[locale]/layout.tsx`). Zatím jen varování; náhrada je
  `next/root-params` a chce vlastní úkol, ne bump.

### Tranzitivní bezpečnostní záplaty přes `overrides`
- Na tyhle balíčky dependabot PR neotevírá — nikdo je nemá přímo, lezou
  přes cizí závislosti. Doplněny tedy chirurgické `pnpm.overrides`:
  **dompurify** `^3.4.13` (zvednuto z 3.4.11, dvě XSS advisories přes jspdf),
  **brace-expansion** `^1.1.18` a **js-yaml** `^4.3.1` (obojí DoS, tahá je
  eslint).
- **Vědomě neřešeno**, ať je jasné, že to není opomenutí:
  - `vite` a `esbuild` — obě advisories jsou **jen pro Windows** (obejití
    `server.fs.deny`, čtení souborů přes dev server). Vývoj běží na macOS,
    produkce na Ubuntu a vite se tu používá výhradně jako runner pod
    vitestem. Override na `vite` navíc neprojde, drží ho vitest jako
    optional peer.
  - `uuid` — chyba je v `v3/v5/v6` při předání vlastního bufferu, kdežto
    `exceljs` volá jen `v4()` bez bufferu. Skok 8 → 11 je major u knihovny
    v cestě k xlsx exportu, tedy riziko bez užitku.

### Skenování jde pozastavit a vynulovat
- V souhrnu sady jsou dvě nová tlačítka. **Pozastavit počítání** zastaví
  zapisování naskenování — stránka po naskenování funguje dál, jen se nic
  nepočítá a nic se nepřepne na „nalezeno“. Je to pro zkoušení hotových
  kartiček a pro tu dobu, než opravdu půjdou ven; bez toho jsou první
  desítky skenů každé vlny vaše vlastní.
- **Vynulovat počty** smaže naskenování celé sady najednou (dvoukrokově) a
  „nalezené“ kusy vrátí na „schované“ — jinak by po vynulování zůstaly
  nalezené nikým a nikdy.
- Dokud je počítání pozastavené, je to vidět štítkem u nadpisu souhrnu.

### Admin: sekce se sbalují a pamatují si to
- V nastavení sady je seznam **hotových koláží ke stažení** v plné
  velikosti, i s tím, kdy vznikly. Co ještě není vygenerované, je vypsané
  našedle — odkaz do prázdna by byl jen 404 k luštění.
- Všechny sekce na stránce sady — Souhrn, Nastavení, Oblasti, Mapa úkrytů,
  Tabulka, Google Sheets i Kusy — jdou sbalit a **stav si prohlížeč
  pamatuje**. Otevřeš stránku a máš ji složenou tak, jak jsi ji nechal.
- Nastavení pozadí je rozdělené podle toho, čeho se která volba týká:
  *Na počítači*, *Na mobilu*, a *Jak výrazně* (platí pro obojí).
- Mobil jede **podle čísla nálezu**: liché číslo mozaika, sudé rozptýlená
  vrstva. Je to **výchozí stav** — přišlo to nejdřív jako jedna z voleb,
  jenže sady si držely to, co v nich bylo, takže se pravidlo nikde
  neprojevilo a šest kartiček po sobě vyšlo stejně. Přepnout na jednu
  pevnou texturu nebo pozadí vypnout jde pořád.

### Darování ve světě: vzhled jde měnit i v režimu tabulky
- Když sadu řídí Google Sheets, byl celý dialog kusu zamčený. Jenže
  **vzhled kartičky v tabulce vůbec není** — hustota, tvar bodů, barevnost,
  obrázek uprostřed, okraj — takže se nedal měnit vůbec. Teď zamčené
  zůstává jen to, co tabulka opravdu nese, a vzhled se uloží.
- **Co tabulka řídí, je označené.** Pole, která nese tabulka, jsou neaktivní
  a mají u sebe odznak „z tabulky“ — v režimu tabulky je totiž půlka panelu
  zamčená a půlka ne, a bez označení nešlo poznat která je která. Týká se to
  i titulku, podpisu a velikosti tisku, které sedí uvnitř bloku vzhledu:
  ty tabulka nese, takže zůstávají zamčené a **neuloží se, ani kdyby je
  formulář poslal**.
- Sekce „Vzhled kartičky s QR kódem“ je přeskládaná do tří skupin podle
  toho, čeho se která volba týká: **texty na kartičce**, **vzhled kódu**,
  **samotná kartička** (velikost tisku + okraj). Dřív to plynulo do dvou
  sloupců podle výšky polí a působilo to rozházeně.
- **Náhled je ve skutečné velikosti** — drží se zadaných centimetrů podle
  kalibrace obrazovky z QR stránky, takže 4 cm na monitoru jsou 4 cm
  v ruce.

### Statistiky: poslední dlaždice tempa na mobilu už nevisí sama
- V „Odhadovaná doba sbírání“ je řádek průměrného tempa pět dlaždic. Na
  telefonu se lámaly 2 + 2 + 1 a ta poslední („/ rok“) zůstávala sama, což
  vypadalo jako chyba layoutu — teď zabere celý řádek. Platí pro tempo od
  počátku sbírání i pro tempo ve zvoleném roce.
- Ta dlaždice byla ve dvou souborech dvakrát identicky opsaná; teď je
  jedna, takže se příští úprava nemusí pamatovat na obě.

### Mapa: filtr států a měst v seznamu lokalit
- Pravý panel na `/mapa` má nově **Stát → Město** se stejnou provázaností
  jako `/lokality`: vybrané město si připne (a zamkne) svůj stát, změna
  státu město zruší, seznam měst se zúží na zvolený stát a u obojího jsou
  počty. Přibylo i „Zrušit filtry“.
- Filtruje se v prohlížeči, ne přes adresu — celý seznam už v prohlížeči je
  a navigace by mapu překreslila, čímž by přišlo o výřez a přiblížení, které
  si člověk nastavil.
- Města i státy berou z **téhož zdroje jako `/lokality`** (`getFilterOptions()`),
  takže se obě stránky nemůžou rozejít v tom, které město je ve kterém státě.

### Dílna na koláže
- Nová stránka **/admin/collage**: vzor z ořezů si postavíš z **libovolného
  rozsahu čísel nálezů** — klidně z celé sbírky — vybereš které vzory, a
  stáhneš si výsledek v plné velikosti. Generátor byl dosud jen příkaz na
  serveru napsaný pro jednu příležitost; takhle se neztratí.
- Běží na pozadí s živým logem (jeden vzor z celé sbírky kolem minuty),
  dva běhy naráz nejdou spustit, a **ostrá pozadí kartiček zůstanou
  nedotčená** — přepsat je jde jen zvlášť zaškrtnutou volbou.

### Koláž ze sbírky jako pozadí kartičkových stránek
- Stránka, kterou uvidí nálezce po naskenování kartičky, může mít **pozadí
  poskládané z ořezů celé sbírky** — oslava 30 000 nálezů složená z nich
  samotných.
- **Šest podob**: mozaika přes celou plochu, volně rozeseté ořezy (nejlépe
  snese text přes sebe), a čtyři, kde ořezy **tvoří obrazec** — jednoduchý
  čtyřlístek, číslo 30 000, kreslený čtyřlístek webu a smajlík.
- U sady se nastaví, **kdy se která ukáže**: vypnuto, jedna zvolená, podle
  čísla nálezu (kartička má pak vždycky tu svou a dvě různé se dají
  porovnat), náhodně při každém načtení, nebo rotace po dnech. Plus síla,
  s jakou prosvítá pod textem — nahoře na stránce je vždy v plné.
- Tvarové varianty se **ukazují celé**, ne oříznuté: koláž je na šířku,
  telefon na výšku, a ze čtyřlístku by jinak zbyly dva zelené fleky.
- **Rozptýlená vrstva je hustá, ne děravá.** Náhodně rozházené ořezy
  nechávaly kolem 3,5 % plochy holé — a protože ty nejsvětlejší byly skoro
  neviditelné, působila prázdně i tam, kde prázdná nebyla. Víc dlaždic
  a méně průhledné ořezy z toho udělaly souvislý koberec.
- **Průhledné tam, kde nejsou fotky.** Kolem tvaru i v mezerách mezi
  rozptýlenými ořezy prosvítá barva stránky; dřív tam byla zapečená
  světlá výplň, která ladila jen s jedním motivem.
- **Mobil má vlastní volbu pozadí** — mozaika, rozptýlená vrstva, nebo nic.
  Tvarové koláže se na telefon nekreslí: na výšku se ořežou a skrz
  průsvitnou kartu z nich zbude šmouha pod textem. Telefon přitom stáhne
  jen ten svůj obrázek, ne oba.
- **Karta s textem se dá zprůsvitnit** (posuvník u sady, 100 % = plná
  bílá jako dosud). Na mobilu je karta skoro celá obrazovka, takže tvarové
  varianty za ní nebylo vidět; teď prosvítají skrz ni a text zůstává
  čitelný díky rozostření pod kartou.
- Kreslí se **jednou, jako pozadí** přes celou stránku. Chvíli se to
  kreslilo dvakrát — celé vzadu a ještě jednou oříznuté v pruhu nahoře —
  což na širokém monitoru vypadalo jako chyba, protože to chyba byla.
- Koláže vznikají jednorázově příkazem `pnpm collage` na serveru. Dokud
  nevzniknou, stránka se vykreslí bez pozadí — nic se nerozbije.

### Admin: kratší lišta, kratší stránka sady
- **Horní menu drží jen to, co se otevírá často** — Přehled, Sync, QR, Import
  balíčků, Kontroly, JSON. Ostatní sekce nikam nezmizely, jen se na ně chodí
  z dlaždic na Přehledu.
- **Náhledy QR v Kusech jsou nově vypnuté**, přepínačem nad seznamem se
  zapnou. U vlny přes sto kusů byly obrázky to nejvyšší na každé kartičce a
  čísla, kvůli kterým se seznam čte, kvůli nim utekla z obrazovky. Dokud se
  nezapnou, kódy se ani nevykreslují.
- **Mapa úkrytů se sbaluje**, ve sbaleném stavu ukazuje kolik kusů je
  umístěno. Byla vysoká přes půl obrazovky a odsouvala všechno pod sebou.
- **U Google Sheets je vidět odpočet do další kontroly.** Je to odhad
  z poslední kontroly, ne pohled do systemd — a když čas uplyne bez nové
  kontroly, řekne to rovnou.

### Patička: jen poslední aktualizace
- Ze tří řádků o aktualizacích zůstal **jeden**. „První čtyřlístek zaevidován“
  a „Poslední nahrání chybějících čtyřlístků“ odpovídaly na otázky, které se
  zavřely — mezera ve sbírce je zaplněná, takže druhý řádek natrvalo hlásil
  poslední z něčeho, co už se nestane. Zmizel s nimi i rozbalovací ⓘ.
- Vedlejší efekt: patička nepotřebuje klientský JavaScript a ze sestavy
  stránky vypadly **dva SQL dotazy** (jeden na každé vykreslení jakékoli
  stránky, druhý z dat domovské stránky).

### Koš se konečně sám uklízí
- **`data/.trash/` má retenci 30 dnů.** CLAUDE.md ji slibovala od začátku,
  ale kód pro ni nikdy nevznikl — na serveru se nasbíralo 197 MB smazaných
  věcí, které tam měly ležet měsíc. Nově se při každém zápisu do koše
  zahodí, co je starší; maže se jen to, čemu se dá z názvu přečíst datum,
  takže nic cizího ani rozepsaného nezmizí.
- Úklid běží **při mazání**, ne z časovače na serveru: koš roste jen tehdy,
  když do něj něco padne, takže právě tehdy má smysl se podívat — a
  nepřibyla věc, která může tiše přestat běžet.
- Stejně tak logy syncu (`sync-*.log`), které taky nikdo nemazal.
- Pod kapotou: 21 míst si cestu do koše skládalo ručně, teď vede přes
  jediný `prepareTrashDir()`. Proto tam dřív nebylo kam ten úklid pověsit.

### Darování ve světě — režim tabulky, automatika a poznámky týmu (12. fáze)
- **Poznámka týmu se načítá z tabulky** a ukazuje se u kartičky v adminu
  i v seznamech u mapy úkrytů. Je to popis místa („Park u Baťovy vily,
  třetí lavička od kašny“), takže v terénu je to ta nejužitečnější věc na
  obrazovce. Na web se nikdy nedostane.
- **Režim tabulky.** Až budeš mít sadu naplánovanou, přepneš ho a od té
  chvíle vládne tabulka: texty, nápovědy, stav, GPS, přiřazení a poznámka
  jsou v adminu jen ke čtení, klikání do mapy i Rozhodit se vypnou.
  Není to jen zšednutí — server to odmítne taky, takže ani stránka
  otevřená před přepnutím nic nepodstrčí.
- **Automatická synchronizace každých 5 minut.** Stahuje ji systemd timer
  na serveru. Když se soubor nezměnil, nic dalšího se neděje. Bez
  nastaveného tokenu je celý endpoint vypnutý.
- Ruční tlačítko v adminu zůstává a dělá **přesně totéž** co automatika —
  jedna funkce pro obě cesty, takže se nemůžou chovat jinak.
- **Návod na zapnutí automatiky je přímo v adminu**, i s příkazy k
  zkopírování — je to jediná část téhle funkce, která žije na serveru a
  nedá se odklikat. A když režim tabulky běží, ale nic ji dlouho
  nezkontrolovalo, panel to sám řekne a na návod odkáže.
- **Zesílená ochrana synchronizačního endpointu.** Maska adminu v Nginxu
  hlídá adresy začínající `/admin`, a `/api/admin/drops/sync` jí prochází
  mimo — endpoint se tedy musí ubránit sám. Nově: tajemství se porovnává
  v konstantním čase a kratší než 24 znaků se rovnou odmítne, přijímá se
  **jen volání z loopbacku** (a to podle celého řetězu `x-forwarded-for`,
  ne podle jeho nepřítomnosti — Nginx k němu vždy připojí reálnou adresu,
  takže podvrh zvenku neprojde), a každé selhání odpovídá 404, aby se
  nedalo poznat, že tam vůbec něco je. Port 3000 navíc pouští firewall
  jen z loopbacku. Pokrývá to 20 nových testů.
- **Celý `/api/admin/*` je nově za maskou adminu.** Při té revizi se
  ukázalo, že mimo ni nevisí jedna routa, ale **šest** — `file`,
  `blocklist/export`, `sync/start`, `sync/status`, `drops/sync`
  a `revalidate`. Že prefix `/admin` na `/api/admin/…` nesedí, se přitom
  vědělo (proto ty routy vracejí 404 místo 401, viz zápis z 2026-05),
  ale zůstalo u toho, že se každá brání sama. Teď má `/api/admin` v Nginxu
  **stejný IP allowlist** jako zbytek adminu — volá je jen prohlížeč
  přihlášeného admina, který stejně chodí z povolené IP — a `drops/sync`
  s `revalidate` mají natvrdo 404, protože je volá výhradně stroj sám
  přes loopback, který Nginx obchází.
- Allowlist se přestěhoval do sdíleného snippetu, protože ho teď potřebují
  dva bloky a dvě ručně udržované kopie by se dřív nebo později rozešly —
  načež by admin půl na půl vracel maskovanou 404 bez vysvětlení. Přechod
  na běžícím stroji dělá `deploy/nginx-add-api-admin.py`; odmítne
  pokračovat, kdyby snippet nechal admin otevřený nebo tebe venku.
  **Nginx nasazuje ruka, ne CI** — kód se proto na tuhle masku nikde
  nespoléhá.

### Darování ve světě — synchronizace z Google Sheets (11. fáze)
- Sada může mít **odkaz na Google Sheets**. Tlačítko *Zkontrolovat změny*
  tabulku stáhne, porovná a **ukáže, co se změní** — kus po kusu, staré →
  nové. Teprve pak *Použít*. Nic se nikdy neaplikuje bez ukázání.
- Jde to **jedním směrem**: z tabulky do adminu. Zpátky se nikdy nezapisuje.
- **Rozbitý řádek nezastaví ostatní.** Když někdo napíše do GPS „asi u
  parku“, přeskočí se to jedno políčko, nahlásí a zbytek tabulky se
  použije — protože do tabulky píše víc lidí a jeden překlep nesmí zastavit
  práci všech. Ruční nahrání souboru si nechává přísné „všechno nebo nic“.
- **Pojistka proti zastaralé tabulce.** Když v adminu změníš výchozí text
  sady a tabulka nese starou verzi, sync ji nepoužije — pozná ji jako
  překonanou, přeskočí a řekne to. Jinak by ti stačilo změnit text a
  příští synchronizace by ho vrátila zpátky na všech kusech.
- Sekce ukazuje **stav**: kdy se naposled kontrolovalo, kdy se tabulka
  naposled změnila, co selhalo. Každá stažená verze se archivuje stejně
  jako ručně nahraný soubor.
- **Návod přímo v adminu**: jak tabulku založit, jak ji sdílet, jak
  doklikat ochranu buněk a jak ji později aktualizovat, aniž bys přišel
  o odkaz (*Soubor → Importovat → Nahradit aktuální list*).
- V sešitu jsou zamčené hlavičky a jen-ke-čtení sloupce a **GPS je
  napevno text**, ať ji Google nepřeformátuje na číslo.

### Nastavení v adminu + souhrn sady (10. fáze)
- **Nová sekce „Nastavení“** na přehledu adminu. Zatím jedna věc, ale ta,
  co doteď šla změnit jen v kódu: **bod, od kterého se měří vzdálenosti
  nálezů**. Vybírá se ze seznamu lokalit, které mají střed, takže nejde
  ukázat nikam. Vzdálenosti se nikde neukládají, počítají se při
  zobrazení — změna je vidět hned.
- **Souhrn sady** nahoře na stránce darování: pruh podle stavů, kolik je
  vytištěných a schovaných, kolik má pozici v mapě, kolik bylo skenů a
  nálezů, kdy někdo naskenoval naposled. Při více oblastech i tabulka po
  městech.
- **Oprava: uložený vzhled kartičky se neprojevil v seznamu kusů.** Kódy
  se v mřížce držely v paměti podle čísla kusu, takže změna vzhledu sady
  se do nich nedostala, dokud jsi stránku tvrdě neobnovil. Teď se drží
  podle toho, jak kartička vypadá — změna se projeví okamžitě.
- V exportované tabulce je **pod daty vysvětlivka**: co která skupina
  sloupců znamená, v jakém tvaru se píše GPS, co se při importu ignoruje
  a co se stane, když někde vznikne chyba.

### Darování ve světě — tabulka pro tým a konec sekání (9. fáze)
- **Sekce „Kusy“ přestala sekat.** Každý QR kód se vykresloval jako
  vložená grafika o šesti stovkách prvků; u vlny 111 kusů z toho bylo přes
  70 000 prvků na stránce a zaškrtnutí políčka nebo otevření dialogu na to
  čekalo. Teď je z kódu obrázek — 29 prvků na kartičku místo 646.
- **Tabulka je teď týmový dokument.** Dá se položit na sdílený disk a
  vyplňovat ve více lidech:
  - sloupce jsou v **barevných skupinách** s popisem, kam text patří —
    stránka po naskenování / kartička s QR / nápověda;
  - **buňky jsou předvyplněné** tím, co kartička říká teď, takže se
    upravuje místo dohledávání;
  - kdo nechá hodnotu shodnou se sadou, ten dál sadu sleduje — stáhnout a
    hned nahrát zpátky nezmění nic;
  - první sloupec je **pořadí v sadě**, druhý **číslo čtyřlístku**;
  - na konci je **poznámka týmu**, která se při importu ignoruje;
  - zbytečné sloupce (počet naskenování, kdy bylo nalezeno) jsou pryč;
  - list **Návod** je přepsaný pro člověka, který ten soubor vidí poprvé.
- **Přehled nahraných tabulek.** Každý upload se uloží tak, jak přišel —
  i ten, co se kvůli chybě neuložil — s datem, jménem souboru a počtem
  změn, a dá se stáhnout zpátky. Drží se posledních 20.

### Darování ve světě — editor vzhledu a přehlednější formuláře (8. fáze)
- **Vzhled kartičky jde konečně nastavit.** Hustota kódu, barevnost, tvar
  bodů, obrázek uprostřed, okraj — u sady i u jednotlivého kusu, vedle
  živého náhledu, který se kreslí tím samým rendererem jako tisk.
- **„Bez textu“** nad i pod QR kódem. Dřív prázdné pole znamenalo
  „vytiskni číslo nálezu“ a o holý kód nešlo požádat vůbec.
- Kus se drží sady, dokud u něj nezaškrtneš **Vlastní vzhled** — pak se
  tiskne po svém a na změny sady už nereaguje. Napsáno to je i v dialogu.
- **Nápověda se dá nastavit pro celou sadu** a u konkrétního kusu přepsat
  na něco adresného. Zveřejnění zůstává rozhodnutím u jednoho kusu.
- Formuláře jsou rozdělené do pojmenovaných bloků, které říkají, co je co:
  **stránka po naskenování** (co uvidí nálezce na mobilu) vs. **vzhled
  kartičky** (co se fyzicky vytiskne) vs. **nápověda** vs. **tým**.
- V seznamu kusů je místo neurčitého „/d/“ vidět **začátek odkazu**, podle
  kterého se kartička pozná, a místo slova „nápověda“ **skutečný text**
  nápovědy. Kus se zapnutým zveřejněním a prázdnou nápovědou to teď
  přizná, místo aby tvrdil, že něco zveřejňuje.
- **Mapa úkrytů je dvakrát vyšší** a má tlačítko **Vycentrovat**, které
  nastaví výřez na celou oblast i všechny umístěné kusy.
- Sekce **Oblasti se sbaluje** a náhledová mapa v ní je větší a záměrně
  nehybná — ukazuje, co dělají čísla ve formuláři, ne místo k editaci.

### Darování ve světě — drobnosti, co se ukázaly až při práci (7. fáze)
- **Adresa v QR kódu je vždycky `https://`.** Doteď se brala z nastavení,
  jak byla; teď se schéma vynutí u všeho kromě localhostu. `http://`
  vytištěné na stovce zalaminovaných kartiček se totiž neopravuje.
- **Landing page říká, který čtyřlístek to je**: číslo ze sbírky a pořadí
  v sadě — „3. ze 111“. Pořadí se počítá podle čísla nálezu, takže se
  kartičce v cizí kapse nikdy nezmění pod rukama.
- **Vynulování skenů** nad vybranými kusy. Smaže historii i razítko
  „nalezeno“ a stav „Nalezený“ vrátí na „Schovaný“ — sken totiž dělá
  všechny tři věci naráz, takže jeho odvolání je musí vzít taky.
  Na dvě kliknutí, protože zpátky to nejde.
- V mapě úkrytů jde **zrušit pozice všech umístěných kusů oblasti** naráz,
  taky s potvrzením.
- Kurzor nad mapou teď říká, co se stane: **terč**, když je kus vybraný a
  další kliknutí ho umístí, ruka při tažení mapy, šipka nad značkou.
- Dialog kusu je širší — **souřadnice se do pole konečně vejdou celé**.

### Darování ve světě — hranice měst a práce s mapou (6. fáze)
- **Oblast zná obrys svého města.** Tlačítko „Najít hranici“ se zeptá
  OpenStreetMap, nabídne, co našlo, a ty vybereš. Vybraný obrys se uloží
  k oblasti a víc se už nikam nevolá.
- Nabídka je řazená od nejmenšího: na „Zlín“ je první **město Zlín**, ne
  Zlínský kraj — a rozdíl je vidět, protože u každé možnosti je napsané,
  co to je a z kolika bodů se skládá.
- **Náhodný rozhoz míří dovnitř hranice.** Kruh o poloměru 2,5 km kolem
  Zlína je z půlky kopec a pole; teď kusy padnou do města. Poloměr zůstal
  jako záloha pro oblast bez hranice.
- Formulář oblasti má **náhledovou mapu** se středem, poloměrem a hranicí,
  která sleduje, co zrovna píšeš.
- **Mapa úkrytů má dva seznamy**: vlevo kusy bez pozice, vpravo umístěné.
  Umístěný kus tak nezmizí — dá se vybrat a překlepnout jinam, nebo mu
  pozici úplně zrušit a vrátit ho do fronty.
- Značky v mapě jsou **čtyřlístky** obarvené podle stavu, ne pouhé tečky —
  stejný tvar, jaký má nález na veřejné `/mapa`.
- **Texty v dialogu kusu jsou předvyplněné textem sady.** Upravovat se dá
  rovnou, změněné pole se označí jako *upraveno* a jde vrátit ze sady —
  po jednom nebo všechny naráz. Co zůstane shodné se sadou, dál sadu
  sleduje, takže pozdější změna vlny se propíše i sem.
- U kusu přibylo **Upravit** jako tlačítko. Klikání do QR kódu bylo hádání
  a stovka karet se u toho překreslovala; dialog teď naskočí okamžitě.
- Hromadně nad výběrem jde **odkrýt nebo skrýt nápovědu**.
- Formuláře v „Kusech“ i „Oblastech“ konečně lícují — jednořádkové prvky
  mají jednu výšku a řádek z pole, výběru a tlačítka sedí na pixel.

### Darování ve světě — tisk kartiček (5. fáze)
- **Text pod QR kódem** — druhý řádek kartičky, pod samotným kódem. Výchozí
  u sady, přepsatelný u jednoho kusu, se sloupcem v tabulce. Prázdný
  znamená, že pod kódem není nic a kartička je o ten kus nižší.
- **Velikost tisku** se nastavuje u sady a jednotlivý kus si ji smí
  přepsat. Taky je v tabulce a bere „4,5“ i „45 mm“… tedy „4,5 cm“.
- **Tiskový arch (PDF)** z vybraných kusů, nebo ze všech, co zrovna
  procházejí filtrem. Kartičky se skládají po řádcích, takže jeden kus
  s jinou velikostí nerozhodí zbytek stránky.
- Volitelná **mezera** mezi kartičkami (0–12 mm) na nůžky a laminovací
  okraj, a **ořezové linky** buď jako rohové značky mimo kartičku, nebo
  jako rámeček kolem ní — nebo žádné.
- Volitelně se vedle každé kartičky vytiskne **drobné číslo nálezu**.
  Pomůcka na rozdělení kusů mezi tým; po ustřižení na kartičce nezůstane.
- U velké dávky se dopředu řekne, kolik to bude megabajtů a minut.
  Skládá se to v prohlížeči — jinak by z tiskárny vylezl prázdný
  čtvereček místo 🍀 v titulku.
- Formulář sady i seznam kusů přestaly být rozházené: tiskové věci mají
  vlastní pruh, filtry drží svoje šířky a dialog kusu se konečně kreslí
  **nad mapou** místo pod ní.

### Darování ve světě — tabulka a nápovědy (4. fáze)
- **Celá sada se stáhne jako xlsx** a po úpravě v Excelu nahraje zpět.
  Sto kartiček se dá vyplnit hromadně místo proklikávání — souřadnice
  nasbírané v mobilu, texty, stavy, kdo umísťuje.
- Tabulka učí sama sebe: u stavu, člena týmu a oblasti jsou rozbalovací
  seznamy, uvnitř souboru je list **Návod** a poslední tři sloupce
  (odkaz, počet naskenování, kdy byl nalezen) jsou jen ke čtení.
- Řádky se párují **podle čísla nálezu**, ne podle pořadí, a sloupce se
  poznávají podle názvu — přeházet je nebo pár smazat nic nerozbije.
  Prázdná buňka u textu pořád znamená „převzít ze sady“.
- Import je **všechno nebo nic**: neznámý stav nebo nečitelné souřadnice
  zastaví celý soubor a vypíšou se i s číslem řádku. Co projde, projde
  v jedné transakci. Čísla mimo sadu, neznámé oblasti a jména mimo tým
  se nahlásí zvlášť. Nahrání nezměněného exportu nedělá nic.
- Souřadnice se čtou i v **DMS a z odkazů z Mapy.cz nebo Google Maps**
  — `49°13'28.2"S 17°40'16.1"V` i `49.2245, 17.6711` skončí stejně.
- **Nápověda k hledání**: u kusu se dá napsat text a zvlášť ho zveřejnit.
  Teprve pak se ukáže na detailu toho čtyřlístku ve sbírce. Ven jde
  výhradně ta věta — ne poloha, ne stav, ne kdo ji schoval.
- Náhledy QR v mřížce se natahují po čtyřicítkách místo jednoho dotazu
  na kartičku; u stovky kusů to je rozdíl mezi jedním čekáním a sto.

### Darování ve světě — mapa úkrytů (3. fáze)
- Ke každé oblasti přibyla **mapa se značkami úkrytů**, obarvenými podle
  stavu kusu (připravený / vytištěný / schovaný / nalezený). Přejetím
  značky se ukáže číslo, stav, kdo ho umístil a kolikrát byl naskenován.
- **Umísťování kliknutím**: vlevo je seznam kusů oblasti — ty bez pozice
  jsou nahoře, protože právě kvůli nim se jde ven. Vybereš kus, klikneš
  do mapy, a výběr sám přeskočí na další nenastavený. Rozmístit celou
  dávku je pak klik–klik–klik bez vracení se do seznamu.
- Kliknutí na značku kus vybere (místo aby ho přesunulo), takže se dá
  rovnou opravit pozice existujícího úkrytu.
- V mapě je čárkovaně vidět **poloměr pro náhodný rozhoz** té oblasti.
- Mapa žije **jen v adminu**. Souřadnice úkrytů se nikdy neobjeví na
  veřejné stránce ani na landing page — jinak by se z náhodného nálezu
  stal nákupní seznam.

### Darování ve světě — správa sad (2. fáze)
- Na `/admin/qr` přibyla třetí záložka **Darování ve světě**. Je to
  rozcestník: vypíše sady s počty podle stavu a s odkazem na jejich
  správu na `/admin/qr/darovani/<id>` — vlastní adresa, dá se poslat
  odkazem nebo si ji otevřít v mobilu v terénu.
- **Správa sady** má texty a tým, oblasti a kusy. Texty sady jsou výchozí
  pro všechny kusy; prázdné pole u kusu znamená „zdědit“, takže přepsání
  textu akce se propíše všude, kde není přepsáno ručně.
- **Tým**: u sady je seznam lidí, kteří rozmisťují (předvyplněno Magďul +
  Pali, Míša, Leonka, Já) a u každého kusu se vybírá, kdo ho umístí —
  jednotlivě i hromadně nad výběrem.
- **Oblasti** (města) si drží střed mapy, přiblížení a poloměr pro
  náhodný rozhoz. Souřadnice se zadávají v jakémkoli běžném formátu.
  Tlačítko **Rozhodit** náhodně rozmístí všechny kusy oblasti, které
  ještě pozici nemají — rovnoměrně podle plochy, ne nahuštěně u středu.
- **Kusy** se přidávají čísly a intervaly (`30001-30111`); přidají se jen
  ta, která ve sbírce existují a ještě v žádné sadě nejsou, zbytek se
  vypíše. Zobrazují se jako mřížka se **skutečnými náhledy QR** — vykreslí
  se postupně, takže sto kódů nezdrží otevření stránky.
- Stav kusu (**připravený → vytištěný → schovaný → nalezený**), oblast
  i přiřazení jdou měnit hromadně nad zaškrtnutým výběrem.

### Darování ve světě — základ (1. fáze)
- Nový datový model pro **sady čtyřlístků rozmisťovaných v reálném světě**:
  sada (vlna, společná filozofie a výchozí texty) → oblast (jedno město,
  jedna mapa) → kus (jedna kartička). Počítá se s dalšími vlnami.
- **Landing page `/d/<uuid>`** po naskenování kartičky. Není nikde
  odkazovaná, má `noindex`, je v robots.txt a test hlídá, že se nedostane
  do sitemapy. Ukáže nadpis, text a bonusový blok, pak dvě tlačítka —
  na detail čtyřlístku a na hlavní stránku. **Žádné automatické
  přesměrování.** Poloha úkrytu se na ní nikdy neobjeví.
- Texty jsou **česky i anglicky** a vybírají se podle prohlížeče, s
  přepínačem dole. Chybějící anglický text spadne na češtinu — a to po
  jednotlivých polích, takže sada přeložená jen v nadpisu pořád ukáže
  český text.
- Každý kus může přepsat cokoli ze sady (nadpis, text, bonus, titulek
  a vzhled QR, obrázek, nápovědu); prázdné pole dědí, takže přepsání
  textu akce se propíše všude, kde není přepsáno ručně.
- **První naskenování** kus automaticky označí jako nalezený a zapíše
  čas. Skeny se logují jen s časem, bez IP a bez čehokoli o návštěvníkovi.
- Nový **parser GPS**, který bere všechny běžné tvary — desetinné stupně,
  DMS s českými i anglickými písmeny světových stran (pozor: „S" je česky
  sever, anglicky jih — pozná se to podle druhé složky páru), stupně
  s desetinnými minutami, desetinnou čárku i vložený odkaz z Mapy.cz nebo
  Google Maps. 10 testů.

### Trackovací odkazy hlídané proti sitemapě, seznam QR nálezů rozdělený
- Odkazy `/go/`, `/n/` (a připravované `/d/`) v sitemapě nikdy nebyly, ale
  teď to hlídá **test** — dokázal jsem si, že když se do sitemapy nějaký
  takový odkaz vloudí, test spadne. Navíc obě přesměrování posílají hlavičku
  `X-Robots-Tag: noindex` a `/d/` přibylo do robots.txt. Tři zámky: crawler
  by jinak dostal adresář kódů, které se mají hledat ve fyzickém světě, a
  ještě by nafoukl počty naskenování.
- Seznam v záložce **QR nálezů** je nově rozdělený na tři stálé sekce —
  *Darované*, *Ostatní* a *Zrušené* — místo jednoho seznamu za přepínačem.
  Každá se zobrazí i prázdná, takže nezmizí bez vysvětlení.
- Sekce *Darované* pojme na výšku **22 řádků** (dřív ~6,5), protože právě
  z ní se tisknou kartičky.

### Odkud nález je, přímo v seznamu i na dlaždici
- **Seznam na `/sbirka`:** titulek je nově „🍀 #123" a hned za ním stojí
  **vlaječka, stát a město** — např. „🇨🇿 Česko · ZLÍN".
- **Dlaždice:** vlaječka státu je vedle ikonky prokliku na mapu, takže je
  vidět i bez najetí myší. Proužek po najetí má nově druhý řádek se státem
  a městem a celý je jednou barvou — stejnou zelenou jako datum a čas — a
  tučně.
- Údaje se skládají z dat, která stránka už načítá kvůli filtrům, takže
  přehled nestál žádný dotaz navíc.

### Dlaždice na /sbirka mají detail po najetí myší
- Po najetí na dlaždici vyjede zespodu proužek s **číslem a ID lokace, GPS
  souřadnicemi a vzdáleností od Safrona včetně světové strany**. Když myš
  odjede, zase se sbalí. Je to čistě CSS — na stránce se stovkou dlaždic
  nepřibyl žádný stav k hydratování — a reaguje i na klávesové zaměření.
- ID lokace se podle délky zmenšuje (kódy sahají od 12 do ~50 znaků), aby
  se vždy vešlo na jeden řádek a proužek nevytlačilo z fotky.
- Anonymizované nálezy proužek nedostávají vůbec: jejich souřadnice
  i vzdálenost jsou z principu prázdné a identita lokality je přesně to,
  co se skrývá.
- **Světová strana přibyla i do seznamu** na `/sbirka` — např. „22,7 km od
  Safrona · SV", s celým názvem směru v tooltipu. Používá se stejný výpočet
  oktantu jako u růžice na `/statistiky`, takže směr sedí na obou stránkách.
- V titulku `/lokality` zmizelo poslední „nálezů" ve prospěch 🍀.

### Oprava: modré prvky svítily v tmavém režimu
- Tmavý režim přebarvuje celé palety (zelená, fialová, růžová, jantarová,
  smaragdová) — jen **modrá tam chyběla**. Modrý řádek rodičovské lokality na
  `/lokality` proto na skoro černé stránce svítil jako světlý pruh a text
  v něm byl tmavý na světlém. Modrá teď má tmavou variantu podle stejného
  receptu jako ostatní barvy: kontrast textu **14,5:1**, odznaku **8,9:1**.
- Týkalo se to i dalších míst, kde se modrá používá — odznaků rodič/potomek
  v `/admin/files/maps` a informačních štítků.
- Světlý a čtyřlístkový režim zůstávají beze změny.

### Přerovnaný řádek v seznamu lokalit
- Řádek na `/lokality` má nově pevné pořadí, takže se dá číst po sloupci:
  **1. řádek** číslo lokace, ID lokace a GPS · **2. řádek** popis lokality ·
  **3. řádek** plocha, hustota a vzdálenost od Safrona. Popis dřív sdílel
  první řádek s kódem a stejně se v půlce případů zalomil, takže se žádné
  dva řádky nelámaly na stejném místě.
- **Všechny odznaky jsou na jednom místě** v pravém horním rohu — počet
  dílčích částí, tvar, „zaniklá", „anonymizovaná" i reálná fotka. Na mobilu
  se přesouvají jako poslední řádek pod tlačítka, kde je na ně místo.
- **Náhledový obrázek vyplňuje celou výšku řádku** — dřív měl pevnou výšku
  a pod delšími řádky zůstávala prázdná plocha.
- Šipka pro rozbalení má konečně dělící čáru a vlastní proužek, jak to má
  ikonka mapy v seznamu na `/sbirka`. (V minulé dávce se ta úprava kvůli
  chybě v mém skriptu nezapsala, i když jsem ji hlásil jako hotovou.)

### Seskupení anonymizovaných lokalit a přehlednější seznam map
- **Oprava `/lokality`:** anonymizované lokality se neseskupovaly pod svého
  rodiče a jejich počty nálezů se nesčítaly za dílčí části. Dotaz jim záměrně
  zahazoval vazbu na rodiče — jenže **kód anonymizované lokality je veřejný
  a rodiče stejně pojmenovává** („…_001-A" pod „…_001"), takže se tím nic
  neskrývalo, jen se rozbilo seskupení a sčítání. Vazba se nově vrací;
  souřadnice, mapa, poznámka i tvar zůstávají skryté jako dřív.
- Pod seznamem lokalit přibyl odkaz **Zpět nahoru**.
- Šipka pro rozbalení řádku má dělící čáru a vlastní proužek, stejně jako
  ikonka mapy v seznamu na `/sbirka` — dřív splývala s pozadím řádku.
- **`/admin/files/maps`:** mapy s dílčími částmi se nově **seskupují** —
  rodič má modrý řádek a odznak „rodič +N", potomci jsou odsazení pod ním.
- Přibylo **řazení podle čísla nebo ID lokace, vzestupně i sestupně**
  (výchozí vzestupně podle čísla). Seskupení se zachová — potomci jdou vždy
  hned za svým rodičem.
- Indikátor **polygon / bod / bod s poloměrem** je teď barevný odznak
  s ikonkou místo slova schovaného mezi městem a plochou.
- **Oprava:** vymazání textu ve vyhledávání seznam neobnovilo — křížek
  v poli je součást prohlížeče a formulář neodešle. Přibyl proto odkaz
  „Zrušit hledání", který funguje.
- **`/statistiky`:** z panelu „První a poslední 🍀" zmizely podtitulky
  „První"/„Poslední" — po sloučení poloviny s panelem už jen opakovaly to,
  co říká nadpis panelu a pořadí zleva doprava.

### Přehlednější seznam lokalit a sjednocený panel prvního/posledního nálezu
- **`/lokality`:** kód lokality se v řádku tiskl dvakrát — tučně v titulku
  a ještě jednou drobně o řádek níž. Drobný zmizel a uvolněné místo dostala
  **vzdálenost od Safrona**, takže je ten řádek nově „plocha · hustota ·
  vzdálenost".
- Tlačítka *Detail lokality*, *Zobrazit na mapě* a *Zobrazit nálezy lokality*
  jsou zarovnaná doprava, takže tvoří sloupec místo aby začínala tam, kde
  zrovna skončí počet nálezů.
- **Mapa, která má dílčí části, má nově modré pozadí** — odliší se tak od
  svých zelených potomků i od fialové (anonymizovaná) a růžové (zaniklá).
- Odznaky **tvaru (polygon / bod / bod s rádiusem) a počtu částí** se
  přesunuly do pravého horního rohu řádku. Dřív plavaly v titulku podle toho,
  jak dlouhý byl kód a název, takže se nedaly číst po sloupci.
- **`/statistiky`:** panel „První a poslední 🍀" už není bílý rámeček se dvěma
  šedými rámečky uvnitř — obě poloviny s panelem splynuly a barvu podkladu
  převzal celý panel. Zarovnání obsahu zůstalo.

### Doladění statistik a filtrů v QR seznamu
- **Statistiky:** „Nejdelší série dnů s nalezeným 🍀" se přesunula z kalendářní
  sekce (kde visela vedle přepínačů teplotní mapy) do panelu „Odhadovaná doba
  sbírání" jako samostatný řádek přes celou šířku nad čárou oddělující
  „Průměrné tempo v roce". Sedí tam líp — odpovídá na stejnou otázku jako
  zbytek panelu, tedy jak bylo sbírání rozložené v čase.
- Titulky panelů „První a poslední 🍀" a „Nejvýše nalezené 🍀" jsou nově na
  ose panelu, ne na ose zbylého místa vedle přepínače. Dřív se o půlku šířky
  přepínače posouvaly doleva; přepínač zůstal, kde byl.
- **`/admin/qr`:** seznam nálezů umí hledat i **v poznámce** (bez ohledu na
  diakritiku — „zahrade" najde „zahradě") a **řadit podle čísla nálezu**
  přepínačem Nejnovější / Nejstarší. Výchozí je nejnovější, protože sbírka
  jenom roste a tisknou se hlavně čerstvé přírůstky.

### QR kódy: dvě záložky, sbalitelný seznam s výběrem a rušení kódů
- `/admin/qr` je rozdělená na **dvě záložky** — „QR nálezů" a „QR stránek".
  Každá si nese vlastní počty aktivních kódů a naskenování, takže se čísla
  z obou světů nemíchají.
- **Seznam nálezů je sbalitelný a filtrovatelný**: hledání podle čísla,
  přepínač „skrýt nenaskenované" a Darované / Vlastní / Všechny. Místo
  stránkování má omezenou výšku s vlastním posouváním, aby ho šlo přeskočit
  i při tisících řádků.
- **Zaškrtávání v seznamu a pole „Čísla nálezů" jsou jedna věc.** Zaškrtnutí
  řádku číslo do pole přidá, ruční dopsání čísla řádek zaškrtne. Vevnitř je
  to jediný řetězec, takže se ty dva pohledy nemají jak rozejít.
- Díky tomu zmizela tlačítka „Vyplnit všechny darované" a „Přidat do
  seznamu": čísla, která v seznamu ještě nejsou, se **přidají sama při
  stažení** (idempotentně, duplicitu neumí vytvořit ani opakované stažení).
- **Zrušení QR kódu** — kód se přesune do sekce „Zrušené" a přestane se
  započítávat. Kartička ale dál funguje: `/n/<číslo>` pořád vede na detail
  nálezu, jen bez sledování. Rušit i obnovovat jde kdykoli.
- **Vynulování počtů naskenování** u jednotlivého nálezu i hromadně, obojí
  s potvrzením a záznamem do auditu.
- V seznamu je nově vidět **poznámka nálezu z LSP** a **plné datum s časem**
  (lokalita zmizela — v adminu není k ničemu). Poznámky se tu ukazují
  proto, že je to přihlášené admin rozhraní; veřejný web je dál čte jen
  přes `anonymize()`.
- Náhled dostal **širší sloupec** — dvanácticentimetrový kód se do něj
  vejde, místo aby se ořízl.

### QR kódy nálezů: hromadná tvorba, trackování a tisk v centimetrech
- `/admin/qr` je nově rozdělená na **dvě oddělené sekce**, aby kódy na
  stránky a kódy na nálezy nesplývaly.
- **QR nálezů** se dělají hromadně: zadá se číslo, seznam čísel nebo
  interval (`1, 5-9, 12`), případně se jedním tlačítkem předvyplní všechny
  darované nálezy. Formulář průběžně hlásí, kolik čísel existuje a která ne.
- Kód míří na **`https://ctyrlistkoteka.cz/n/<číslo>`**, což zapíše sken
  (jen čas, žádná IP) a přesměruje na detail nálezu. Adresa je pro dané
  číslo **trvalá** — dotisk kartičky vyjde vždy stejně a už rozdané
  kartičky platí dál. To je hlavní důvod, proč tu není náhodný token jako
  u stránkových QR: kartička k darovanému čtyřlístku je fyzická věc
  v cizích rukou.
- **Velikost v centimetech** s fyzicky přesným náhledem. Protože prohlížeč
  počítá 1 cm jako 37,8 px a skutečný monitor bývá o 10–20 % jinde, jde
  obrazovku jednorázově zkalibrovat podle platební karty (8,56 cm);
  nastavení se ukládá na server, ne do prohlížeče. Vedle náhledu je
  centimetrové pravítko a údaj, jak velký bude jeden bod v milimetrech —
  se zeleným / oranžovým / červeným hodnocením čitelnosti.
- **Volba hustoty** (Hustý / Střední / Kompaktní = korekce H / Q / M).
  U každého stupně se ukazuje **skutečný** počet bodů pro danou adresu:
  u čísel nálezů to je 33² a 29², takže je vidět, že „Kompaktní" nic
  nepřidá oproti „Střednímu" — a ten má víc rezervy. Výchozí je proto
  **Střední**: 29 bodů místo 33 znamená o pětinu větší (a lépe čitelné)
  body při stejné velikosti tisku, a smajlík uprostřed se tam pořád
  vejde. Obrázek uprostřed ukusuje z bodů, které nemá co dopočítat,
  takže se při nízké korekci vynechá (formulář na to upozorní dopředu).
- Stahování otevře dialog s volbou obsahu balíčku: **SVG** (vektor, uložený
  rovnou ve zvolených centimetrech), **PNG** v 300 DPI a **tiskový arch A4**
  s mřížkou kódů a řezacími linkami. Dávka není nijak omezená, nad 500 čísel
  se ale nejdřív zeptá a ukáže odhad času i velikosti.
- Seznam pod formulářem ukazuje **darované nálezy** (výchozí filtr),
  ručně **připnuté** a cokoli, co už někdo naskenoval — s počty skenů za
  7 / 30 dní a celkem.
- **Poslední použité nastavení** (velikost, hustota, titulek, vzhled)
  i kalibrace obrazovky se pamatují, takže další dávka naváže tam, kde
  ta předchozí skončila. Tlačítko vrátí vše na výchozí.
- Tvorba QR je teď na **jednom místě**. Tlačítko „QR" u konkrétní fotky
  v `/admin/files` zůstává a generuje ten samý trackovatelný kód;
  hromadný výběr ve výpisu souborů už negeneruje vlastní ZIP, ale předá
  vybraná čísla do `/admin/qr`, kde jsou všechny volby. Původní serverová
  cesta `/admin/api/qr-zip` (jen PNG, 144 DPI, strop 500) tím zanikla.
- Díky tomu se QR nově rasterizuje **výhradně v prohlížeči**, což je
  podmínka pro 🍀 v titulku: server nemá barevný emoji font a při
  serverovém generování by se na kartičky vytiskl prázdný čtvereček.

### Oprava: časy nálezů byly posunuté o hodinu až dvě
- EXIF `DateTimeOriginal` nenese časovou zónu. Sync ho interpretoval v zóně
  procesu — a ta je na VPS **UTC** — takže nález pořízený ve 20:39 ve Zlíně
  se uložil jako 20:39 UTC, tedy o dvě hodiny později, než se stal.
- **Proč si toho nikdo nevšiml:** většina stránek formátovala čas bez zadané
  zóny, takže ho vypsala zpátky v UTC a chyba se vyrušila. Jen domovská
  stránka a detail nálezu zónu zadávaly správně — proto u téhož nálezu
  ukazovaly 22:39, zatímco seznam 20:39.
- Opraveno na obou stranách zároveň (jedno bez druhého by časy zhoršilo):
  EXIF se ukotví jako pražský čas a **každé** vykreslení dostává zónu sbírky
  explicitně. Převod zvládá i přechody letního času a nezávisí na tom, v jaké
  zóně proces běží.
- Data se opraví jedním SQL příkazem, sync není potřeba. Detekce „jen datum
  bez času" se nově ptá na půlnoc v Praze, ne v UTC.


### Údržba závislostí a úklid mrtvých grafů
- Bump skupiny `minor-and-patch` (14 balíčků). Podstatný je **Next 16.2.12**,
  který nese bezpečnostní 16.2.11 — devět advisories, z toho čtyři High
  (DoS v App Routeru přes Server Actions, obcházení middleware u single-locale,
  dvakrát SSRF přes rewrites a Server Actions na custom serveru). Dál Prisma
  7.9.1, React 19.2.8, recharts 3.10.1, lucide-react 1.28, next-intl 4.13.4.
- **Smazány čtyři nepoužívané Recharts grafy** (`monthly-line`, `yearly-bars`,
  `top-locations`, `category-pie`) i jejich dynamický shim `charts-dynamic.tsx`.
  Neimportoval je nikdo — `/statistiky` dávno kreslí vlastní dlaždice, tabulky
  a heatmapy. Balíček `recharts` zůstává v závislostech kvůli grafu návštěvnosti
  v `/admin/visitors`, což je teď jeho jediné použití.
- S nimi osiřel i zbytek palety: `palette.ts` je zredukovaná na `BRAND`
  (`BRAND_DARK`, `BRAND_LIGHT`, `ANON`, `CATEGORY_COLORS` a `colorFor` nikdo
  nepoužíval), a ze `stats.ts` zmizel typ `MonthlyPoint`.

## 2026-08

### /statistiky: nižší panely a přehlednější geo tabulky
- Růžice měla **čtvercový viewBox**, ale kreslila jen prostřední pás — třetina
  výšky byla prázdná. Protože se SVG roztahuje na šířku sloupce, ta prázdnota
  se propisovala do výšky karty (a přes mřížku i do sousední karty s výškou).
  Ořezáno na skutečný obsah.
- Tabulky **Podle států** a **TOP 10 měst** už nemají sloupečky — jeden výlet
  přebíjí ostatní o dva řády (Ratiboř ~22 000 proti 14 v Praze), takže jeden
  sloupec byl plný a zbytek prázdný. Číslo řekne totéž.
- Obě tabulky umí přepnout na **počty lokalit** místo nálezů. To je
  vyrovnanější pohled — říká, kde jsi byl, ne jak štědré bylo jedno pole.

### /statistiky: spolehlivější rekordy a poznámka o časové zóně
- Do panelu **Nejvzdálenější/Nejbližší 🍀** (i do růžice) se nepočítají
  **odchýlené nálezy** — jejich GPS neodpovídá lokalitě, a u „nejbližšího" se
  rozhoduje na metrech, takže jeden špatný fix by vyhrál. Stejné pravidlo jako
  barevné tóny na `/mapa`.
- Do statistiky **Ve dne** se nepočítají nálezy se stavem **Bez GPS** a
  **Bez fotky** — ty se obvykle fotí až později a jinde, takže jejich čas není
  důkazem denní doby.
- Titulky se mění podle přepnutí: „První a poslední 🍀 v roce" / „ve dne".
- U nadpisu stránky přibyla ⓘ s upozorněním, že se **všechno počítá
  v Safronově časové zóně (Praha)**, ne podle zařízení návštěvníka. Nález
  z 23:40 v Praze se tak nikomu nepřeklopí do dalšího dne.
- Přepínač v rohu je řádek, ne absolutně položený prvek — v užším sloupci
  přetékal přes titulek („NEJVZDÁL…").

### Doladění panelů na /statistiky
- Přepínače u **První a poslední 🍀** a **Nejvýše/Nejníže nalezené 🍀** sedí
  vpravo nahoře, nezávisle na titulku — nepřidávají panelu výšku. Na úzkém
  displeji se pod titulek vrátí, aby ho nepřekrývaly.
- Pořadí přepínačů zleva doprava: **Nejbližší → Nejvzdálenější**,
  **Nejníže → Nejvýše**, **Ve dne → V roce → Celkově**. Výchozí zapnutí se
  nemění (nejvzdálenější, nejvýše, celkově).
- Z růžice zmizela kružnice i popisek pod ní — paprsky se popisují samy a
  přepínač karty už říká, který konec je zobrazený.

### Růžice vzdáleností: osm směrů, vypsaná čísla
- Růžice **nekreslí tvar podle vzdálenosti**. Sbírka sahá od metrů (vedlejší
  ulice) po tisíce kilometrů (Japonsko), takže lineární poloměr sedm z osmi
  paprsků stáhl do středu a nakreslil jediný trn. Logaritmus by obrázek
  spravil za cenu délek, které nic neříkají — proto (rozhodnutí vlastníka)
  žádný tvar: **stejně dlouhé paprsky a u každého vypsaná vzdálenost**.
- Rekordní směr má silnější paprsek, tučný popisek a jeho směr se opakuje
  u hlavního čísla. Směry bez nálezu jsou zašedlé s pomlčkou.
- Čísla v růžici jsou hrubší než hlavní údaj (nad 100 km bez desetinných
  míst), aby se osm popisků vešlo; tooltip nese přesnou hodnotu.
- Vzniklo jako samostatná komponenta `DistanceRose` — kompas v sekci
  „Odchýlení" zůstal beze změny, tam proporcionální tvar dává smysl.

### Růžice vzdáleností ukazuje osm skutečných nálezů
- Růžice v panelu Nejvzdálenější/Nejbližší už neukazuje počty a průměry, ale
  **osm konkrétních nálezů** — v každém světovém směru ten nejvzdálenější
  (resp. nejbližší, podle přepnutí). Průměr byl tvar, se kterým se nedalo nic
  dělat; „ten nejdál tímhle směrem" je nález, který se dá otevřít.
- Nález, který drží celkový rekord, je v růžici **zvýrazněný** a jeho směr se
  píše i k vzdálenosti („1 725 km od Safrona (západ)").
- Titulek a přepínač se přesunuly **dovnitř levé části**, takže růžice využije
  celou výšku panelu a zbytečně ho neprodlužuje.
- Komponenta růžice umí nově jednosériový režim (`count: null` u všech bodů);
  sekce „Odchýlení" ji používá beze změny dál se dvěma sériemi.

### Vzdálenosti se měří od domovského bodu, ne od mapy 00001
- Celý web (`/sbirka`, `/lokality`, sekce „Vzdálenosti", panely na
  `/statistiky`) počítá vzdálenosti od **domovského bodu autora** — místa, na
  které je `/mapa` výchozí. Popisky nově říkají „od Safrona".
- Zavedena samostatná konstanta `DISTANCE_ORIGIN_LOCATION_ID`. Dosud tuhle
  roli plnilo `DEFAULT_LOCATION_ID`, které má **i druhý význam** — zástupná
  lokalita u anonymizovaných nálezů. Přepsání jedné konstanty by tiše
  přesunulo i anonymizaci, což by byla bezpečnostní chyba, ne kosmetika.
- **Bez migrace dat** — žádná vzdálenost se neukládá, počítá se za běhu.
  Když počáteční lokalita v DB chybí, vzdálenosti se nezobrazí a nic se
  nerozbije (ověřeno).
- Zbývá volitelnost přes `/admin`.

### /statistiky: růžice vzdáleností a jednotný počátek měření
- Panel **Nejvzdálenější / Nejbližší 🍀** měří **obě** hodnoty od domovského
  bodu autora (lokalita 158). Dřív byla „nejvzdálenější" od mapy 00001 a
  „nejbližší" od Safronuse, takže přepínač porovnával nesrovnatelné.
- Do panelu přibyla **růžice vzdáleností** v pravé třetině — kolik nálezů leží
  v každém světovém směru od domovského bodu a jak daleko průměrně. Používá
  tutéž komponentu jako růžice v sekci „Odchýlení", jen s jinými daty.
- Zbytek webu (řádky `/sbirka`, `/lokality`, sekce „Vzdálenosti") měří dál od
  mapy 00001 — sjednocení je naplánované zvlášť, viz `docs/architecture.md`.

### Oprava: nálezy „Bez GPS" měly souřadnice z EXIFu
- Nález se stavem **BEZGPS** znamená „nevíme, kde se našel" — fotka bývá
  pořízená až po utržení jinde. Přesto se jeho EXIF GPS zapisovala do DB,
  takže se kreslila značka v mapce lokality, svítil proklik na `/mapa` a
  ukazovaly se souřadnice (např. nález 7524; nález 843 to měl správně).
- Nešlo o kontrolu u zápisu: **stav BEZGPS se rozhoduje až po něm**, protože
  autoritativní je `LokaceStavyPoznamky.json` — nález může být BEZGPS, aniž by
  to stálo v názvu souboru. Řešeno sweepem na konci meta fáze syncu, který
  souřadnice takovým nálezům umaže a nahlásí `meta.gps_cleared`. Opraví to
  i řádky z dřívějších synců; rychlá cesta je `pnpm sync --only=meta`.
- Lokalitu si nález **ponechá** — patří k místu, jen ho v něm neumíme
  zapíchnout.

### Svěžest statistik i po admin akcích
- Admin akce, které mění data pod agregacemi (rekordní nález, mazání výřezů,
  anonymizace z `/admin/checks`, tabule rozdaných), volaly jen
  `revalidatePath`, takže `/statistiky` po nich mohly být až 10 minut pozadu.
  Nově shazují i značku `stats`, stejně jako to dělá sync.

## 2026-07

### /statistiky: přepínatelné rekordní panely
- **První a Poslední 🍀 sloučeny do jednoho panelu** přes celou šířku, se
  třemi pohledy: **Celkově** (jako dosud), **V roce** (nález nejblíž začátku
  a konci kalendářního roku napříč všemi roky — tedy „nejdřív na jaře" a
  „nejdéle na podzim") a **Ve dne** (nejranější a nejpozdější čas).
- Panel vzdálenosti umí přepnout na **Nejbližší 🍀** — a to schválně od
  **domovského bodu autora** (lokalita 158, na kterou je `/mapa` výchozí), ne
  od mapy 00001. „Nejdál od začátku sbírky" a „nejblíž k mému stolu" jsou dva
  různé příběhy.
- Panel výšky umí přepnout na **Nejníže nalezené 🍀**.
- **Past s časem:** nálezy, kterým EXIF nesl jen datum, leží přesně na půlnoci
  UTC (sync je počítá jako `date_only_exif`). Do žebříčku „ve dne" by se
  nahrnuly na první místo a nic neřekly — jsou proto vyloučené. Když v celé
  sbírce žádný čas není, záložka „Ve dne" se vůbec nenabídne.
- Opraven **placeholder během načítání** — ukazoval tři dlaždice ve starém
  rozvržení, takže po dopočtení stránka poskočila.

### /statistiky: doladění dlaždic a přepínače
- Dlaždice **2×2** místo 3+1 — čtvrtá karta zůstávala trčet sama na druhém
  řádku. Nahoře „kdy" (První / Poslední 🍀), dole „kde" (Nejvzdálenější 🍀 /
  Nejvýše nalezené 🍀).
- Karta **„Nejvýše nalezené 🍀"**: u výšky je ⓘ s vysvětlením, odkud se bere;
  místo popisu lokality je **vlaječka + stát · město + číslo lokality**
  (popis se lámal do tří řádků a o poloze říkal míň); tlačítko vede na
  `/sbirka` filtrovanou podle lokality a **nese rovnou počet 🍀**.
- Přepínač v Top 10 lokalit je na mobilu **rozbalovací seznam** — čtyři
  popisky se pod 640 px lámaly do rozházených dvou řádků. Na širších
  displejích zůstala řada tlačítek.

### /statistiky: nadmořská výška — žebříček i dlaždice
- Nová záložka **„Podle nadmořské výšky"** v Top 10 lokalit a dlaždice
  **„Nejvýše položené místo"** vedle První / Poslední 🍀.
- Výška se **nebere z fotek**. Změřeno na 29 068 reálných snímků: uvnitř jedné
  lokality se prostřední polovina měření rozchází o 0,6–12 m a jednotlivá
  měření ujedou i o 400 m (studený GPS fix). Bere se proto z **výškového
  modelu** ve středu lokality — sloupec `locations.altitude_m`, plněný
  jednorázovým `scripts/fetch-elevations.ts`.
- Ověřeno proti sobě: model dal pro ratibořské pole 459,8 m, mediány z EXIFu
  445,7–463,2 m. Dvě nezávislé metody v rozmezí pár metrů, žádný systematický
  posun.
- Dlaždice je záměrně o **místě, ne o nálezu** — jediná fotka je na určení
  „nejvyššího 🍀" příliš nepřesná.
- Žebříček **slévá podlokality pod rodiče** (jinak by sedm dílů ratibořského
  pole zabralo sedm z deseti míst, a to rozdíly menší, než je chyba modelu),
  vynechává anonymizované i NEZNÁMOU.
- Skript je **vědomá výjimka z pravidla „neposílej data třetím stranám"**,
  schválená vlastníkem: běží ručně, ne za provozu, a posílá jen souřadnice
  nezanonymizovaných lokalit, které jsou stejně veřejné na `/mapa`.
- Při té příležitosti opraveno, že se v Top 10 lokalit názvy nelokalizovaly —
  na anglické verzi tam zůstávala čeština.

### /statistiky: vlaječky států, správné názvy zemí, sevřenější panely
- **Názvy států se berou z `Intl.DisplayNames`**, ne z ruční tabulky. „Gruzie"
  se ukazovala jako „Georgia" prostě proto, že v `CZECH_NAMES` chyběla — a
  stejně na tom byla většina zemí na mapě světa („Fiji", „Kazakhstan",
  „W. Sahara"…). Teď je správně česky i anglicky všech 236 zemí datasetu.
- Nový `src/lib/countryCodes.ts` mapuje **číselný ISO kód → alpha-2** (dataset
  Natural Earth klíčuje čísly, `Intl` i vlajky chtějí alpha-2). Tabulka je
  vygenerovaná a ověřená: 191 položek spárováno přes anglické názvy z ICU,
  zbylých 45 (zkratky typu „Bosnia and Herz.") domapováno podle čísla a každá
  zkontrolována. Pět útvarů bez ISO kódu (Somaliland, N. Cyprus…) zůstává na
  původním anglickém názvu.
- U států v „Podle států" přibyly **emoji vlaječky**. Na Windows se místo
  vlajky ukáže dvojpísmenný kód — jejich emoji font vlajky nemá.
- **Dlaždice s počtem lokalit** má slovo „lokalit" na řádku s číslem, stejně
  jako dlaždice s počtem 🍀 vedle ní.
- Panely **První / Poslední / Nejvzdálenější 🍀** zeštíhlely: zmizel kód a
  popis lokality (v té šířce se stejně ořezával a odkaz na nález ji uvádí
  celou) i číslo nálezu z pravého horního rohu (nese ho tlačítko „Otevřít 🍀
  #N" pod ním). Titulek i obsah jsou na střed, obsah navíc svisle uprostřed
  mezi titulkem a tlačítky. Vzdálenost od mapy #00001 zůstala.

### EN: názvy lokalit už nezůstávají česky
- Překlad popisku mapy z `/admin/translations` se **nově používá i jako
  anglický název lokality**. Dosud se uplatnil jen na dvou stránkách, takže
  i po pečlivém přeložení viděl anglický návštěvník na `/en/lokality` přes
  dvě stě českých názvů — a totéž na `/mapa`, v řádcích `/sbirka`, na
  `/statistiky` i ve widgetu na domovské stránce.
- Příčina: `sync` zapisuje manifestový `popis` **do dvou sloupců** —
  `location_maps.description` (překládaný) a `locations.display_name`
  (nepřekládaný). Obě řádky přitom nesou totéž číslo lokace, takže dohledání
  překladu je triviální.
- Řešeno v **dotazové vrstvě** (`src/lib/locationNameI18n.ts`): každé DTO
  s `displayName` projde resolverem, takže to chytne všech deset míst naráz
  a nové stránky to dostanou zadarmo. Bez překladu zůstává čeština.
  Na `cs` je resolver identita a soubor s překlady se vůbec nečte.
- Filtr na `/sbirka` je `unstable_cache`d bez locale v klíči (agregace jsou
  pro všechny stejné) — labely se proto lokalizují až v obalu za cache, aby
  se práce nezdvojnásobila a zároveň se jazyky nemíchaly.

### Drobnosti: dlaždice na domovské stránce a jubilejní panely
- **Domů** — dlaždice s počtem 🍀 je vycentrovaná i svisle. Jakmile jsou
  všechny nálezy nahrané, zmizí z ní řádek „(N nahraných)" a jednořádkový
  obsah pak visel u horní hrany nad dvouřádkovými sousedy.
- **/statistiky → Jubilejní 🍀** — panely přepracované: zmizel kód lokality
  (v té šířce se stejně ořízl do nečitelna), zůstalo číslo nálezu a pod ním
  datum s časem, obojí na střed.
  - Stav nálezu je teď **jen ikonka v pravém horním rohu** s tooltipem —
    darovaný srdíčko, anonymizovaný otazník, ztracený, bez GPS, bez fotky,
    bez lokality a gigant mají každý svou. Popisky se berou ze sdíleného
    jmenného prostoru `States`, takže sedí s odznaky na `/sbirka`.
  - **Anonymizované nálezy nově ukazují datum a čas** — kdy se nález našel,
    není to soukromé; skrytý zůstává jen proklik na mapu.
  - Jubilea 111, 666, 1111, 6666 a 11111 si nechala své ikonky, ostatní mají
    před číslem 🍀 (i prázdné dlaždice, ať mřížka drží jednotný vzhled).
- Dotaz na jubilea vrací místo jediného příznaku „darovaný" celý seznam stavů
  (u anonymizovaných prázdný — stavy tam zůstávají skryté jako dosud).

### /admin/import: strop balíčku 2 GB → 4 GB
- Balíček s ~25 000 nálezy se do 2 GB nevešel. Strop je čistě aplikační
  konstanta (`MAX_IMPORT_ZIP_BYTES` + její klientské zrcadlo) — nic v cestě
  celý soubor nebuffuje: nahrává se po 8 MB blocích na byte offset, analýza
  čte jen jména položek a `LokaceStavyPoznamky.json`, commit streamuje položku
  po položce. 4 GB je zvolené proto, že nad ním je ZIP64 povinný.
- Zadokumentovaný **známý strop**: commit je jeden blokující request a Nginx má
  na `/admin/` `proxy_read_timeout 300s`, takže balíček s desítkami tisíc
  souborů může skončit 504, i když server dobíhá. Až na to dojde → vlastní
  `location` blok pro `/admin/api/import/` (ruční krok, Nginx nenasazuje CI).
  Import je idempotentní podle ID, takže po nejasném 504 se dá zopakovat.

### NEZNÁMÁ: doladěný odznak počtu + GPS pryč i ze seznamu
- Odznak u bodu na `/mapa` přepracován: čtyřlístek **20 px** (byl 12 px, kde se
  jeho tmavý obrys slil v blob) a **bez jakéhokoli podkladu** — místo bílé
  pilulky drží čitelnost vlastní bílá záře ikony a bílý halo kolem čísla.
  Počet je tmavý, tučný, **vedle** čtyřlístku; do glyfu se nedává, trojmístné
  číslo by z něj přeteklo. Velikost odpovídá samotnému bodu lokality.
- `/sbirka` u nálezů na 00000 už neukazuje **geografický řádek** (GPS,
  odchylka, „N od výchozí mapy") ani špendlík na mapu — v seznamu i v dlaždici.
  Sjednoceno s detailem nálezu.
- Chip „Zobrazit na mapě" u jediného výsledku míří u těchto nálezů na
  `?focus=0` (bod lokality s počtem) místo mrtvého `?find=N`.
- Opraven další **zero-falsy** případ: `buildMapHref` zahazoval `loc=0`, takže
  filtr na lokalitu NEZNÁMÁ se do mapy nepropsal a ukázala se neomezená.

### Lokalita NEZNÁMÁ: počet na mapě, žádná předstíraná poloha
- **`/mapa`** — bod lokality 00000 dostal k šedému přerušovanému kroužku s „?"
  ještě bílou bublinu s **ikonou čtyřlístku a počtem** nálezů, které tam stojí.
  Jejich vlastní body se nekreslí (poloha neznámá), takže bublina je jediné,
  co je na mapě zastupuje. Ikona je ten samý sprite jako body nálezů.
- **Detail nálezu na 00000** už nikde netvrdí, kde nález je:
  - zmizela **odchylka** i barevný stavový pruh nad mapkou lokality — od čeho
    by se odchyloval, když místo neznáme,
  - v mapce je nález zakreslený **na středu lokality 00000** (neutrálně šedý
    špendlík), ne na svém EXIF GPS,
  - zmizela **GPS pilulka** ve fotce i špendlík „Zobrazit na mapě"
    (`/mapa?find=N` u těchto nálezů stejně nemá co ukázat),
  - a totéž ve **strukturovaných datech**: JSON-LD u nich už neposílá
    `contentLocation.geo` — skrytá GPS by jinak zůstala strojově čitelná.
- Lokalita 00000 se přestala počítat do **žebříčku „N. nejbohatší lokalita"** —
  ani nesoutěží, ani nenafukuje jeho celkový počet. Sjednoceno s výlukou,
  kterou už měly „Top lokalit" na `/statistiky`.

### /admin/sync: progress bary s reálnými čísly
- Nad terminálovým logem přibyly **dva progress bary** (Lokační mapy, Nálezy):
  hotovo / celkem, procenta, kolik zbývá, odhad času a rychlost. Po dokončení
  fáze zezelená.
- Sync nově loguje i **rozsah ID** zpracovaných od minulého výpisu
  (`id_from` / `id_to`), takže panel ukáže „právě nález #2969–#3349". Samotné
  `done=6270` říká jen kolikátý soubor, ne který nález — což byla přesně ta
  chybějící informace. Je to rozsah, ne jedno číslo, protože fáze nálezů běží
  paralelně a v jeden okamžik je jich rozpracovaných víc.
- Bere se to z logu, který panel už tak streamuje — žádný nový endpoint ani
  polling. Starší logy bez `id_from`/`id_to` se parsují dál (ID = null).
- Pozn.: bar u nálezů počítá **soubory** (originály + výřezy), proto je u něj
  ten rozpad vypsaný — ať se 42 650 nečte jako počet nálezů.
- +10 testů parseru na reálných řádcích z produkčního logu.


### Zrušena celá v1 mašinérie u lokačních map
- Po přechodu na v2 zbývalo v `/admin/files/maps` sedm komponent, které
  obsluhovaly už jen „stray" ploché v1 PNG: nahradit soubor, editor popisku,
  přejmenování, označit/obnovit „zaniklé", anonymizace zápisem do PNG tEXt,
  mazání a náhled metadat z názvu souboru.
- Na produkci se ukázalo **207 plochých v1 PNG** (41 MB), které tam ležely od
  migrace — v2 import je aditivní a staré soubory nemaže, sync je ignoruje
  (jede manifestem). Ověřeno, že **všech 207 čísel manifest pokrývá** a jejich
  v2 soubory fyzicky existují; pak přesunuty do `data/.trash/`. Sync po
  přesunu beze změny: `count=286`, `orphan_maps=0`, `reconcile.clean`.
- Tím ta mašinérie ztratila poslední důvod existovat → smazáno 10 souborů
  v `maps/` + osiřelé `lib/admin/{mapAnon,pngTextEdit,anonCascade}.ts`.
  Detail mapy teď staví výhradně na manifestu.

### Zrušen upload na /admin/files/{finds,crops,maps}
- Nahrávání jednotlivých souborů plně nahradil ZIP balíček přes
  `/admin/import` (dvoufázový, s analýzou před zápisem), takže tahle cesta
  zůstávala jako druhá, méně bezpečná varianta téhož — a byla to zrovna ona,
  kterou jsme dnes dvakrát ladili (EXIF čtečka, websocket hlavičky v Nginxu).
- **finds + crops:** smazáno 8 souborů (`upload-{form,action,types}` pro obojí,
  routes `api/upload/{finds,crops}`) + osiřelý `_shared/materialize.ts`.
  Serverové akce `uploadFinds`/`uploadCrops` byly mrtvé už předtím — formuláře
  chodily přes REST routes.
- **lokační mapy:** `upload-{form,action,types}` — ty už byly bez jediné
  reference od přechodu na v2 (formulář zmizel z UI spolu s manifestovým
  přehledem), takže šlo čistě o úklid mrtvého kódu. `MAX_FILE_BYTES` přesunut
  do `replace-action.ts`, jediného zbylého konzumenta.
- **Beze změny zůstává** procházení, mazání, přejmenování i detail na všech
  stránkách a upload reálných fotek darů a lokalit (ty balíček neřeší).
- Nahrávání jednotlivých souborů plně nahradil ZIP balíček přes
  `/admin/import` (dvoufázový, s analýzou před zápisem), takže tahle cesta
  zůstávala jako druhá, méně bezpečná varianta téhož — a byla to zrovna ona,
  kterou jsme dnes dvakrát ladili (EXIF čtečka, websocket hlavičky v Nginxu).

### Nginx: odstraněny websocket hlavičky + pořádná dokumentace
- Z `location /` i `location /admin` na produkci zmizely `proxy_set_header
  Upgrade` / `Connection "upgrade"` / `proxy_cache_bypass`. Next.js v produkci
  websockety nepoužívá a `Connection: upgrade` na každém requestu rozbíjelo
  velké POST uploady do `/admin/api/upload/*` (Safari to hlásilo jako obecné
  „Load failed"). Diagnostikováno už 2026-06-02 (`19c3a47`), ale Nginx půlka
  opravy **ležela nenasazená**, protože config CI nenasazuje.
- `docs/deployment.md` §8 přepsána: varování, že Nginx config je **ruční**
  krok, v čem se šablona liší od živého souboru, bezpečný postup úpravy
  s rollbackem, popis všech `location` bloků a tři pasti (dědičnost
  `add_header`, websocket hlavičky, rate limit vs. prefetch).
- Nové gotchy #20–22 (429/prefetch, `add_header`, websocket hlavičky).
- Šablona označuje blok `/api/` jako **na produkci nenasazený** — aby se
  nezaměňoval za realitu.

### 429 Too Many Requests při běžném procházení
- Nginx limit `burst=40` v zóně `ctyr_main` nestačil na to, co dělá jedno
  načtení `/sbirka`: **27** souborů `/_next/static/` + **až 48 RSC prefetchů**
  (Next.js přednačítá odkazy ve viewportu) + dokument = přes 70 requestů
  během vteřiny → okamžitě 429, hlavně při filtrování.
- **Buildové assety (`/_next/static/`) jsou nově mimo limit** — mají hash
  v názvu, jsou nemměnné a nemá smysl, aby ujídaly rozpočet určený stránkám.
- **`burst` 40 → 200** při zachovaném `rate=20r/s`, takže dlouhodobý strop
  proti scraperům zůstává stejný, jen se toleruje špička.
- Fotky (`/generated/`) limitem neprocházely už dřív, ty problém nedělaly.

### /mapa: NEZNÁMÁ má vlastní místo v hlavičce panelu „Lokality"
- Místo poslední položky v seznamu je teď **chip vpravo v hlavičce panelu**
  (na řádku s počtem lokalit a anonymizovaných): šedý, s „?" a počtem 🍀,
  kliknutím se lokalita zaostří. Šedá ladí s jejím markerem na mapě.
- **Do počtu lokalit v hlavičce se už nezapočítává** a ze samotného seznamu
  vypadla (tím i z jeho vyhledávání) — je dostupná právě přes ten chip.

### 🛑 /sbirka: combobox „Lokalita" tiše zobrazoval jen prvních 200 lokalit
- Seznam měl strop 200 vykreslených položek **bez jakékoli hlášky** (komentář
  v kódu tvrdil, že se zkrácení vypisuje — nevypisovalo). Jakmile sbírka
  přerostla 200 lokalit (dnes 285), řazení podle kódu znamenalo, že strop
  vyplnily `CZ_*` a **všechny HU/IE/IS/JP/PL/SK lokality z nabídky zmizely** —
  i bez jakýchkoli filtrů. Není to regrese z map v2, jen se to projevilo až
  s růstem sbírky. Strop je teď vysoko nad reálným počtem **a** případné
  zkrácení se pod seznamem vypíše.
- **Výška seznamu se řídí oknem** — `max-h-64` (≈7 položek) →
  `min(70dvh, 44rem)`, takže na vysokém okně je vidět mnohonásobek a na mobilu
  to nepřeteče.
- Tři další nula-pasti na `/sbirka` u lokality 0: `hasFilters` (nezobrazoval se
  pruh „Filtr je aktivní" ani popis filtru), odkaz „Zobrazit na mapě" ztrácel
  `loc=0`, a combobox neukázal 00000 jako vybranou lokalitu.

### 🛑 KRITICKÉ: import balíčku map přepisoval manifest → nálezy ztratily lokalitu
- **Příčina:** `/admin/import` ukládal `manifest.json` z balíčku **přes** ten na
  disku. Balíček s jednou mapou (nová 00000) tak smazal inventář 212 map →
  sync viděl `maps.scan count=1`, 284 lokalit se stalo osiřelými a **nově
  nahrané nálezy dostaly `location_id = NULL`** (jejich mapa v manifestu nebyla).
- **Oprava 1 — manifest se slučuje, nepřepisuje.** Import teď mergeuje podle
  čísla (příchozí mapa vyhrává), takže **částečný balíček je aditivní** a nikdy
  nesmaže ostatní mapy. Starý manifest se před zápisem zálohuje do
  `data/.trash/<ts>/maps/`. Admin ukazuje „přidáno X / aktualizováno Y / celkem
  Z map". Stejné pravidlo jako u `--prune`: balíček = upsert set, ne inventář.
- **Oprava 2 — sync nepřepíše lokalitu na NULL.** Když běh mapu nezná (částečný
  balíček **nebo `--only=finds`, kde je mapa prázdná!**), nechá existující vazbu
  být místo zápisu `null`. Dřív `sync --only=finds` odpojil lokalitu každému
  nálezu, jehož fotka se změnila. Mazat smí dál jen `--prune`.
- +4 testy na merge (jednomapový balíček nesmí zmenšit inventář).

### /mapa + admin: doladění po mapách v2
- **Potomci jsou na `/mapa` viditelní defaultně.** Se zrušením v1 admin sekce
  pro hierarchii zmizel i způsob, jak nastavit `showOnMapByDefault`, takže
  všechny podlokality byly skryté a musely se zapínat po jedné. Teď se
  zobrazují a přepínač v postranním panelu je umí vypnout.
- **Popisky vrstev jsou v souladu s v2.** „Skrýt odchýlené" už netvrdí „> 5 m
  od středu" (v2 má poloměr per lokalita) a zmiňuje, že lokality bez plochy
  (jen bod) se neposuzují; „Pulzovat i nálezy do 5 m" → „Pulzovat i nálezy na
  místě" (to je ten pulz u zelených). Stejně upraven i popis odchylek na
  `/statistiky`. CS + EN.
- **Detail mapy v adminu umí přepnout Nosná / Rendered.** v2 balíček dodává obě
  verze pod stejným názvem v jiných adresářích; file endpoint je rozlišuje přes
  `?variant=rendered`. Když balíček Rendered nedodal, přepínač se skryje.

### Úklid v1 vestige „NEEXISTUJE-" — zaniklost jen přes `is_cancelled`
- Po plné migraci na v2 (sync upsertuje podle čísla → přepsal staré
  `NEEXISTUJE-…` kódy na čisté + `is_cancelled=true`) už žádný kód prefix nemá.
  Odstraněn celý v1 mechanismus: `isLocationGone` bere jen `is_cancelled`
  (dřív `|| isFormerLocation(code)`); `isFormerLocation` + `NEEXISTUJE_PREFIX`
  zrušeny; count dotazy zaniklých (`locations.ts`, `stats.ts`) jen
  `is_cancelled = true`; `cityFromCadastralArea` už nestripuje prefix a filtry
  města (`locations.ts`, `finds.ts`) matchují jedno čisté jméno. Testy
  přepsány na nové chování.

### 🛑 Regrese po přechodu na mapy v2: zaniklé lokality + reálné fotky zmizely
- **Zaniklé/zrušené lokality se přestaly zobrazovat** (na /lokality i ve
  statistikách). Dva count dotazy detekovaly „zaniklou" jen přes v1 prefix
  `code LIKE 'NEEXISTUJE-%'` — jenže v2 sync dává čistý kód + `is_cancelled=true`,
  takže počet spadl na 0 → toggle „Zaniklé" se tvářil jako prázdný a lokality
  šly skrýt, ale ne odkrýt. Obě query nově berou i `OR is_cancelled = true`
  (= `isLocationGone`). (`locations.ts` toggle count, `stats.ts` `gone_locations`.)
- **Reálné fotky lokalit zmizely** (filtr „S reálnou fotkou" na /lokality i
  odznak v adminu). Fotky se párovaly přes **celý název** mapy — ten se ale
  v2 přejmenováním změnil (vnořené Nosné basenames), zatímco soubory fotek na
  disku mají pořád v1 názvy. Nově se páruje přes **číslo mapy** (koncové 5místné
  MAP_ID), které je invariantní: fotka s v1 názvem `…+04350_reálné foto.png`
  se napáruje na v2 mapu s číslem 4350. (`locationPhotos.ts` indexuje podle
  čísla; `getRealPhotoMapKeys` → `getRealPhotoMapIds`.)
- Ověřeno na test DB (zaniklá v2 lokalita 0→1) + regex na reálných v1/v2 názvech.

### Výchozí lokalita „NEZNÁMÁ" (00000) pro nálezy bez lokality (probíhá)
- Nálezy, u kterých není známá lokalita, se přiřadí na speciální lokalitu
  **NEZNÁMÁ, číslo 00000** (id 0) — importuje se klasicky přes /admin/import.
  Bude skrytá z /lokality, připnutá na konec seznamu na /mapě a vyloučená ze
  statistik o lokalitách; detail bude speciální („Defaultní lokalita…").
- **Fáze 1 (základ):** konstanta `UNKNOWN_LOCATION_ID = 0` (odlišná od
  `DEFAULT_LOCATION_ID = 1`, což je placeholder pro anonymizované). Stav
  **BEZLOKACE** (`LOCATION_MISSING`) není retirovaný (zobrazitelný/filtrovatelný,
  oranžový odznak „Bez lokality").
- **Manifest 00000 ignoruje stát+město:** entry s číslem `00000` smí mít
  libovolný `stat`/`mesto` (placeholdery „Defaultní"/„Neznámé") — import ho
  přijme, ostatní entries drží 2-znakový stát dál. Sync u 00000 zapíše
  `countryCode = null` (sloupec je `VarChar(2)`). (`mapPackage.ts`, `sync.ts`.)
- **Fáze 2–5 (web):** `/lokality` NEZNÁMÁ vůbec nevypisuje (detail zůstává
  dostupný přímo i z `/mapa`); na `/mapa` je připnutá **na konec** seznamu
  (jinak by jako id 0 byla první); detail má vysvětlující popisek („Výchozí
  lokalita…"); ze statistik je vyloučená z **top lokalit, států, měst i počtu
  měst** (z hustoty vypadne sama — je „bod"). Uvolněny stráže odmítající id 0
  (hledání podle čísla, `?open=`, a hlavně `parseMapId` na detailu, který by
  `/lokality/00000` poslal na 404). Sentinel „nález bez lokality" ve vrstvě
  bodů `/mapa` posunut z `0` na `-1`, aby nekolidoval s reálnou lokalitou 0.
- **🛑 `?loc=0` a „Nedávné nálezy" u NEZNÁMÁ vracely CELOU sbírku** — filtr
  nálezů testoval `if (f.locationId)`, což je pro id 0 falsy, takže se tiše
  přeskočil. Proto detail 00000 ukazoval „Nedávné nálezy" (cizí) a `?loc=0`
  vypsalo všechno, i když souhrn hlásil 0 nálezů. Nově `!== undefined`.
  Stejná past opravena i u `?loc=` na `/mapa`.
- **NEZNÁMÁ na `/mapa`:** je v seznamu vpravo (a vždy **na konci**, bez ohledu
  na řazení) — dřív si ji skrývací filtr `listLocations` odfiltroval i tam;
  `/mapa` si ji teď vyžádá přes `includeUnknown`. Marker je vizuálně odlišený:
  **šedý, s přerušovaným kruhem a „?"** (na rozdíl od modré = aktivní, růžové =
  zaniklá). **Její nálezy se na mapě nekreslí** — jejich místo není známé, tak
  by každá pozice byla vymyšlená; počet nese popup markeru.
- **Opraveno 404 na `/lokality/00000`** — skrývací filtr kontroloval jen
  `filter.id`, ale detail lokality si ji tahá přes `filter.idIn` (skládá ji
  s potomky), takže si ji sám odfiltroval. Nově se respektují oba selektory.
  Ověřeno proti test DB.
- **Opraveno `?loc=0` na `/sbirka`** — parser parametru vyžadoval > 0, takže
  odkaz „Ukázat 🍀" u NEZNÁMÁ filtr tiše zahodil. Nálezová ID zůstávají > 0.
- **NEZNÁMÁ se nepočítá do počtů lokalit** — hlavní panel na `/statistiky`,
  titulkový součet na `/sbirka`,
  panel na domovské stránce a titulkový součet na `/lokality`. Vyloučená je i
  ze jmenovatele „⌀ 🍀 na lokalitu" (a s ní i její nálezy z čitatele), aby
  průměr nekřivil bucket bez skutečného místa.
- **Fáze 6–7 (dokončení):** na `/sbirka` je NEZNÁMÁ normálně ve filtru lokalit
  (jakmile má nálezy) a nálezy nesou odznak „Bez lokality"; detail nálezu má
  vysvětlivku, že místo není známé (CS + EN). Zdokumentováno v
  `docs/data-schema.md` — jak nález přiřadit (MAP_NUMBER 00000 v názvu), proč
  se BEZLOKACE odvozuje, výjimka pro stát/město v manifestu a past s id 0.
- **BEZLOKACE se odvozuje z lokality, ne ze stavu v názvu/LSP:** sync přiřadí
  `LOCATION_MISSING` každému nálezu s `location_id = 0` (managed jako
  ANONYMIZED). `stavy.BEZLOKACE` v LSP se ignoruje (zpět v
  `DEPRECATED_JSON_STATE_KEYS`). Pozn.: nález se na lokalitu 0 dostane přes
  **číslo mapy `00000` v názvu souboru** (sync `meta.lokace` pro přiřazení
  nepoužívá).

### Odchylky: v2 „bod" (bez rádiusu) se do míry odchylky nepočítá
- v2 lokalita s indikátorem „bod" nemá polygon ani rádius, takže u ní nejde
  určit, jestli je nález odchýlený. Dřív se její nálezy počítaly do jmenovatele
  míry odchylky, ale nikdy do čitatele (práh = NULL → nikdy „odchýlený") →
  tiše táhly míru odchylky k nule. Nově se **bodové lokality z výpočtu odchylky
  vyřadí úplně** (čitatel i jmenovatel i „lokalita s nejvyšší odchylkou"):
  „neumíme posoudit → nepočítáme". Plocha a hustota bod už vylučovaly (nemá
  plochu). Predikát `NOT (COALESCE(schema_version,1)=2 AND polygon IS NULL AND
  radius_m IS NULL)` — `COALESCE` je nutný, aby v1 lokality (schema_version
  NULL) nedostaly NULL-porovnání a nevypadly taky.

### Kalendářní heatmapa — širší sloupce
- Čtyřmístné součty (1084, 1107, 1191…) se do 28px sloupce při 11px fontu
  nevešly. Denní sloupce 28 → 32 px, sloupec Σ 40 → 48 px. Tabulka tak zabírá
  ~1074 px z ~1176 px dostupných v sekci — pořád bez vodorovného posuvníku.

### 🛑 Falešné „chybí EXIF" u KAŽDÉHO admin uploadu
- `/admin/files/{finds,crops}` hlásily u každé nahrané fotky **„Chybí EXIF
  DateTimeOriginal"**, i když ji fotka měla. Příčina: `exifr` nebyl
  v `serverExternalPackages`, takže si ho Next zabalil do server bundlu — jeho
  UMD build ale za běhu detekuje prostředí, aby věděl, jestli smí sáhnout na
  `fs`. Zabalený tu detekci ztratí, `exifr.parse(<cesta>)` hodí výjimku a
  `readExifSafe` ji **tiše spolkl** (`catch {}` → samé `null`).
- **Data nebyla nijak poškozena.** `scripts/sync.ts` běží pod `tsx` mimo
  bundle, takže EXIF četl správně — `Find.foundAt` v DB je celou dobu v pořádku.
  Šlo čistě o falešné varování v adminu.
- Oprava: `exifr` přidán do `serverExternalPackages`; `readExifSafe` navíc
  loguje (místo tichého spolknutí) a při selhání cesty zkusí parse z `Bufferu`,
  takže je odolný i kdyby se ta konfigurace někdy ztratila.
- Není to regrese z map v2 — `exif.ts` se od svého zavedení nezměnil a `exifr`
  v externals nikdy nebyl.

### Admin `/admin/files/maps` → mapy v2 (probíhá)
- **Listing nově čte `manifest.json`, ne plochý `readdir`.** Dřív `/admin/files/maps`
  ukazoval `manifest.json` + adresáře `Nosné mapy`/`Rendered mapy` + staré
  ploché v1 PNG, protože skenoval `data/maps/` naplocho — v2 mapy jsou přitom
  vnořené. Nový dedikovaný přehled (`MapsScopeView`) čte autoritativní manifest:
  číslo, kód, název, město/stát, indikátor + plocha, odznaky
  anonymizovaná / zaniklá / potomek / chybí PNG, hledání a filtry. Detailní
  obrázek se servíruje z vnořené cesty (`statScopeFile` v2 fallback). Read-only
  — mapy v2 se přidávají/ruší jako celek přes `/admin/import`. Ověřeno proti
  reálnému 212-map manifestu.
- **Pojistka proti poškození v2 balíčku:** všechny mutující akce nad
  `data/maps/` (smazat / přejmenovat / „označit zaniklé" / nahradit /
  anonymizovat) teď odmítnou `manifest.json` a adresáře `Nosné mapy` /
  `Rendered mapy`. Bez ní by např. „označit zaniklé" přejmenovalo
  `manifest.json` → `NEEXISTUJE-manifest.json` a rozbilo sync. Mapy verze 2
  se spravují jako celek přes `/admin/import`. (`src/lib/admin/mapsV2.ts` +
  6 testů; upload byl už dřív bezpečný — `parseMapFilename`/přípona/signatura.)
- **Detail v2 mapy z manifestu + vyřazené v1 UI.** Detail (`/admin/files/maps/<soubor>`)
  teď u map z manifestu ukazuje `MapV2Detail` — číslo, kód, název, popis,
  město/stát, indikátor + plocha, GPS střed, adresu, rodiče (potomek) a
  odznaky — vše z manifestu, ne z `parseMapFilename` (ta na 3-segmentovém v2
  názvu padala). V1 mutační tlačítka (přejmenovat / smazat / „označit
  zaniklé" / anonymizovat / editor popisu / nahradit) se u v2 map **skryjí**
  (zůstávají jen pro zbylé ploché v1 PNG). Anonymizace se čte z manifestu, ne
  z PNG tEXt.
- **Webový popisek mapy (note-override) opraven pro v2.** `setMapNoteOverride`
  bral číslo z `parseMapFilename` (v2 padalo) — nově přes `extractMapId`
  (funguje pro v1 i v2, číslo z koncovky `+00025`) + v2 nested resolve.
  Ověřeno: pro všech 212 map `extractMapId(nosná) === číslo`. Editor je na
  detailu v2 mapy.

### 🛑 KRITICKÉ: sync auto-prune footgun opraven
- Sync auto-mazal DB řádky map + lokalit na KAŽDÉM běhu (bez `--prune`), zatímco
  nálezy měly gate. Partial upload map (18 map) tak tiše smazal 194 lokalit a
  odpojil jejich nálezy. Navíc to bylo v rozporu s hlavičkou skriptu, která
  `--prune` uvádí jako přepínač pro mazání osiřelých lokalit. **Nově se BEZ**
  **`--prune` nemaže vůbec nic** — balíček map je aditivní upsert set, ne
  autoritativní inventář. Ověřeno na test DB (orphan lokace partial sync přežije).


### `crop-gps.sh` (přenos GPS z originálů na výřezy) + `.DS_Store` hygiena
- Přidán `scripts/crop-gps.sh` — na VPS přenese GPS + datum z originálů
  (`data/finds/`) na odpovídající výřezy (`data/crops/`) přes číslo nálezu.
  Bez argumentu dry-run, `run` zapisuje (exiftool, `-P` zachová mtime → WebP
  se nepřegeneruje). Přeskakuje dotfiles.
- Rozřešena nesrovnalost „na disku o 1 fotku víc než na webu": byl to
  `.DS_Store` z macOS, co `rsync` bez `--exclude` zanesl do `data/`. Aplikace
  ho nikdy nevidí (sync filtruje dotfiles), jen nafoukl `find … | wc -l`.
  rsync příklady v `docs/sync-workflow.md` + `docs/deployment.md` doplněny
  o `--exclude='.DS_Store'`; nový gotcha #19.

### Statistiky → hustota: kuriozity + férovější žebříček
- **Mikrolokality pod 1 m² už neválcují žebříček „Podle hustoty".** Lokalita
  s poloměrem 15 cm (plocha ≈ 0,07 m²) dosáhne hustoty v tisících 🍀/100 m² a
  smrskla by všechny ostatní sloupce na nitku. Nově jsou lokality s plochou
  **< 1 m²** z hlavního žebříčku vyňaty a zobrazí se pod ním jako samostatná
  **„Kuriozita"** (bez sloupce — je to hříčka, ne pořadí). Práh 1 m² odpovídá
  poloměru ≈ 0,56 m; defaultní 1m lokality (π·1² ≈ 3,14 m²) zůstávají v žebříčku.
- Popisky sekce „Top 10 lokalit" upřesněny: „Podle počtu" → „Místa s největším
  počtem nalezených 🍀"; „Podle hustoty" doplněn o pravidlo poloměru u lokalit
  bez polygonu.

### Odstraněné nápovědy
- Pryč nápověda (❓ dialog) u titulků `/sbirka` a `/lokality`, v „Vrstvy" na
  `/mapa` a nově i u karty „Odchylky" na `/statistiky` — na webu stejně
  nebyla vidět. S posledním použitím padla celá komponenta `HelpDialog`
  (`src/components/help/`) i všechny CS/EN texty (`SbirkaHelp`, `LokalityHelp`,
  `MapaHelp` a `deviationHelp*` v namespace `Statistiky`).

### Malé plochy (rádius < 1 m)
- `formatAreaM2` u pod-1m² ploch (např. 15cm rádius → π·0,15² ≈ 0,07 m²) už
  neukazuje matoucí „0 m²" — zobrazí 2 desetinná místa („0,07 m²"), s prahem
  „<0,01 m²" pro extrémně malé. Zbytek (≥ 1 m²) drží celá čísla. +4 testy.

### Home „lísteček" se nepřetáčí při změně jazyka
- Rotující karta čtyřlístkových faktů na hlavní stránce se řídí **hodinami**
  (slot = `floor(now / interval)`, deterministický výběr faktu i odpočtu) místo
  náhodného výběru na každý mount. Přepnutí jazyka (= plná navigace) tak jen
  přeloží *tentýž* fakt se *stejným* odpočtem, místo aby se přetočil (a dřív
  dokonce dvakrát: seed → plná sada). Ruční „zamíchat" zůstává (efemérní).
- Detail nálezu → „Pořadí lokality" nota „dle počtu nálezů" → „dle počtu 🍀".

### Provázanost filtrů + „Bez stavu"
- **/lokality** — filtry „Stát"/„Město" teď reagují na hledání: po vyfiltrování
  podle čísla/popisu nabízejí jen státy/města, které ve výsledku zůstaly (a
  správné počty) — dřív šlo vybrat např. Japonsko u zlínské lokality a dostat
  „nenalezeno". Placeholder čísla → „111 / 00666".
- **/sbirka** — filtr „Lokalita" už neukazuje lokality s 0 nálezy (po zúžení
  jinými filtry). „Stav" má nově volbu **„Bez stavu"** — nálezy bez jakéhokoli
  stavu (s vlastním počtem, mizí když nedává smysl).

### Drobná UI vylepšení (filtry, ikony, mobil)
- **/lokality** — hledání rozděleno na dvě pole jako na /sbirka: malý „Hledat
  podle čísla" (📍, jen číslo lokace — přesně, „26" i „00026") + klasické
  textové „Hledat" (kód/popis/katastr). Nový `num` filtr = přesná shoda na id.
- **Detail nálezu (dar)** — ikona reálných fotek daru předělaná ze „šišatého"
  amber blobu na čistý solidní brand pip s Gift ikonou. Prohlížeč fotek daru
  má výšku vázanou na `dvh` (portrét se vejde celý, žádné svislé scrollování).
- **Detail nálezu — sekce Lokalita** — slova „Nález/Nálezů" nahrazena 🍀
  (banner odchylky nad mapkou, hustota, pořadí na lokalitě).
- **Mobil** — zpevněný guard proti vodorovnému „plavání": `overflow-x: clip`
  i na `<body>` (root-`<html>` clip byl na mobilu nespolehlivý) + `hidden`
  fallback pro Safari < 16.

### Mapy v2 — web dokresluje překryvy + úklid syncu (fáze D/E)
Produkce běží na v2 (čistá „Nosná" mapa), takže web teď kreslí indikátor
lokality **sám, vektorově** — místo aby spoléhal na vpálený „Rendered" PNG.

- **Vektorové překryvy** na čisté mapě: AOI polygon (červená #D62822), rádius
  (zelený gradient na skutečné metry) a středový pin (vždy viditelný). Na
  **detailu lokality i nálezu** + volitelné **měřítko** (jen detaily), a na
  **náhledech** `/lokality` a `/sbirka` (list view) v „cover" ořezu. Sdílená
  komponenta `MapOverlay` + `computeMapOverlayGeometry` (projekce do
  `image_bounds` jako zlomky). Kreslí se jen pro v2 lokality (v1 by zdvojilo
  vpálený obrys).
- **Plocha/hustota z metadat:** `/lokality` i detail nálezu braly pro
  bezpolygonové lokality 5m odhad i u v2 „radius" (které mají skutečnou
  `aoi_area_m2 = π·r²`). Nově čtou metadata; label je třícestný
  (polygon / rádius / v1 odhad). Tečka nemá plochu → mimo hustotu.
- **/statistiky „Podle států a měst":** do počtů **měst** se teď zahrnují i
  anonymizované a zaniklé lokality (přes katastr; jejich GPS zůstává mimo
  mapu států/krajů). Popisek o `NEEXISTUJE-` prefixu pryč.
- **Úklid syncu:** stavy `BEZLOKACE` / `LOKACE-NEEXISTUJE` už nehlásí
  `unknown_state_key` (rozpoznané jako vyřazené). **`LokaceHierarchie.json`
  + `phaseHierarchy` odstraněny** — hierarchie rodič/potomek jde teď výhradně
  z v2 manifestu (`phaseMapsV2`). Sync tím přestal hlásit `parent_missing`
  na v1 kódech.
- **Auto-přejmenování fotek při syncu (fáze E):** sync srovná token kódu v
  názvech fotek/výřezů na *aktuální* kód jejich lokace (párování přes neměnné
  číslo) — přepíše jen ty, co se liší. Doháníí tím i staré v1 fotky, které
  zůstaly s původním kódem z doby před v2 přepnutím. Atomicky, se zálohou do
  `data/.trash/`, nikdy nepřepíše existující cíl; `phaseFinds` pak dorovná
  `original_filename` v DB, WebP (sha1) zůstávají. Idempotentní (ustálený stav
  = 0 přejmenování). Kosmetika (nález se joinuje přes číslo, ne kód).
- **Úklid v1:** odstraněno obsoletní `/admin` UI „Hierarchie lokalit"
  (editor `LokaceHierarchie.json`, který sync už ignoruje) + jeho Zod schéma;
  sjednocen `parseImageBounds`; komentáře „circle" → „radius".

### /lokality — filtry přežijí návrat z detailu
Po vyfiltrování lokalit, otevření detailu a kliknutí „Zpět na seznam lokalit"
se filtry ztrácely (odkaz vedl na holé `/lokality`). Nově se pamatují —
stejný vzor jako `/sbirka`: seznam si ukládá aktuální filtr do `sessionStorage`
(per-tab) a odkaz zpět z detailu se vrací na stejný vyfiltrovaný pohled.

### Lokační mapy v2 — začátek migrace (fáze A + B)
Web se připravuje na „mapy v2" (nový formát z desktop generátoru: strukturované
id_lokace, GPS/zoom v metadatech, polygon v GPS, stát/město/indikátor/plocha).
Zero-downtime, po fázích — web mezitím jede beze změny na v1.

- **Fáze A (schéma):** aditivní nullable v2 sloupce (`locations`: schema_version,
  country_code, geo_address, indicator, radius_m, aoi_area_m2, is_cancelled;
  `location_maps`: render_zoom). Nic se nemaže, v1 řádky nedotčeny.
- **Fáze B (sync):** nový `src/lib/mapPackage.ts` (čte + validuje `manifest.json`
  v2 balíčku) + `phaseMapsV2` v sync skriptu. Sync detekuje manifest → v2 import,
  jinak v1 (netknutá). v2 je idempotentní upsert dle čísla lokace → umí přidat
  i přepsat mapu (opakovatelný update). Ověřeno na reálných balíčcích.
- **Fáze C (/admin import):** `/admin/import` nově přijímá i **v2 balíček map**
  (ZIP: `manifest.json` + `Nosné mapy/` + `Rendered mapy/`) — detekuje se podle
  manifestu, jinak jede v1 balíček nálezů. Nahraje mapy na disk (do `data/maps/`),
  databázi vytvoří následný sync. Idempotentní (přidá i přepíše mapu dle čísla),
  určeno pro **průběžné updaty map**. Řeší i UTF-8 diakritiku v ZIP názvech bez
  ohledu na balicí nástroj (viz gotchas #17).
- **Fáze D1 (přepnutí zdrojů na v2):** všechny odvozené hodnoty webu čtou nová
  v2 pole, s v1 fallbackem — na produkci (samé v1) je to no-op, aktivuje se až po
  přepnutí na v2 data. Ověřeno na testovacím dumpu produkce + import 212 map (7
  zemí, 118 polygonů, 94 rádiusů):
  - **Rádius per-lokace.** Práh „u lokality" (zelená) i odchylka nálezu už není
    natvrdo 5 m — pro v2 „radius" lokaci se bere její vlastní `radius_m`, pro v1
    zůstává 5 m. Rozhodnutí „uvnitř" se přesunulo celé do SQL (`loc_offset_inside`),
    TS ho jen čte — jeden zdroj pravdy pro `/sbirka` tón, detail nálezu, `/mapa`
    tečky, `/lokality` počty odchylek. **Pozor:** `radius_m` z generátoru je 1 m,
    takže u rádiusových lokalit teď spadne většina nálezů (>1 m od bodu) do
    „odchýlené" — je to záměr (rádius = bod s malou tolerancí), ne chyba.
  - **Plocha / hustota z v2.** Hustota se počítá z `aoi_area_m2` (reálná plocha
    polygonu, u „radius" π·r²). **Tečka („dot") = bod bez plochy** → NULL plocha,
    úplně mimo hustotu i odchylky (nález u tečky nemá „očekávanou oblast", takže
    je vždy zelený / neodchýlený). `/mapa` halo se kreslí na vlastní rádius, u
    tečky se nekreslí vůbec.
  - **Zaniklost.** Nová `isLocationGone(code, is_cancelled)` — v1 pozná zánik dle
    prefixu `NEEXISTUJE-`, v2 dle sloupce `is_cancelled` (z manifestu, nový formát
    kódu prefix nemá). ORují se, funguje napříč migrací.
  - **Hierarchie z manifestu.** Rodič–potomek se bere z `potomek` v manifestu
    (id_lokace rodiče), ne z `LokaceHierarchie.json` — sync je nastaví přímo. Starý
    JSON zůstává jako no-op (jeho páry se hledají podle v1 kódů, které v2 lokace
    nemají), maže se ve fázi E.
  - **Stát:** ověřeno, že `countryFromCoords(GPS)` (numerické ISO, kterým web
    filtruje a barví choropleth) souhlasí s `country_code` z manifestu (alpha-2)
    u všech 212 map — web zůstává na výpočtu z GPS, `country_code` je uložený pro
    audit. Přepínat web na alpha-2 by zbytečně rozbilo filtry/URL/mapy.

### Oprava: `pnpm sync` a další CLI skripty po Prisma 7
Prisma 7 přestala automaticky načítat `.env`, takže samostatné `tsx` skripty
(sync, seed, watermark, diagnose) padaly na `SASL: client password must be a
string`. Přidán `import "dotenv/config"` do každého. Web ani admin-UI sync se
netýkalo (ty mají env z Next). Viz `docs/gotchas.md` #16.

### Prisma 6 → 7
Migrace, ne bump — v7 zrušila Rust query engine, takže se mění způsob
připojení k databázi.

- **Driver adaptér je povinný.** `PrismaPg` (balík `@prisma/adapter-pg`)
  obaluje `pg` pool. Velikost poolu je nově **naše starost** — pod PM2
  cluster mode je počet spojení `max` × workerů, takže je pinnutá
  explicitně (`max: 5` pro web, `max: 1` pro CLI skripty). Dřív to řešil
  engine.
- **Generátor** `prisma-client-js` → `prisma-client` s povinným `output`
  (`src/generated/prisma`, gitignorováno). Importy se přesunuly
  z `@prisma/client` na vygenerovanou cestu (37 souborů).
- **`prisma.config.ts` je povinný** a Prisma už sama nenačítá `.env` —
  proto v něm `import "dotenv/config"`, jinak by `prisma migrate deploy`
  v deployi neviděl `DATABASE_URL`. `url` zmizel z `datasource` bloku
  ve schématu.
- **Dvě reálné pasti**, obě zdokumentované v `docs/gotchas.md` (#14, #15):
  raw dotaz s aritmetikou nad interpolovanou hodnotou spadne na
  `operator is not unique` (netypované parametry), a import enumů
  z `…/client` tahá serverový runtime do klientského bundlu.

Ověřeno proti **kopii produkční databáze** (18 532 nálezů, 207 lokalit):
hlavní agregáty, 176 ploch a hustot z PostGISu, 359 počtů na lokalitu
i top hustoty vycházejí **identicky** jako na produkci pod Prismou 6,
při nule chyb v logu.

### Next.js 15 → 16
Velký framework upgrade. Co bylo potřeba změnit:

- **`next lint` byl v 16 odstraněn.** Skript `pnpm lint` teď volá přímo
  `eslint .`. Pozor, tím se rozšířil záběr — `next lint` kontroloval jen
  vybrané adresáře, `eslint .` jede přes celý repozitář.
- **`eslint-config-next` 16 je nativní flat config.** `FlatCompat.extends()`
  na něj padá na `Converting circular structure to JSON`; presety se nově
  importují přímo a rozbalují spreadem. Doprovodná past se scopováním
  pluginů je popsaná v `docs/gotchas.md` #13.
- **`revalidateTag` vyžaduje druhý argument** (cacheLife profil). Jediné
  volání (`"stats"`) je teď `revalidateTag("stats", "max")` — zachovává
  stale-while-revalidate, takže návštěvník během syncu dostane předchozí
  čísla místo blokujícího přepočtu nad ~17 tisíci nálezy.
- **React Compiler pravidla** přišla jako `error` a vyhodila 41 nálezů na
  kódu, který byl pod 15 čistý. Přeřazena na `warn` (stejná „audit vrstvy
  jsou advisory" logika jako u zbytku configu). `react-hooks/purity` jsou
  u nás false positives — `Date.now()` a `Math.random()` v *Server*
  komponentách. `react-hooks/set-state-in-effect` (16×) je ale reálný
  backlog k pročištění, ne šum.
- **Turbopack je nově výchozí** pro `build` i `dev`. Custom webpack config
  nemáme, takže přechod byl bez zásahu; ověřeno, že build integrity gate
  v deployi má pořád všech pět manifestů.
- **`middleware` je deprecated ve prospěch `proxy`** (Next už ho tak
  označuje ve výstupu buildu). Přejmenování zatím **neuděláno** — funguje
  dál a chtělo by to ověřit s next-intl zvlášť.

Ověřeno: lint, typecheck, 147 testů, produkční build a smoke test
běžícího serveru — všechny veřejné cesty v obou jazycích, CSP nonce
z middleware, sitemap, robots i OG obrázek.

### Závislosti — průběžná aktualizace
- **GitHub Actions**: `checkout` v5→v7, `setup-node` v5→v6,
  `gitleaks-action` v2→v3. Poslední jmenovaná není volitelná — GitHub
  16. 9. 2026 odstraní Node 20 z runnerů a v2 přestane fungovat.
- **minor/patch skupina** (14 balíčků): mj. bezpečnostní oprava
  `@simplewebauthn/server` 13.3.2 ([GHSA-6hxq-p678-4hr2][webauthn-adv]),
  `sharp` 0.34→0.35, `tailwindcss` 4.2→4.3, `react` 19.2.7,
  `next-intl` 4.13, `recharts` 3.9, `zod` 4.4.
- **TypeScript 5.9 → 6.0**: prošlo bez zásahu do kódu. Jediná potřebná
  úprava je `src/types/css.d.ts` — TS 6 překlopil
  `noUncheckedSideEffectImports` na `true`, takže `import "./globals.css"`
  a `import "leaflet/dist/leaflet.css"` nově potřebují deklaraci modulu.
  Vypnutí té volby by bylo pohodlnější, ale přišli bychom o odhalení
  překlepů v ostatních side-effect importech.
- **@types/node 22 → 24, ne 26**: typy mají odpovídat běžícímu Node, a to
  je aktivní LTS 24 „Krypton" (CI i VPS jedou `lts/*`). Doplněno
  dependabot `ignore` pravidlo, ať to nechodí každý týden znovu.
- **Vitest 3.2 → 4.1**: prošlo bez úprav konfigurace i testů. Při tom
  odstraněn `@vitejs/plugin-react` — byl deklarovaný, ale nikde
  neimportovaný (vitest běží v `node` prostředí a testuje jen `.ts`).
- **lucide-react 0.511 → 1.x**: verze 1.0 odstranila **všechny brand
  ikony**, takže `Github` a `Linkedin` přestaly existovat. Nahrazeny
  lokálními inline SVG v `src/components/ui/brand-icons.tsx` — bez nové
  závislosti a bez CDN. Pozor: SVG bez atributů `width`/`height` dostane
  ve flexboxu `flex-basis: 0` a nechá se zmáčknout (ikona v CTA tlačítku
  vyšla 8×16 místo 16×16), proto komponenty nesou 24×24 + `shrink-0`.
- **sharp 0.35 rozbil typování**: nově má ESM typy, kde je volatelná
  funkce až v `default` exportu — vzor `require("sharp") as typeof
  import("sharp")` přestal být callable (13 míst). Runtime byl v pořádku
  (`require` míří na CJS), šlo čistě o typy. Viz `docs/gotchas.md`.

[webauthn-adv]: https://github.com/MasterKale/SimpleWebAuthn/security/advisories/GHSA-6hxq-p678-4hr2

### /mapa — méně citlivý zoom kolečkem
- Zoom kolečkem byl přecitlivělý (Apple Magic Mouse posílá dávku momentum
  eventů, takže drobný pohyb naskočil o 4–5 úrovní). `wheelPxPerZoomLevel`
  zvýšen z výchozích 60 na **250** — jemný pohyb ≈ jedna úroveň, a přitom to
  není líné pro klasické kolečko.

### /sbirka — filtr Lokalita jako našeptávač
- Nativní `<select>` s 200+ lokalitami nahrazen **searchable comboboxem**
  (`LocationCombobox`): tlačítko → panel s hledáním. Hledá se **kdekoli v
  řetězci**, **bez ohledu na velikost písmen, diakritiku i interpunkci**
  (`fold()`: NFD + strip diakritiky + jen `[a-z0-9]`), a matchuje se i **číslo
  lokality** (syrové i doplněné nulami). Klávesnice (šipky/Enter/Esc), počty
  nálezů u položek, výběr pořád pinuje město + stát. Nepoužitý `locationGroups`
  odstraněn. Panel se roztáhne podle obsahu (dlouhé názvy se vejdou), seznam
  je **seskupený podle států** (jako dřív `<optgroup>`) a má `overscroll-contain`
  (doscrollování konce už neposune celou stránku).

### Perf: filtry Stát/Město zpět rychlé (cache location→country)
- Po přechodu geo resolveru na 50m (přesnější hranice) zpomalily filtry podle
  státu/města na /sbirka i /lokality na 2–4 s: `countryFromCoords` (teď ~7×
  víc vrcholů) běžel **per-request přes všechny lokality** — na /sbirka v
  `locationIdsInCountry` (jen React-cache, ne napříč requesty), na /lokality v
  `listLocations`. Obojí teď **znovupoužívá cachované rozlišení** (getFilterOptions,
  resp. nová `getLocationCountryCodes`, oboje 5 min) → geo se spočítá 1× za
  okno, filtr je jen `Array.filter`. Přesnost 50m zůstává.
- Navíc `countryFromCoords` dostal **bbox pre-filtr**: bod mimo bounding-box
  země přeskočí drahý ray-cast (177 testů → hrstka), ~4× rychleji. Zlevňuje i
  ten studený přepočet za oknem. Ověřeno, že klasifikace se nemění.

### /admin — proklik na WebP verzi v detailu originálu/ořezu
- Detail souboru (`/admin/files/finds|crops/<jméno>`) má teď pod náhledem
  odkaz **„Vygenerovaná WebP verze: web → / thumb →"** — otevře skutečně
  servírovanou WebP variantu (vodoznak, orientace, kvalita), s `?v=` proti
  cache. Funguje i u HEIC originálů, které prohlížeč nenáhleduje.

### Cache-bust: `FIND_PHOTO_ASSET_VERSION` 2 → 3
- Po nočním re-syncu vodoznaku (světlý primární + max. kontrast) bumpnuta verze
  → všechny `<img src>` fotek nálezů mají `?v=3`, takže prohlížeče stáhnou nové
  světlé vodoznaky místo starých tmavých z `immutable` cache.

### Fix: GPS → země přesnější na hranicích (Natural Earth 50m)
- Point-in-polygon pro zařazení lokality do státu jel na **Natural Earth 110m**
  (nejhrubší). U říčních hranic to mýlilo — Štúrovo (SK, severní břeh Dunaje)
  padalo do **Maďarska**. Server teď používá **50m** (ověřeno: 110m → Hungary,
  50m → Slovakia), takže Štúrovo #00180/#00181 i další příhraniční lokality
  sedí správně. Země se odvozuje za běhu (žádný re-sync netřeba).
- 50m je jen server-side (`world-countries-hires.ts`, importuje ho pouze
  `geo.ts`); klientský choropleth zůstává na malém 110m, aby se ~750 KB dat
  nedostalo do prohlížeče.

### /lokality — počty lokalit ve filtrech Stát/Město
- Comboboxy „Stát" a „Město" teď u každé volby ukazují **počet lokalit**, které
  pod ni spadají („Zlín (12)"). Počítá se ve stránce z už načteného seznamu
  lokalit (každá nese stát + město), takže žádný dotaz navíc.

### /statistiky — přeřazení spodních sekcí + zrušený podtitulek
- Spodní sekce jsou teď v pořadí **Kalendářní statistiky → 🍀 podle
  vzdálenosti → Odchýlené 🍀** (Odchýlené šly na úplný konec, Kalendář a
  Vzdálenost se prohodily).
- Odstraněn podtitulek **„Souhrn sbírky."** pod nadpisem (+ nepoužitý klíč
  `subtitle`).

### /statistiky — kosmetika doby sbírání a „Nejrychlejších N"
- Panel „Odhadovaná doba sbírání": „(Ø … 🍀 / hledání) + baseline" je teď na
  **samostatném řádku** pod hlavní větou.
- „Nejrychlejších N" interval: **vypadává vedoucí „0 min"** — „1 🍀 každých
  0 min 15 s" → „1 🍀 každých 15 s" (obecně dropuje nulové vedoucí jednotky).
- „Nejrychlejších N" tempo: **jeden řádek** místo dvou — číslo + „Počet 🍀 za
  minutu" (10/100) resp. „Počet 🍀 za hodinu" (1000); zrušen popisek „Průměrné
  tempo" a nepoužitý klíč `fastestRateLabel`.

### 🍀 drobnosti — homepage dlaždice, /sbirka titulek + stránkování
- Homepage dlaždice s počtem 🍀 má teď **🍀 hned za číslem** („27 872 🍀",
  nápověda „(… nahraných)" pod), stejně jako hero na /statistiky (StatCard
  dostal `inlineLabel`).
- /sbirka titulek vpravo: **„X nálezů" → „X 🍀"** (`Sbirka.headingCounts`).
- /sbirka stránkování: **„Záznamů na stránku:" → „🍀 na stránku:"** (aria si
  slovní popis nechává).

### Homepage — „nález" → 🍀 + rate „🍀 za minutu"
- Viditelné výskyty „nález" na hlavní stránce jsou teď **🍀** (Home namespace +
  „🍀:" v panelu Nejoblíbenější). `aria`/`alt` a sloveso „find" v en si slovo
  nechávají (přístupnost + gramatika).
- V panelech **„Nejlepší den"** a **„Top lokalita"** je rychlost sběru teď
  **„X 🍀 za minutu"** (dřív „X čtyřlístku/min"), cs i en.

### /statistiky — 🍀 hned za číslo + „zátah" → „sbírání" + korekce série
- Hero panel s počtem čtyřlístků má teď **🍀 na stejném řádku hned za číslem**
  („27 872 🍀", nápověda „(… nahraných)" zůstává pod), stejně tak dlaždice v
  **„Další velká sbírání"** (dřív ikonka pod číslem).
- V sekci nejlepších sběrů **„zátah" → „sbírání"**: „Nejvíce čtyřlístků na
  jedno sbírání", „Další velká sbírání", „Zobrazit 🍀 z tohoto sbírání".
- „Nejdelší série dnů s 🍀" → **„Nejdelší série dnů s nalezeným 🍀"**.

### /admin/clover-texts — oprava ukládání a nechtěného zavření dialogu
- **Ukládání teď viditelně potvrdí.** `dirty` se porovnával vůči neměnnému
  propu `initialTexts`, který se po uložení nikdy nezměnil → i po úspěšném
  uložení UI dál hlásilo „Neuložené změny" a nezobrazilo čas uložení, takže to
  vypadalo, že se nic neuložilo. Nově se drží **baseline stav**, který se po
  každém úspěšném uložení posune → `dirty` spadne, ukáže se „Uloženo v HH:MM".
- **„Potvrdit" rovnou ukládá na disk** (dřív jen odložilo změnu do lokálního
  stavu a čekalo na samostatné spodní „Uložit", což se snadno přehlédlo).
- **Dialog úprav už nezmizí kliknutím mimo** — zavření je jen záměrné (Esc, ✕,
  „Zrušit", „Potvrdit"), aby se rozdělaná úprava neztratila.

### /sbirka — placeholder „Hledat podle čísla" jako denní easter-egg
- Číslo v placeholderu se řídí dnem v měsíci (Praha): **liché dny 111, sudé
  666** (majitelovy dva speciální nálezy — nebeský a pekelný). Počítá se
  server-side (stránka je force-dynamic), takže žádný hydratační mismatch.

### /statistiky — slovo „nález" nahrazeno ikonkou 🍀
- Všechny viditelné výskyty slova „nález" (ve všech pádech) na /statistiky jsou
  teď **🍀** — titulky sekcí, počty, popisky panelů, tlačítka i delší texty.
  Slovo „nález" působilo strojově; ikonka drží gramatický pád okolních slov
  („První 🍀", „Odchýlené 🍀", „1 🍀 každých …"). Krátká ikonka se vejde za
  čísla, takže nic nemusí odřádkovat.
- **`aria` popisky pro čtečky si slovo nechávají** (přístupnost) a **SEO
  meta** je beze změny. Provedeno v cs i en (namespace Statistiky) + natvrdo
  v grafech. `labelFinds` je sdílený, takže 🍀 je i v počtech na /mapa
  (konzistentní).

### /sbirka — hledání rozděleno na „podle čísla" + „poznámka/lokalita"
- Pole „Hledat" je teď **rozdělené na dvě** (ve stejné šířce, bez dalšího
  řádku filtrů): vlevo **„Hledat podle čísla 🍀"** (přesné ID nálezu — `140`
  najde jen #140, ne #1140/#10140; nový param `?id=`), vpravo dosavadní
  **„Hledat"** (poznámka/lokalita, beze změny). Placeholdery popisují rozdíl.
- Přesné ID (`FindFilters.exactId`) se ANDuje s ostatními filtry, drží se přes
  stránkování a je v souhrnu „Filtr je aktivní".

### Vodoznak — světlý jako primární (max. kontrast) + drobnosti v detailu
- Po kontrastní studii (zelený vodoznak na zelené má nízký kontrast, jednolitá
  barva nefunguje všude) je teď **primární světlý** vodoznak při **opacity 1**.
  Rozhodování je „max. kontrast": composite změří jas rohu a zvolí tu z barev
  (`color` světlá / `colorAlt` tmavá), která je od jasu rohu dál — světlý
  vyhrává na středně zelených rozích (většina), tmavý se nasadí sám jen na
  jasných odlescích. Nahrazuje prahovou logiku (`darkThreshold` zrušen,
  `colorOnDark` → `colorAlt`). **Projeví se až po plném re-syncu** (mění se
  skoro všechny fotky) — potom bump `FIND_PHOTO_ASSET_VERSION`.
- Detail nálezu:
  - **GPS panel je stejně vysoký jako panel s datem** (sdílený tvar + `h-7`,
    `GpsValue` má `compact` variantu).
  - Kde se fotka vejde (širší než ~50rem), **datum je na střed spodní hrany a
    GPS vlevo**; na užší (běžný portrét) zůstávají stohované jako dřív
    (container query dle šířky fotky).
  - **Mobilní landscape** (telefon na šířku = nízké široké okno): portrétní
    fotka už není stlačená do 70vh — v tomhle krajním případě se strop uvolní
    na 90vh (`--photo-max-vh`, jinde beze změny).
  - Navigace/titulek: `🍀 #123` → **`🍀#123`** (bez mezery).

### Vodoznak — cílený „relight" jen pro tmavé rohy (`--relight-below`)
- Vodoznak je primárně tmavě zelený a na **světlý** se přepne jen tam, kde je
  roh vpravo dole tmavší než `darkThreshold` (95). U sbírky světlé zeleně je
  to vzácné (~12 % fotek), takže světlý padne zřídka — což působilo, že „světlý
  není nikde". Není to bug (ověřeno: nálezy #27836, #27851 světlý mají).
- Nový režim `pnpm watermark --all --relight-below N`: **přegeneruje jen fotky
  s rohovým jasem pod N** (dá jim světlý), zbytek přeskočí **bez** drahého
  dekódování originálu — roh měří levně z už hotového web WebP (posunutý box,
  aby minul zapečený vodoznak). S `--dry-run` napřed vypíše **histogram jasu
  rohů přes celou sbírku** + kolik fotek by se dotklo při jakém prahu, ať práh
  zvolíš z reálných dat. Neběží tak celý re-sync znovu.
- Pozn.: relight přepisuje soubory na stejných sha1 URL → potom **bumpni
  `FIND_PHOTO_ASSET_VERSION`** (jinak si prohlížeče drží cache — viz níže).

### Fotky nálezů — verzované URL kvůli `immutable` cache
- Regenerované WebP (vodoznak, rotace, kvalita, re-crop) se zapisují „na
  místě" na **stejnou sha1 URL** (sha1 je hash *originálu*, ne zakódovaného
  výstupu). Nginx je ale servíruje s `Cache-Control: public, immutable`, což
  prohlížeči říká „nikdy nerevaliduj" — takže po přegenerování drží starou
  kopii až rok a nezmění ji ani běžný reload. Klientská navigace mezi nálezy
  na /sbirka pak ukazovala staré fotky, dokud člověk nedal tvrdý reload.
- Řešení: nová konstanta `FIND_PHOTO_ASSET_VERSION` + helper
  `versionedPhotoUrl()`, který k render URL fotky nálezu přidá `?v=N`. Bump
  konstanty dá všem URL novou identitu → všechny cache se protrhnou naráz,
  a `immutable` si dál drží efektivitu v rámci verze. **Bumpni při každém
  in-place přegenerování fotek.** Zapojeno na všech veřejných render místech
  fotek (mřížka, detail originál+ořez, homepage showcase i „Nejoblíbenější",
  ořezy u lokalit) + OG/JSON-LD. Mapy lokalit se neverzují (nepřegenerovávají
  se). Viz gotcha #11.

### Fotky nálezů — sjednocené na výšku (vodoznak vždy vpravo dole)
- Generování WebP teď po EXIF-narovnání **otočí landscape fotky na výšku**
  (90° CW — přesně rotace, kterou dřív dělal detail v CSS, jen zapečená).
  Čtyřlístky jsou focené shora, takže nemají „správně nahoře", a díky tomu
  je **vodoznak zapečený vpravo dole napravo dole ve všech pohledech** —
  detail už fotku neotáčí, takže se roh vodoznaku neposouvá. Homepage
  „Náhodný čtyřlístek" si rotaci (portrait→landscape kvůli šířce) nechává.
- Rotace mění rozměry, takže se **width/height píšou zpět do DB**: sync to
  dělá nativně (`image.width/height`), a `apply-watermark --regenerate` teď
  po přegenerování řádek `find_images` aktualizuje — jinak by detail otočil
  už otočenou fotku (`photoDisplay` čte rozměry z DB).
- Projeví se po přegenerování: `pnpm watermark --all --regenerate --reset`
  (nebo `pnpm sync --force-regen`).

### /sbirka — „Zrušit filtry" se ukáže i u čistě datumové filtrace
- Tlačítko „Zrušit filtry" ve filtru se řídilo výčtem, který **neobsahoval
  datumový rozsah** (ten žije v jiném prvku, parametry `from/to/fromTs/toTs`).
  Takže po prokliku na /sbirka jen s datumovým filtrem (homepage „Nejlepší
  den") tlačítko chybělo, i když by filtr uměl zrušit. Přidán příznak
  `hasDate` do `hasAny` — tlačítko se teď ukáže i pro datumovou filtraci.

### /sbirka — ikona „sbírka se postupně doplňuje" i na filtrovaném pohledu
- Info ikonka o neúplnosti sbírky (vedle počtu v hlavičce) se schovávala,
  jakmile byl aktivní jakýkoli filtr — takže po prokliku na /sbirka s
  filtrací (z detailu lokality „Ukázat nálezy" nebo z homepage „Nejlepší
  den") zmizela a vrátila se až po zrušení filtru. Data za ní
  (`getCollectionProgress`) jsou ale **nezávislá na filtru** (celá sbírka),
  takže se ikona teď ukazuje vždy, když sbírka má mezeru — bez ohledu na
  filtr.

### /sbirka — 5místné ID nálezu se vejde do hlavičky dlaždice (mobil)
- V mřížce dlaždic se na úzkém mobilu 5místné číslo ořezávalo („#277…").
  Číslo je teď na mobilu `text-xs` (na `sm+` zůstává `text-sm`) a hlavička
  má těsnější mezery/odsazení, takže se celé ID vejde; `truncate` zůstává
  jako záchrana pro extrémně úzké displeje.

### Vodoznak — zelený smajlík místo černého, adaptivní kontrast
- Rohový vodoznak (smajlík) se teď zapéká **zeleně** místo tvrdého černého
  razítka a **přizpůsobuje se rohu**, na který dopadá. Protože je sbírka
  skoro celá zelené listí (kde světlá zelená stejného odstínu splývá), je
  primární **tmavá klidová zelená** (`rgb(0,73,6)`, brand-800), která na
  listí spolehlivě drží; na vzácný **opravdu tmavý / stinný** roh, kde by
  tmavá zmizela, se přepne světlá zelená pozadí stránky (`rgb(228,251,228)`,
  oklch 0.965 0.038 145). Composite si k tomu změří střední jas rohu (práh
  jasu 95 — pod ním světlá).
- `WatermarkOptions` dostaly `color` (primární), `colorOnDark` (pro tmavé
  rohy) a `darkThreshold`. Síla **0,64**. Odstíny, práh i síla ověřeny
  složením na reálné fotky (mj. nález #4).
- **Projeví se až po přegenerování** — běžný `pnpm sync` existující WebP
  nepřewatermarkuje (fast-path je přeskočí, proto některé starší nálezy
  vodoznak nemají). Na všechny stávající fotky:
  `pnpm watermark --all --regenerate --reset`. Nové importy dostanou vodoznak
  automaticky.
- Skript `apply-watermark` teď zpracovává obrázky **paralelně** (worker pool,
  výchozí = počet jader, `sharp.concurrency(1)` na task; přepínač
  `--concurrency N`) + průběžné ETA. Full-regen ~17k nálezů tak spadne z
  desítek hodin na jednotky. Sentinel se ukládá po dávkách, takže běh jde
  přerušit a navázat bez `--reset`.

### Hlasování — poměr za období + čas posledního hlasu
- **Top 10 nejoblíbenějších** (/statistiky): v záložkách „Posledních 12 měsíců"
  a „Posledních 30 dnů" se u nálezu teď ukazuje **poměr „za období / celkem"**
  (např. `5 / 42`), takže pořadí podle období dává smysl i u nálezu s nízkým
  all-time počtem. Počet na hlasovacím tlačítku je vždy **celkový** (neblikne
  z období na celek po hydrataci). Ve **všech** záložkách přibyl **čas
  posledního hlasu** (ikona hodin).
- **Hlavní stránka**, panel „Nejoblíbenější čtyřlístek": vedle „Počet hlasů: X"
  je v závorce **datum a čas posledního hlasu**.
- Data: `getTopFindsWithThumbs` nově vrací `totalVoteCount` (cached all-time) a
  `lastVotedAt` (MAX(voted_at), jeden grouped dotaz). Časy jsou pinnuté na
  `Europe/Prague`, aby v client komponentě nevznikl hydration mismatch.

### Patička — AbuseIPDB: počet nahlášených útočných IP
- Nová položka v patičce „AbuseIPDB · Počet IP reportováno: {N}" s proklikem
  na contributor profil. Oficiální `<img>` badge **nepoužíváme** — načítal by
  se z abuseipdb.com v prohlížeči každého návštěvníka (únik jeho IP) a stejně
  ho blokuje naše CSP `img-src`. Místo toho si **server** 1× za ~6 h stáhne
  badge SVG (cache 6 h přes `unstable_cache`), vyparsuje z něj číslo a vykreslí
  ho lokálně jako text (ikona štítu z lucide, žádný externí asset). **Žádná IP
  návštěvníka nikam neodchází** — v prohlížeči se nedělá jediný request na
  abuseipdb.com. Renderuje se synchronně (Suspense stream-reveal se pod přísným
  CSP nedokončí), fetch je díky cache sub-sekundový a při výpadku se číslo jen
  vynechá. Contributor ID přes `ABUSEIPDB_CONTRIBUTOR_ID` (default 254988).

### /statistiky — Minutová heatmapa: zoom + scroll, kříž při hoveru, výchozí 1 min
- Nad heatmapou je **posuvník přiblížení** (1×–8×). Při přiblížení se plátno
  zvětší a v obalu se objeví **scrollbary do obou směrů** — jde tak najet na
  konkrétní část. Buňky zůstávají po přiblížení ostré (`pixelated`).
- Při hoveru se kromě tooltipu zobrazí **nitkový kříž** (svislá + vodorovná
  čára), takže je vidět zarovnání buňky s časovou (vodorovnou) a datovou
  (svislou) osou.
- **Výchozí velikost buňky je teď 1 minuta** (dřív 5 minut).

### Admin — import balíčku: intervaly ID, volba u kolizí; home „Top lokalita" ve dnech
- **Intervalové zobrazení ID** místo výčtu: `27273, 27274, … (+153)` →
  `27273-27445`. Souvislé řady se složí do jednoho úseku (u originálů, výřezů
  i v LSP diffu). Přehlednější rozpis LSP sekcí — počet a seznam se už
  neslévají: `Nové klíče (1): 201`, `Přidaná ID (173): 27273-27445`.
- **Volba u kolizí**: když balíček obsahuje ID/MAP_ID, které už na serveru
  jsou, přehled nabídne **Přepsat** (stará verze do koše, nahradit) nebo
  **Přeskočit** (ponechat verzi na serveru). Nová ID se importují vždy.
  Sumář ukazuje i počet přeskočených. Default zůstává přepsat.
- **Home „Top lokalita"**: čas sbírání se dřív hromadil v hodinách
  (`123 h 18 min`) — teď se rolí do dnů (`5 dní 3 h 18 min`) přes sdílený
  `formatLongDuration`, stejně jako na /statistiky.

### Admin — import balíčku: podrobný přehled + oprava prázdných sekcí
- **Přehled po analýze je teď podrobný**, aby šlo ověřit, co se z balíčku
  přečetlo: u originálů i výřezů **konkrétní seznamy ID** (nové vs.
  přepisované), u lokačních map **seznam položek** (MAP_ID, kód lokality,
  popis, nová/přepis) a u metadat **stejný per-sekční diff jako v JSON
  editoru** — dry-run merge proti živému souboru (anonymizace/stavy/
  poznámky/lokace: „Beze změny" nebo „Nové klíče / Přidaných ID"). Merge
  logika se vytáhla do sdíleného `src/lib/admin/lspMerge.ts`
  (`computeWholeFileMerge`), takže náhled importu a editor počítají identicky.
- **Oprava:** balíček s prázdnou sekcí `"anonymizace": {}` (co exportér
  posílá, když není co anonymizovat) padal na validaci — teď se prázdná
  sekce bere jako vynechaná. Prázdné `poznamky`/`stavy` už procházely.
- Dočasný ZIP se maže dřív: nejen po commitu a při zrušení v přehledu, ale
  i při **zrušení během nahrávání** a při **chybě** — místo se uvolní hned.

### Admin — import „balíčku pro web" (ZIP) jedním nahráním
- Nová sekce `/admin/import`: nahraj jeden **ZIP** s `finds/` (originály),
  `crops/` (výřezy), `maps/` (mapy lokalit) a
  `meta/LokaceStavyPoznamky.json` a naimportuj celou dávku najednou místo
  po scope. **Dvoufázově**: nahrání (chunkovaně po 8 MB → temp na disku,
  obchází ~10 MB cap; stovky MB se streamují, ne do paměti) → **analýza**
  (read-only průchod ZIPem přes yauzl: počty nové vs. přepis, nekompletní
  páry, nerozpoznané názvy, náhled LSP + konflikty poznámek) → **přehled**
  → potvrzení/zrušení. Teprve po potvrzení se soubory nahrají a LSP se
  sloučí (`mergeWholeFile`). **Nezapisuje DB** — připraví soubory do
  `data/`, sumář odkáže na `sync`, který teprve zapíše DB + WebP.
- **Idempotentní**: přepis je podle **ID nálezu / MAP_ID**, ne podle názvu
  souboru — opakovaný import stejného balíčku soubory přepíše (staré do
  `.trash`), nezduplikuje. Temp ZIP se maže při úspěchu i chybě; zbytky
  sklidí nový `import-tmp` cron (deployment.md).

### /sbirka — výrazné zrychlení filtrování (3–5s → ~0.65s)
- Profilováním (`?debug=timing`, skrytý gated blok pro budoucí ladění) se
  našly tři věci: **(1)** `buildWhere` rozkládal stát→lokality přes JS
  point-in-polygon nad všemi lokacemi a volal se **6–7× za render** (v
  `listFinds` + každém facetu) → obaleno React `cache()` (per-request 7×→1×);
  to samo srazilo `country=CZ` z 3.3s na 1.2s. **(2)** `getFilterOptions`
  (~670ms, 5 agregací) je **identický pro každý request** → `unstable_cache`
  (revalidate 300s); tím zmizel nejen jeho čas, ale i **contention DB poolu**,
  takže i `listFinds` spadl z ~925 na ~311ms. **(3)** stejně cachnutý
  `getCollectionProgress`. Výsledek: výběr lokality/státu **3–5s → ~0.65s**,
  base **1.3s → 0.7s**. Filtr-options se po syncu projeví do 5 min.

### /sbirka — filtry „Město" a „Lokalita" seskupené podle státu
- Když není vybraný stát, dropdowny Město i Lokalita teď řadí položky pod
  hlavičky států (`<optgroup>`) místo ploché změti — obě položky svůj stát
  nesou, tak to jen zrcadlí filtr Stát. Skupiny jsou seřazené jako filtr
  Stát; při zúžení na jednu skupinu (vybraný stát/město) zůstává seznam
  plochý. Sdílený helper `groupByCountry`. Beze změny logiky filtrování.

### Admin — hromadné přiřazení sdílené fotky daru (dedup)
- Na `/admin/files/donation-photos` nový panel „Hromadné přiřazení sdílené
  fotky": nahraješ pár fotek (jakýkoli formát/název → normalizace na WebP
  web+thumb, EXIF strip) a přiřadíš je **rozsahu čísel nálezů** (např.
  `16330-16440`). Fotky se uloží **jednou** (`generated/find-photos/
  s_<sha1>_DAR[_ANON].webp`, sha1-dedup) a všechny nálezy na ně jen odkážou
  přes manifest `data/.admin/donation-photo-shares.json` — žádné N kopií.
  Pořadí fotek = sloty `a, b, c…` (v UI přeuspořádatelné, s náhledy).
- Validace: čísla se ověří proti DB (neexistující se nahlásí a přeskočí).
  **Kolize** slotu (už tam sdílená fotka je) vrátí náhled bez zápisu a čeká
  na potvrzení „Přepsat"; per-find **soubory** se nikdy nepřepíšou (ponechány).
- Anon odkaz: soubor `_ANON` (Nginx ho 404uje jako u per-find), v detailu
  placeholder + odemčení kódem (sdílí stávající unlock flow).
- `s_` prefix drží sdílené soubory mimo per-find `^\d+` reader regex; reader
  je merguje a přeskočí osiřelé odkazy. Kompletní pokrytí testy (merge,
  anon-skrytí, orphan, filename konvence).
- **Upload odolný proti truncation:** fotky jdou v **malých dávkách (≤8 MB)**
  do non-served **stagingu** (`data/.admin/donation-staging/`), přiřazení je
  pak **malý JSON** (jen sha1 + rozsah) — obchází ~10 MB multipart body cap,
  na který velké/četné fotky v jednom requestu narážely. Public/anon jméno se
  rozhodne až při promote ze stagingu → anon-only fotka nikdy nemá veřejně
  servírovaný soubor. Staging čistí cron (viz `docs/deployment.md`).

### Fix: deploy „aktualizuje se" scéna zamrzávala na countdownu
- Countdown „Sám se obnovím za N s…" po **prvním** auto-reloadu zamrznul na
  4 s a další obnovení se nenaplánovalo (musel jsi kliknout „Zkusit hned").
  Příčina: 20s throttle dělal `return` **před** spuštěním ticku, takže se
  interval ani timeout nenastartovaly. Nově countdown vždy běží podle
  skutečné prodlevy (`nextReloadDelayMs`: 4 s při prvním načtení, jinak
  zbytek do 20s okna) a při vyčerpání limitu (10×) se text skryje místo
  zamrznutí. Jádro výpočtu vytaženo do `src/lib/deployReload.ts` + unit testy.

### Bezpečnostní otužení — follow-up LOW nálezy z auditu (po fázích)
- **CSP nonce**: skutečných 16 náhodných bytů (`getRandomValues`) místo base64
  z UUID-stringu — matchuje komentář, kratší hlavička. `style-src
  'unsafe-inline'` zůstává (Tailwind; script CSP je striktní nonce+strict-dynamic).
- **`path.join` → `safeJoin`**: sjednocení §9b kontejnmentu na posledních 2
  místech (maps „mark nonexistent" rename, `recrop.ts`) — názvy byly už
  bezpečné, teď je assertion uniformní.
- **map-anon toggle**: před in-place přepisem PNG teď dělá `.trash` snapshot
  (§9c), stejně jako replace/delete; fail-closed (bez zálohy nepřepíše).
- **Auto-prune koše** (§9c): dokumentován cron `find -mtime +30` pro
  `data/.trash/<ts>/` (viz `docs/deployment.md`) — appka koš sama nemaže.
- **/go throttle + body cap**: `/go/<token>` škrtí scan-zápisy (1× / 10 s na
  token) proti nafouknutí analytiky; upload/qr-zip/notes-import mají
  Content-Length cap před bufferováním (Nginx 200M zůstává hlavní gate).
- **Symlink guard**: `resolveDiskPath` odmítne, když je resolvnutý leaf
  symlink (fail-closed → 404) — planted `data/finds/evil → /etc/passwd` se
  už nenásleduje při čtení/kopii.
- **Dependency patche** (transitivní): `postcss` 8.4.31→8.5.10,
  `dompurify` 3.4.8→3.4.11, `@babel/core` 7.29.0→7.29.7 přes surgical
  `pnpm.overrides` (drženo ve stejném majoru). `pnpm audit` čistý.

### Bezpečnostní otužení: anti-spoofing IP, boot-guard hesla, sjednocené API gaty
- **`clientIp` helper (anti-spoofing):** `getRequestIp()` (admin audit log) i
  fingerprint hlasování četly **první** prvek `X-Forwarded-For` — ten si ale
  klient může podvrhnout (Nginx appenduje reálnou IP na konec). Nový sdílený
  `src/lib/clientIp.ts` bere **`X-Real-IP`** (Nginx ji přepisuje natvrdo na
  `$remote_addr`), fallback poslední prvek XFF; + unit testy. Pro legitimní
  návštěvníky se hodnota nemění (fingerprinty hlasů zůstávají platné) — mění
  se jen pro požadavky s podvrženou hlavičkou. Pozn.: **/admin IP-allowlist
  tím nikdy ohrožen nebyl** — vynucuje ho Nginx `allow/deny` na
  `$remote_addr` (TCP peer), hlavičky na něj nemají vliv.
- **Module-load guard hesla:** `session.ts` v produkci **vyhodí chybu už při
  načtení modulu**, když `ADMIN_SESSION_PASSWORD` chybí nebo má < 32 znaků —
  zavírá i cesty, které volají `getAdminSession()` napřímo a `requireAuth()`
  guard by obešly. Modul importuje jen admin kód, veřejný web to nikdy
  neshodí; na VPS se to projeví jako červený deploy (build importuje admin
  moduly), zatímco běžící app dál servíruje. Redundantní kontrola v
  `requireAuth()` odstraněna (mrtvá větev po guardu).
- **`tryRequireAuth()` + sjednocení 4 rout `/api/admin/*`** (`file`,
  `sync/start`, `sync/status`, `blocklist/export`): místo přímého
  `getAdminSession()+isAuthenticated()` jdou přes jediný choke point
  (vč. sliding-TTL touch). `blocklist/export` při neautentizaci nově vrací
  cloak-matching **404** místo 401 — komentář zdůvodňující 401 tvrdil, že
  scannery zastaví Nginx, ale `/api/admin/*` matchuje `location /api/`
  (bez allowlistu), takže 401 prozrazovalo existenci endpointu.

### /lokality/[id] — „Nedávné nálezy" jako dlaždice ze /sbirka
- Sekce „Nedávné nálezy" na detailu lokality používá teď **stejné dlaždice
  jako /sbirka** (`FindGrid`/`FindCard`) místo vlastní mřížky: **fotky ořezů**
  (ne originály), banner nad fotkou (mapa-pin · „🍀 #id" · hlasování),
  datum + čas přes fotkou, indikátory stavu, chipy fotek. Layout **3 sloupce
  × 4 řady = 12** (dřív 6 × 2).
- Data jdou přes `listFinds({ locationId }, 1, 12, "desc")` (parent→children,
  jako /sbirka) — načteno v page.tsx (ne v `getLocationDetailById`), aby
  nevznikl import cyklus `locations↔finds`. Stránka zůstává **ISR** (žádné
  cookies/headers): počty hlasů z DB, per-návštěvník voted stav si dlaždice
  dotáhne na klientu přes `autoHydrate` (stejně jako homepage/statistiky).
- Smazána mrtvá `RecentFindsGrid`, `fetchRecentFindsForLocation`,
  `LocationDetailFindPreview` a `recentFinds` z `LocationDetail`.
  `FindGrid`/`FindCard` dostaly volitelné `className`, `priority`,
  `autoHydrate` (zpětně kompatibilní — /sbirka beze změny).

### Admin session — krátké prod heslo teď selže fail-closed
- `sessionOptions.password` spadlo na **veřejný dev fallback klíč**, kdykoli
  byl `ADMIN_SESSION_PASSWORD` kratší než 32 znaků, ale `requireAuth()`
  hlídal jen `chybí` (ne `krátké`) — takže krátké prod heslo → session
  zapečetěné veřejně známým klíčem → **zfalšovatelná admin cookie**, a guard
  to nechytil. Není to aktivní díra při ≥32znakovém hesle, ale latentní
  fail-open na misconfiguraci. Fix: jedna sdílená podmínka
  `hasStrongSessionPassword` (≥32) pro klíč i guard → krátké/chybějící heslo
  v produkci `requireAuth()` odmítne (fail-closed).

### Deploy — brány proti nasazení rozbitého `.next` (fail-closed)
- **Incident (2026-07-08):** deploy hlásil `success`, ale `next build`
  skončil `exit 0` a přesto nechal šest **0 B manifestů** v `.next`. Při
  restartu workerů `next start` udělal `JSON.parse("")` →
  `Unexpected end of JSON input` → crash-loop → **nginx 502** na celém webu.
  Disk plný nebyl. Oprava: čistý rebuild přes re-run deploye.
- **Prevence:** deploy má teď mezi `pnpm build` a `pm2 reload` dvě
  fail-closed brány: **(1) integrity gate** ověří, že klíčové manifesty
  (`BUILD_ID`, `required-server-files`, `prerender`, `routes`,
  `build-manifest`) jsou neprázdné — jinak `exit 1` **před** reloadem (PM2
  dál servíruje starý dobrý build); **(2) health gate** po reloadu curlne
  `127.0.0.1:3000` a padne, když app neožije. Detail: `docs/gotchas.md` #5.

### Odchýlené nálezy — počty „(N žlutě, M červeně)" u počtů nálezů
- Vedle počtu nálezů se nově ukazuje, kolik z nich je **odchýlených**:
  **žlutě** (mimo lokaci, ale v rámci některé lokační mapy) a **červeně**
  (mimo všechny mapy) — barevně ladí s tečkami na mapě (stejná tone-klasifikace).
  Platí pro **všechny lokality včetně polygonových**.
- Zobrazeno na čtyřech místech: **panel detailu vybrané lokace na /mapa**,
  **seznam /lokality** (rozbalená část), **/lokality/[id] → Souhrn**, a
  u **rodičovského detailu i počty potomků** v sekci „Dílčí části" /
  sourozenci / rodič (rodič agreguje celý podstrom, stejně jako počet nálezů).
- Sdílená komponenta `DeviationCounts`; nová i18n sekce `Deviation`. Počty
  jdou z jedné dávkové SQL (sdílený `TONE_CASE_SQL` fragment), jen non-anon
  nálezy se souřadnicemi — tatáž množina, kterou kreslí mapa.

### /mapa — bod lokace bez polygonu je vidět i v hustých nálezech
- Lokace bez polygonu (jen středový bod) se ztrácela pod hustým shlukem
  poloprůhledných čtyřlístků — bod byl navíc kreslený *pod* vrstvou nálezů.
  **Nevybraný bod** je v pane **nad nálezy** (z-index 560 > 550 canvasu),
  neprůhledný, s bílým obrysem (najdeš + klikneš ho i v hustém shluku).
  **Po výběru** bod **klesne pod nálezy** (overlayPane) a zprůhlední → prim
  hrají ikonky nálezů + zelený kruh; deselect ho zase vynese nahoru.
- **Dekorace vybrané polygonless lokace** (`SelectedLocationDecor`):
  - **zelený 5m radiální gradient** (střed výrazný → okraj průhledný) pod
    nálezy — hranice odchýlení; pokryje přesně zelené (≤5 m) nálezy,
  - **nálezy lokality pulzují** (čtyřlístkové ikonky matchující canvas, přes
    znovupoužitý sprite; CSS, respekt k `prefers-reduced-motion`) jako
    highlight. Bez konvexního obalu (hranatý, u <3 nálezů prázdný).
  - **Přepínače v panelu Vrstvy → Nálezy**: „Pulzovat odchýlené" (default
    zap) a „Pulzovat i nálezy do 5 m" (default vyp). Perzistentní; odchýlené
    jsou skoro vždy menšina → pulz je levný i u lokalit s tisíci nálezy.

### /mapa — vrstva Nálezy už nezůstane skrytá po `?find` prokliku
- Proklik na `/mapa?find=X` schová hromadnou vrstvu Nálezy, aby vynikl jeden
  zvýrazněný marker (záměr). Jenže ten vynucený „off" se **ukládal do
  localStorage**, takže návrat na prostou `/mapa` nechal Nálezy skryté, i když
  mají být defaultně zobrazené. Fix: highlight-driven „off" se **neukládá**
  (ruční zapnutí během highlightu se pořád uloží). Navíc **bump klíče**
  (`mapa.layers.finds` → `.v2`) zahojí prohlížeče, které už mají uložené to
  vadné „false" — spadnou zpět na výchozí zobrazeno.

### Domů — „Náhodný čtyřlístek" se na širokoúzkém okně otočí na šířku
- Showcase fotka vyplňovala 100 % šířky sloupce bez stropu na výšku, takže
  vysoký portrét na FullHD přetekl (vidět půlka). Nově: **vejde-li se
  vzpřímený, nech ho** (4K/vysoká okna beze změny); **nevejde-li se na výšku**
  (široké-krátké okno), **překlopí se na šířku** — pořád **plná šířka** (hrany
  lícují s párem prvního/posledního nálezu nad ním), teď dost nízký, aby byl
  **celý vidět**. Portrét originál se otočí o 90°, landscape originál se ukáže
  ve své **přirozené šířce**. Overlaye (ikony, datum) zůstávají **vzpřímené**,
  crop/lupa se otáčí s fotkou.
- Čistě CSS (per-image `@media (min-width:1280px) and (max-height:…)`, práh
  z rozměrů fota) — **žádný JS, žádné probliknutí**. Za flag `landscapeOnTall`,
  který posílá **jen showcase** → sdílená `ImageGallery` na detailu /sbirka se
  chová **beze změny**. Fullscreen (šetřič) se **neotáčí** (plní se dle výšky).

### /lokality — návrat zpět znovu rozbalí lokalitu
- Rozbalený řádek lokality se zrcadlí do URL (`?open=id,id2`) přes nativní
  `replaceState` (bez reloadu, bez re-renderu ostatních řádků). Po prokliku
  z rozbaleného řádku na detail nálezu / mapu a stisku **Zpět** se ty řádky
  znovu **rozbalí**. SSR čte `?open` → `defaultOpen`; klient ale na (re)mountu
  a při Zpět čte **živou URL** (`isOpenInUrl` + `popstate`), protože router
  cache po Zpět servíruje starý server render — bez toho to bylo „o krok
  pozadu" (rozbalilo se až po reloadu). Bez client-storage (jako filtry).
  `?open` není filtr — nesahá na dotaz.

### /lokality — na mobilu jen ikonky u tlačítek v řádku
- Tlačítka v nerozbalené části řádku lokality (Detail lokality / Zobrazit na
  mapě / Zobrazit nálezy lokality) se pod `lg` scvrknou **jen na ikonku s
  tooltipem** (`title`) — na telefonu se tři textová tlačítka jinak zalamovala
  do několika stísněných řádků. Text se vrací od `lg` (≥1024 px, kde se
  i nejdelší počet „12 494 🍀 (vč. dílčích částí)" + tři tlačítka vejdou na
  řádek) — **velké rozlišení beze změny**. Popisek zůstává `sr-only`, takže
  čtečky ho čtou i u ikonek.

### /lokality — rozbalený detail: náhledy prvního/posledního nálezu
- Rozbalená část řádku lokality přepracována kolem **prvního a posledního
  nálezu**:
  - **Ořezový náhled** (crop) nálezu doleva před popis — **klikatelný na
    detail nálezu** (`/sbirka/{id}`).
  - **Pin v pravém horním rohu** karty → **nález na mapě** (`/mapa?find={id}`).
    Skrytý u anonymizovaných lokalit, aby se neprozradila poloha skrytého
    místa (crop na /sbirka zůstává — self-anonymizuje se).
  - Titulky **„První 🍀 #id"** / **„Poslední 🍀 #id"**.
  - **Odstraněno** (redundantní — je to výš v nerozbalené části): panel
    „Celkem nálezů" a tlačítka „První nález" / „Poslední nález" / „Vše ve
    sbírce". Tlačítka nahrazuje klik na ořez.
- V nerozbalené části **„N nálezů" → „N 🍀"**.
- Crop náhledy prvního/posledního nálezu dodává `listLocations` jedním
  dávkovým dotazem (po foldu rodič/dítě). Uklizeny mrtvé i18n klíče
  (`totalFinds`, `firstFound`, `lastFound`, `firstFindLink`, `lastFindLink`,
  `allInCollectionLink`, `ownVsChildren`).

### /mapa — panel Vrstvy se na mobilu už nepřekrývá s detailem lokality
- Na mobilu se rozbalený panel **Vrstvy** kreslil **za** kartou detailu
  lokality (vyšší z-index) → toggly byly schované. Nově tvoří obě karty
  jeden **flex-sloupec**: Vrstvy se rozbalí **přes celou šířku** a detail
  lokality **odsune pod sebe** (žádný překryv). Sbalený zůstává úzký (w-40),
  takže pilulka „Lokality" vpravo prosvítá skrz (`pointer-events-none` na
  kontejneru, karty si je zapínají zpět). Desktop beze změny — Vrstvy a
  detail zůstávají vedle sebe (flex-řádek). Sjednoceno do jedné responzivní
  karty (dřív se detail renderoval zvlášť pro mobil a desktop).

### Navbar detailu, info ikona na Domů, anon lokality
- **/sbirka/[id] — navbar už se nesmršťuje na úzkou fotku.** Lišta prev/next
  s „Zpět na sbírku" má nově vlastní **komfortní min šířku (768 px)**
  nezávislou na fotce; fotka + mapa + fakta si drží svou (klidně menší)
  šířku. Tím zmizel překryv tlačítka „Zpět na sbírku" přes odkaz na
  předchozí nález u úzkých/nekvalitních fotek. **Široké fotky beze změny** —
  jejich šířka floor stejně převyšuje, takže navbar u nich lícuje s fotkou
  jako dřív. (`photoBox.layoutWidthCss` vedle `widthCss`; odstraněn nefunkční
  `minWidthPx` z `ImageGallery`.)
- **Domů — ⓘ ikona nápovědy k lístečku** přesunuta k **pravému hornímu rohu**
  kartičky pro všechna rozlišení (dřív na mobilu vlevo u špendlíku). Horní
  hrana ikonky lícuje s horní hranou nakloněné kartičky, mezera ~20 px na
  tabletu/desktopu; na úzkém telefonu menší (kartička skoro vyplní šířku,
  plná mezera by ikonu vytlačila mimo obrazovku).
- **/lokality — anonymizovaná lokalita** v rozbaleném detailu nově ukazuje
  **počty podle stavů + první a poslední nález** (nálezy jsou stejně
  dostupné přes „Zobrazit nálezy", každý si drží vlastní anonymizaci na
  /sbirka). Skrytá zůstává jen **identita místa** — přesná poloha, GPS,
  mapa i katastr.

### Počty v hlavičce (/sbirka, /lokality) + „Ukázat nálezy" na /statistiky
- **Počty přesunuty na úroveň hlavního titulku, zarovnané doprava.** Místo
  počtu *vyfiltrovaných* (ten je teď v „Filtr je aktivní" pod filtry) hlavička
  ukazuje **filter-independent** souhrn: **počet lokalit · celkový počet
  nálezů**. Na /lokality navíc **v závorce počet anonymizovaných**. Řádek
  pod titulkem (redundantní) odstraněn. Sdílená komponenta
  `FilterablePageHeader` (obě stránky). Na /sbirka se s počty přesunulo i
  **přesýpací tlačítko** rozbalující „Sbírka se postupně doplňuje".
- **/statistiky — „Top 10 lokalit"**: nové tlačítko **„Ukázat nálezy"** mezi
  „Detail" a „Mapa" v každém řádku → proklik `/sbirka?loc=<id>` (stejně jako
  „Nejlepší den" na Domů, mapa a lokality).

### /lokality sladěno s /sbirka (+ sdílené komponenty)
- **Ikona nápovědy bez kolečka** — borderless je nově **default** v
  `HelpDialog`, takže /sbirka, /lokality i /statistiky vypadají stejně
  (/mapa má vlastní styl). Redundantní override na /sbirka odstraněn.
- **Kaskáda Stát ↔ Město** ve filtru lokalit jako na /sbirka (výběr města
  připne stát, výběr státu zúží města). Města i státy nově berou ze
  **sdíleného `getFilterOptions`** (nese vazbu město→stát).
- **„Zrušit filtry"** přesunuto z toolbaru na **spodek filter-baru** (stejné
  místo jako /sbirka); zachovává řazení, čistí jen filtry.
- **Řádek „Filtr je aktivní — N 🍀 lokalit odpovídá filtru (*popis*)"** pod
  filtry, stejně jako nedávná korekce na /sbirka. Počítá vyfiltrované
  lokality a popisuje filtr (hledání / město / stát). `sort` už nepočítá
  jako filtr (jako na /sbirka).
- **Sjednoceno**: nová sdílená `FilterActiveNotice` (používá /sbirka i
  /lokality) + reuse `buildFilterSummary` a `getFilterOptions`. Oba
  filter-bary zůstávají zvlášť (filtrují jiné entity), ale sdílí tyto kusy.

### Drobné korekce stylu
- **Karta zajímavostí (Domů)**: tlačítko „další fakt" (shuffle) je nově
  **inline za odpočtem času** dole uprostřed karty — v rohu kolidovalo s
  #id (vpravo) i watermark smajlíkem (vlevo). Info ikona (ⓘ) ztratila
  kolečkový rámeček a přesunula se **vlevo vedle špendlíku** na horní hranu
  karty. Dekorativní **čtyřlístek** v levém horním rohu (mobil) je
  **zrcadlově převrácený** (`-scale-x-100`).
- **/lokality — bary stavů**: po rozbalení detailu lokality mají pruhy
  jednotlivých stavů **stejnou délku** nezávisle na šířce štítku stavu
  (grid s fixním sloupcem pro štítek místo flexu).
- **Detail nálezu — vysoké/úzké fotky**: fotka, kterou 70vh height-cap
  scvrkne do úzkého proužku (např. `/sbirka/165` = 739×1600 → ~290 px),
  **uvolní cap až na ~28rem** (nikdy přes native px → žádný upscale), takže
  se zobrazí pohodlně široká a **celý zarovnaný sloupec** (fotka + navigace
  + lokační mapa) se roztáhne s ní. Široké fotky beze změny (jejich
  cap-šířka floor převyšuje). `minWidthPx` v `photoBox` řídí fotku i chrome
  přes jednu `widthCss` (galerie dostává stejnou hodnotu). *(Oprava
  předchozího pokusu, který podlažoval jen chrome → nesoulad fotka vs
  navigace.)*
- **/mapa — scroll hlavičky**: stránka mapy nově **zamyká scroll a skrývá
  patičku** (`:has([data-map-fullscreen])`), takže mapa vlastní celý
  viewport pod sticky hlavičkou. Dřív šlo scrollovat s kurzorem nad
  hlavičkou a Leaflet panes (vysoký z-index) přejely přes ni.

### Odolnost deploye — čtyřlístková obrazovka i pro „rozbitý styl"
- **Detekce rozbitého CSS během deploye.** Když se build zruší mid-flight
  (timeout / superseding push), starý PM2 proces dál servíruje HTML s hashi,
  které přebuild smazal → assety vrací 404 a stránka se vykreslí **bez
  stylů** (nic nespadne, takže `global-error` se nespustí; často je i JS
  mrtvý, takže React guard by se nezhydratoval). Nový **inline nonced
  skript** (`DeployHealthScript`, vzor dle `ThemeScript`) hlídá `error` na
  stylesheetech + probne na `window.load`, jestli platí Tailwind `.hidden`;
  když ne, vykreslí čtyřlístkovou „Web se aktualizuje…" obrazovku a
  auto-reloadne (throttle 20 s, cap 10×) do doběhnutí buildu. Funguje i bez
  živého JS, protože jede přímo ze SSR HTML.
- **Deploy scéna vytažena** z `global-error.tsx` do sdílené `DeployScene`
  (chunk/JS pády = plná animovaná scéna, rozbitý-styl = odlehčený overlay).
- **Timeout deploye 15 → 25 min**, aby pomalý build **doběhl** místo zrušení
  mid-build (což `.next/static` rozbije). Příčina outage 2026-07-08.

### /sbirka — vylepšení filtrů a UX (série)
- **Nadpis** „Sbírka nálezů" → **„Sbírka 🍀"**.
- **Ikona nápovědy** už není v kolečku s rámečkem — jen samotná ikonka.
- **Banner „Sbírka se postupně doplňuje"** je nově **skrytý** za malým
  přesýpacím tlačítkem u „Počet nálezů celkem" (dřív zabíral místo nad
  filtry pořád); rozbalí se kliknutím.
- **Přepnutí jazyka** (CS ⇄ EN) nově **zachová query string** — filtry,
  řazení a hledání na /sbirka (i parametry jiných stránek) přežijí, dřív
  se přepnutím jazyka mlčky vynulovaly.
- **Text „Filtr je aktivní"** nově zní „…N 🍀 odpovídá filtru (*popis*)"
  s lidským popisem aktivních filtrů (např. „datum po 25. 12. 2024",
  „stav Darovaný", „sběr …"). Cíl: po prokliku z „Nejlepší den"/statistik
  uživatel hned vidí, čím je výběr zúžený. Popis je ve sdíleném helperu
  `buildFilterSummary` (použije ho i mapa).
- **Tlačítko „Zobrazit na mapě"** se nově zobrazí **jen když vyfiltrované
  nálezy spadají do jedné mapovatelné lokace** (výslovná lokace s aspoň
  jedním nálezem, nebo výběr, co se do jedné lokace scvrkl). Dřív vedlo
  i na prázdnou/anonymizovanou mapu (anonymní nálezy nemají bod). Po
  prokliku navíc **panel detailu lokality na mapě ukazuje kontext filtru**
  („Zobrazení odpovídá filtru: …"), takže uživatel ví, proč jsou nálezy
  ztlumené. /mapa nově přebírá i `fromTs/toTs` (přesný sběr).
- **Fix highlightu na mapě po prokliku**: filtrový highlight z deep-linku
  měl v painteru absolutní přednost, takže po příchodu z /sbirka klik na
  lokaci nezvýraznil její nálezy („překlikávání nefungovalo"). Nově se
  filtrový highlight „spotřebuje", jakmile uživatel sám klikne lokaci
  (`highlightCleared`), a zvýraznění přejde na kliknutou lokaci — a kontext
  filtru v panelu zmizí, aby netvrdil filtr, který už není vidět.
- **Faceted county v comboboxech**: u každé položky (stát, město, lokalita,
  stav, rok) je nově **počet nálezů, který reaguje na ostatní aktivní
  filtry** — např. po výběru „Darovaný" ukazuje stát/lokalita počty jen
  darovaných. **Nulové možnosti se z nabídky skryjí** (kromě aktuálně
  zvolené). County počítá `getFacetCounts` (každá dimenze vynechá svůj
  vlastní filtr; nálezy dětských lokací se rolují do rodiče, ať sedí, co
  výběr rodiče reálně vrátí).
- **County u toggle „S fotkou daru" a „Skrýt největší lokalitu"** nově
  odpovídají tomu, co se reálně skryje/zůstane vůči aktuálnímu filtru
  (dřív byly statické, nezávislé na filtru).
- **Stav je nově multi-select (AND)**: lze vybrat víc stavů, např.
  „Ztracený" + „Anonymizovaný" → nálezy, které mají **oba** stavy. Nabídka
  ukazuje jen stavy, co s výběrem **koexistují** (co-occurrence county;
  ostatní zmizí). Nativní `<select>` nahrazen checkbox dropdownem
  (`StateMultiSelect`), URL nese opakované `?state=`. Staré single-stav
  deep-linky (`?state=DONATED` ze statistik/Domů) fungují beze změny.
- **Nápověda `/sbirka`** aktualizována dle všech změn (multi-select stavů,
  faceted county + skrývání nulových, tlačítko na mapu jen pro jednu lokaci
  + kontext filtru, „Filtr je aktivní" řádek, přežití filtrů při změně
  jazyka) + nadpis „Sbírka 🍀".
- **Deep-link `?loc=X`** (proklik „Top lokalita" / statistiky / lokality /
  mapa → „Ukázat nálezy") nově **nastaví i dropdowny Stát a Město** podle
  zvolené lokace — stejně, jako když lokalitu vybereš přímo ve filtru.
  Dřív zůstaly na „Všechny" (nekonzistentní). Odvození je klientské
  (URL zůstává čistá `?loc=X`).

### Nejoblíbenější nálezy — ořez místo originálu (Domů + /statistiky)
- Tlačítko „nejoblíbenější" na Domů a leaderboard **„Top 10
  nejoblíbenějších"** na `/statistiky` ukazovaly thumbnail **originální**
  fotky. Teď preferují **ořez čtyřlístku** (stejně jako dlaždice `/sbirka`) —
  ve `getTopFindsWithThumbs` se dotahuje i CROP obrázek a bere se přednostně,
  s fallbackem na primární originál. Jedna změna, obě plochy (home tile
  `limit 3` i tři okna leaderboardu `limit 10`).

### Dark theme — brand-800 dodefinováno + zelené popisky sekcí (celý web)
- **`brand-800` konečně definováno** (v `@theme` i v dark bloku, interpolace
  mezi 700 a 900). Dřív `--color-brand-800` neexistoval: `text-brand-800`
  (odznaky „darováno" / části lokace, aktivní stránkování, „voted" palec)
  padal na zděděnou barvu textu a `bg-brand-800/40` (admin/audit) se počítalo
  jako **průhledné**. Teď mají reálnou tmavou/světlou zelenou (kontrast
  8,9–11,9:1 v obou motivech).
- **„Eyebrow" nadpisy sekcí** (`uppercase tracking-wide`) přebarveny ze šedé
  na **`brand-700`** kvůli konzistenci — nejdřív `/statistiky` (17), pak
  sjednoceno i na **Domů, lokality, `/sbirka` toolbar a `/mapa` sidebar**
  (dalších 13). Zelený akcent jako jinde na webu (hodnoty u nich už zelené
  byly). Kontrast 7,8:1 (světlý) / 10,2:1 (dark). Popisek **„GPS"**
  (`gps-value`, ~175× na `/lokality`) v default tónu je taky zelený — jen
  samotná souřadnice zůstává neutrální `gray-800` (popisek zelený, hodnota
  neutrální). Neutrální **záměrně** zůstávají: muted stavy (jubilejní
  placeholdery), legenda kompasu a datové popisky.

### Dlaždice /sbirka — banner s pinem + lajkem, dark popup na mapě
- **Banner dlaždice** přeskládán: **pin s proklikem na mapu** (`/mapa?find=<id>`,
  stejný odkaz i gate jako v seznamu — `!isAnonymized && coordinates≠null`)
  vlevo, **`🍀 #id`** uprostřed (odkaz na detail), **hlasovací tlačítko** vpravo
  (varianta `default` — pilulka s počtem, sedí na plný podklad líp než plovoucí
  overlay chip). Lajk se tím přesunul z overlaye fotky do banneru. Dlaždice už
  není jeden vnější `<Link>` — pin i lajk jsou **sourozenci** detail-odkazů
  (validní HTML, žádné vnořené `<a>`/`<button>`).
- **Leaflet „highlight" popup v dark theme** (bublina zvýrazněného nálezu na
  `/mapa`) měl natvrdo světlý gradient (`#f0fdf4→#ffffff`) → v tmavém režimu
  svítil jako bílý ostrov. Přidán `[data-theme="dark"]` override: **tmavě zelené**
  pozadí (record varianta **zlaté**) + světlá zavírací „×". Text uvnitř popupu
  přepnut z literálních hex na `var(--color-*)` tokeny, takže se **sám obrací**
  (tmavý na světlém / světlý na tmavém) a světlý motiv zůstává beze změny.

### /sbirka — datum čitelné i v dark theme + zapamatované zobrazení
- **Datum v dlaždici** má teď fixní **světlou zelenou** (`#bbf7d0`) přes inline
  `color` (ne Tailwind třídu): dark theme obrací barevné třídy, takže se
  `text-white` převracel na černou → „tmavé na tmavém". Gradient pod ním je
  fixní tmavý, takže text musí být fixně světlý v obou režimech.
- **Zapamatování zobrazení**: volba **dlaždice/seznam** se ukládá do funkční
  cookie `view` (1 rok), server ji čte jako výchozí → drží se napříč
  návštěvami, bez blikání. **Dlaždice jsou nově výchozí pro všechny** (dřív jen
  telefony přes UA; desktop/tablet měl seznam). Nová cookie doplněna do
  „Ochrana soukromí" (funkční, neslouží ke sledování).

### Dlaždice + čtyřlístková chybová stránka
- **Datum v dlaždici** `/sbirka` je čitelné i na světlých fotkách — silný spodní
  gradient + dvojitý text-shadow, obojí **inline stylem** (Tailwind arbitrary
  `text-shadow` se spolehlivě nekompiloval, takže první pokus nebyl vidět).
- **Dark theme:** smajlík autora v navigaci detailu nálezu (první/poslední nález
  → „snad brzy") dostal `theme-invertible` — ve tmavém režimu je světlý jako
  v patičce (dřív černý na černém, neviditelný).
- **Hlasovací tlačítko** v dlaždici používá `variant="overlay"` (kulatý
  bílý/blur chip, brand barva po hlasování) místo vlastního obalu — čistší.
- **Nová globální chybová stránka** (`src/app/global-error.tsx`) místo ošklivého
  Next defaultu „Application error: a client-side exception…": čtyřlístková
  scéna s animací — houpající se čtyřlístek (mapová ikona), stoupající lístky,
  třpyt ✨, střídající se vtipné hlášky („Sázíme nové čtyřlístky…"). Při chybě
  načtení chunku (typicky **během deploye**) se stránka **sama obnoví** za 4 s
  (pojistka proti smyčce: max 1× za 20 s). Self-contained — vlastní
  `<html>/<body>`, inline styly, žádný Tailwind/next-intl (běží mimo layout).

### Statistiky — kratší TTL cache (cluster prodleva po syncu)
- Po syncu se `/statistiky` občas neobnovila, zatímco hlavní strana ano (např.
  745 vs 740 hledání). Příčina: **PM2 cluster** (2 workeři), každý má vlastní
  in-memory kopii statistik; `revalidateTag("stats")` z pingu dorovná jen
  workera, který ping obsloužil, takže málo navštěvovaná `/statistiky` dojížděla
  na starých číslech druhého workera (stránky jsou `force-dynamic`, jediná cache
  je tedy datová `unstable_cache`). **`STATS_REVALIDATE` sníženo 6 h → 10 min**,
  takže se taková divergence sama srovná do pár minut; běžný případ řeší
  `revalidateTag` okamžitě. (Plné odstranění by chtělo sdílený cache handler
  přes Redis — zatím není zapojený.)

### Sync — nálezy po skupinách (originál před ořezem, vzestupně)
- Protože `/sbirka` teď ukazuje jako náhled **ořez**, ořez vygenerovaný **dřív
  než originál** během syncu způsoboval, že web během importu vypadal rozbitě.
  Sync teď zpracovává každý nález jako **celek** — nejprve originál (zdroj
  `foundAt`), pak ořez — a nálezy jdou **vzestupně podle id**. Ořez se tak nikdy
  neobjeví před svým originálem a nálezy plynule přibývají. Propustnost stejná:
  concurrency 4 (jeden soubor na worker naráz) = stejné „4 soubory naráz" jako
  dřívější dva paralelní proudy `pMap(finds) + pMap(crops)`.

### /sbirka — přeuspořádání dlaždice (mřížka)
- Číslo nálezu přesunuto **nad fotku** jako centrovaný banner „🍀 #123"
  (+ odznak REKORD, pokud jde o rekord).
- **Palec hlasování** přesunut do **pravého horního rohu** fotky.
- **Datum a čas** jako overlay na **spodní hraně** fotky, na střed (bílý text
  na jemném gradientu kvůli čitelnosti).
- Z dlaždice **zmizely GPS, kód lokace i puntík odchylky** od lokace — celý
  spodní popisný banner je pryč (vše zůstává na detailu nálezu). Týká se jen
  mřížky/dlaždic; seznam (list) beze změny. Uklizeny osiřelé importy.

### Statistiky — „Top 10 lokalit" i podle počtu sbírání
- Žebříček „Top 10 lokalit" má nový přepínač **„Podle sbírání"** — kolikrát jsem
  na dané lokalitě byl na čtyřlístkách (počet hledání). V řádku: **počet hledání**
  (sloupec) + **průměrný počet nálezů na hledání** + celkem nálezů; vedle
  přepínače baseline „⌀ nálezů / hledání".
- Sběr (session) = běh nálezů max 15 min od sebe (`STATS_SESSION_GAP_MS`, stejné
  pravidlo jako „Odhadovaná doba sbírání"). Počítá se v `getStatsTopLocations`
  (sub-části se skládají do master lokace jako u „podle počtu"); nový typ
  `LocationSessionPoint` + `topLocationsBySessions` / `avgFindsPerSession`.

### Hlavní strana — širší záplava + výraznější „→ pole"
- **Záplava čtyřlístků** roztažena přes **šířku obsahu stránky** (jak nav/stat
  karty — `inset-0` za sekcí, ne celé okno) a za celý blok darování (nabídka →
  odlétající → pole → počet → hledání). Rozmístění je **rovnoměrné** —
  jittered grid (`buildFlood` 9×7, jeden čtyřlístek na buňku + deterministický
  posun), opacita slábne ke středu kvůli čitelnosti textu.
- Tlačítko **„→ pole"** je **~1,5× větší**, používá **novou mapovou ikonu
  čtyřlístku** (srdíčkové lístky + tmavý obrys + žilky), posunuté níž na svislý
  střed vizualizace, a přibyl mu **třpyt (✨)**.
- Odkrytí/zakrytí pole je **plynulé** — grid-rows `0fr→1fr` animace (+ `inert`
  na skrytém obsahu, aby odkazy nebyly v tab pořadí / a11y stromu).

### Hlavní strana — reorganizace (patička, tagline, pole)
- **„Poslední aktualizace sbírky"** (+ ⓘ založení / poslední backfill) přesunuta
  z hero do **globální patičky** jako druhý řádek. Nový lehký cachovaný
  `getCollectionFreshness` (`queries/home.ts`, tag „stats" → obnoví se po syncu),
  aby patička nemusela tahat celý `getHomePageData` na každé stránce.
- **Tagline** „Veřejná prezentace soukromé sbírky čtyřlístků…" **odstraněn**
  z hlavní strany (popis webu nese `<meta description>`); mrtvý i18n klíč
  `Home.intro` smazán (cs + en).
- **Pole darovaného štěstí** přesunuto ze spodku strany **mezi vizualizaci
  odlétajících čtyřlístků a počet „Komu už putovalo štěstí"**; **defaultně
  skryté**, odkryje ho tlačítko **„→ pole"** na konci vizualizace (dřív kotva
  `#pole` na spodní sekci → teď přepínač, nový klient `DonatedFieldReveal`;
  `DriftSvg` rozdělen na `DriftClovers` + toggle).
- Tím se **nabídka darování (se záplavou)** posunula výš — hned pod fakta v hero.

### /sbirka — v seznamu i mřížce rovnou ořez nálezu
- Náhled nálezu v `/sbirka` (mřížka i seznam) je teď rovnou **ořez** (close-up
  čtyřlístku, `CROP`) místo hlavní fotky — v malém náhledu je čitelnější; celá
  fotka je o klik dál na detailu. Helper `cropVariant` vybírá CROP (fallback na
  originál), data už byla k dispozici (`find.images`). Nahradilo to krátce živý
  hover-náhled ořezu (ten už není potřeba).

### Sync — nálezy bez lokace se po pozdním nahrání map nedorovnaly
- **Příčina:** sync přeskočí **celé** zpracování nálezu, když se jeho foto
  nezměnilo (`mtime`), včetně upsertu `location_id`. Když se udělá sync
  s **chybějícími** lokačními mapami, nálezy dostanou `location_id = null`;
  po nahrání map a dalším syncu se ale fotky nezměnily → přeskočily se →
  lokace se nikdy nedoplnila (např. `/sbirka/837`).
- **Oprava:** nový průchod `reconcileFindLinks` na konci fáze finds znovu
  přiřadí `location_id`/`map_id` z názvu souboru + přítomných map, nezávisle
  na tom, jestli se foto změnilo. **Konzervativní** — jen doplní/opraví, nikdy
  nevynuluje nález, jehož mapa v běhu chybí (mapless/částečný sync tak nesmaže
  lokace). Běží každý ostrý sync (self-healing), loguje `relinked`. Řešení:
  stačí spustit normální `pnpm sync` (bez
  `--force-regen`, žádné překódování fotek). Detail v `docs/sync-workflow.md`.

### Statistiky se po syncu neobnovovaly (cache)
- **Příčina:** `/statistiky` (a statové panely na `/`) cachují agregace přes
  `unstable_cache(tag: "stats", revalidate 6 h)` + ISR stránek. `pnpm sync`
  z Termiusu běží mimo Next runtime a **neinvaliduje nic** (dělal jen IndexNow
  ping), takže se každá sekce obnovila teprve po vypršení vlastního 6h časovače
  — každá v jiný čas → sekce se navzájem i s `/sbirka` (ta je `force-dynamic`,
  čerstvá) neshodovaly. Výpočet je přitom správný: kalendář i „průměrné tempo"
  počítají rok byte-identickým SQL (`EXTRACT(YEAR FROM found_at)`), DB běží
  v UTC. Šlo tedy o **přechodnou staleness**, ne chybu v číslech.
- **Oprava:** sdílený helper `revalidatePublicSurfaces()`
  (`src/lib/revalidate.ts`) = `revalidateTag("stats")` +
  `revalidatePath("/","/sbirka","/statistiky","/lokality","/mapa")`. Volá ho
  admin-UI sync (`syncRunner.ts` — dřív volal jen `revalidatePath`, chyběl
  `revalidateTag`, takže se datová cache statistik nevyčistila ani tam) i nový
  endpoint `POST /api/admin/revalidate` (bearer `REVALIDATE_TOKEN`,
  timing-safe, fail-closed bez tokenu). `pnpm sync` ho na konci ostrého běhu
  pingne přes `127.0.0.1` (`src/lib/revalidatePing.ts`), takže se statistiky
  obnoví **hned** místo čekání na 6h TTL. Bez tokenu no-op; cluster-safe
  (invalidace přes sdílený on-disk `.next/cache`).
- Nový volitelný env **`REVALIDATE_TOKEN`** (viz `.env.example`); detail v
  `docs/sync-workflow.md` → „Revalidace cache po syncu".

### Mapa — velikost ikon nálezů + barevné odlišení odchýlených
- Pod „Nálezy" ve Vrstvách přibyly dva ovladače (sub-řádky vedle „Skrýt
  odchýlené"):
  - **Posuvník „Velikost ikon"** — zvětší/zmenší body nálezů na mapě
    (0,6–2×, výchozí 1× = dosavadní 10 px). Ukládá se v prohlížeči.
  - **Přepínač „Barevně odlišit odchýlené"** (výchozí zapnuto) — body
    dostanou stejné třípásmové barvy (zelená/žlutá/červená) jako v `/sbirka`
    a na detailu nálezu: zelená = na lokaci, žlutá = mimo lokaci ale v lokační
    mapě, červená = mimo všechny mapy. Reaguje na „Skrýt odchýlené" jako dřív
    (žlutá + červená = odchýlené).
- Server tuple `findCoords[4]` se z binárního `deviated` (0/1) změnil na
  **`tone` (0/1/2)** — počítáno **jedním** SQL `CASE`, který znovupoužívá
  stejná pravidla jako `/sbirka` (`locationOffsetToneClass` + `withinMap`
  EXISTS proti `location_maps.image_bounds`), nepočítá se nic znovu. `CASE`
  zkratuje na zelené (běžný případ), takže amber EXISTS běží jen pro menšinu.
- Konstanty velikosti v `constants.ts` (`MAP_FIND_ICON_*`). Nápověda Vrstvy
  (`MapaHelp.sectionLayers`) doplněna o oba ovladače.
- **Nová ikona nálezu** — bod nálezu je teď vykreslený **čtyřlístek** (čtyři
  srdíčkové lístky do „X" s tmavým obrysem a tmavými „žilkami" sbíhajícími se
  ke středu), místo dřívějších čtyř slitých koleček s tmavým jádrem. Kreslí se
  na canvas v `createSprite` (`find-dots-canvas.ts`), jednou předrenderované na
  tón, takže překreslení zůstává rychlé; barvy tónů se nemění.

### Hlavní strana — přepracovaná sekce „darování štěstí"
- Nabídka darování + LinkedIn se přesunula nahoru (ze spodní „malé omluvy")
  do nové **`GiveAwaySection`** nad „Komu putovalo štěstí". Pořadí odshora:
  **záplava čtyřlístků + nabídka + LinkedIn** (bez rámečku/pozadí, ~32
  kolébajících se čtyřlístků) → **putující čtyřlístky s „přistávacím"
  čtyřlístkem → Pole** (kotva `#pole`) → **počet „Komu už putovalo štěstí"** →
  **vyhledávač darovaných** („Dostal jsi čtyřlístek?").
- Dole zbyla jen **„Malá omluva"** (bez nabídky) a pod ní „Pole darovaného
  štěstí" beze změny.
- Uklizen mrtvý kód (starý `DonatedShowcase` + dočasný debug přepínač konceptů).
- Smajlík u nabídky darování zjednodušen `🍀😇💌` → `🍀💌`; svatozář (😇) zůstává
  jen dole u „Malé omluvy".

### Hlavní strana — zrušena sekce „Retrospektiva"
- Odstraněna spodní sekce **„Retrospektiva"** (look-back mřížka napříč roky).
  Uklizen i mrtvý kód: komponenta `retrospective-grid.tsx`, query
  `queries/retrospective.ts`, fetch/import na hlavní straně a celý i18n
  namespace `Retrospective` (cs + en).

### Hlavní strana — panel „Odhadovaná doba sbírání" + centrování Top lokality
- Nad třemi ukazateli je nově **panel přes celou šířku** s **„Odhadovanou
  dobou sbírání"** + průměrným tempem (od počátku sbírání) — stejná část jako
  na `/statistiky`. Vytaženo do sdílené `TimePaceSummary` (statistiky ji
  používá taky; per-year rozpad zůstává jen tam).
- **Fix**: název lokality v panelu „Top lokalita" byl mírně vlevo (kvůli
  `pr-8` kolem proklik tlačítka na detail) → `px-8` (symetrické = zůstane na
  střed, pořád mimo tlačítko).

### Hlavní strana — „Zajímavosti" jako ⓘ popover u lístečku (místo dlaždice)
- Dlaždice **„Zajímavosti o čtyřlístcích"** z řady ukazatelů odstraněna (řada
  je teď 3 sloupce). Její obsah (počet zajímavostí + z toho autorských, počet
  a názvy kategorií) je teď **ⓘ popover v rohu rotujícího lístečku** v heru
  (`CloverFactsInfoButton`) — bez tlačítka „Další" (to má lísteček vlastní).
- **Mrtvý kód uklizen**: `CloverFactsStatCard`, window event
  `CLOVER_FACT_ADVANCE_EVENT` + jeho listener v kartě, i18n klíče `tileNext*`.
- „Naposledy darováno" ukazuje nově **jen datum** (bez času — darování je týž
  den, čas byl šum).

### Hlavní strana — čerstvost sbírky do jedné řádky (+ⓘ) + „naposledy darováno"
- Tři řádky metadat pod úvodem (založení / poslední aktualizace / poslední
  doplnění historických) nahrazeny **jednou řádkou** „Poslední aktualizace
  sbírky … (+N)"; datum založení a poslední backfill se schovaly za **ⓘ
  rozbalení** (nová klientská `CollectionFreshnessNote`).
- Do sekce **„Komu už putovalo štěstí"** přibyla řádka **„Naposledy darováno:
  {datum a čas}"** — reálné datum+čas nálezu (`found_at`) nejnovějšího
  darovaného čtyřlístku (nový `lastDonatedAt` v home query).

### Admin — check „bez EN překladu" s inline editací
- Nové kontroly **„Poznámky nálezů bez EN"** a **„Popisky map bez EN"** ve
  vlastní skupině **Překlady (EN)** na `/admin/checks`. Po syncu nových
  nálezů/map hned ukážou, u kterých chybí anglická varianta.
- **Inline editace:** u každého řádku tlačítko **„pozn.“** otevře CZ/EN editor
  přednastavený českým textem a **prázdným EN** (aby nevznikla nechtěná kopie
  češtiny). Uložení zapíše override a řádek po refreshi zmizí. (Alternativa:
  hromadně v sekci Překlady.)
- Sdílí `collectNotesToTranslate` s exportem, takže počty „bez EN" sedí napříč
  `/admin/checks` i `/admin/translations`.

### Admin — dávkový CZ→EN překlad poznámek (stáhnout/nahrát na /admin)
- Nová sekce **`/admin/translations`** („Překlady"): **stáhne** JSON s českými
  zdrojovými texty poznámek nálezů + popisků map; po přeložení ho **nahraješ
  zpět** — zapíše se jen `en` do override vrstev (čeština dál sleduje název
  souboru / LSP). Ukazuje počty „celkem" a „bez EN".
- **Dvě varianty stažení:** *„Vše (ke kontrole)"* (`?all=1` — i položky, co už
  EN mají, s přiloženým současným `en`, na odhalení nepřeložených CS-kopií) a
  *„Jen nepřeložené"*.
- **Bez SSH/pnpm** — celé přes autentizované admin API (`notes/export` GET
  download, `notes/import` POST). Po importu se veřejné stránky přegenerují.
- **Ochrana soukromí:** export vynechává anonymizované + darované nálezy a
  anonymizované mapy (jejich text se veřejně nezobrazuje → nesmí opustit
  server, CLAUDE.md §6). Ven jde jen text, co už tak visí veřejně.
- Sdílená logika v `src/lib/noteTranslations.ts`.

### Admin — override popisků lokačních map pro web (CZ/EN)
- Doplněk k override poznámek nálezů: na `/admin/files/maps` má **každá mapa**
  tlačítko **„pozn."** s **CZ + volitelnou EN** variantou popisku. Uloží se do
  `data/.admin/map-note-overrides.json` (klíč = MAP_ID) — **mezivrstva jen pro
  zobrazení**, název souboru ani DB řádek se nemění. Přežije rsync i re-sync.
  (`src/lib/mapNoteOverrides.ts` + `files/maps/note-override-action.ts`.)
- **Web**: popisek (figcaption) pod lokační mapou — v **detailu nálezu** i na
  **`/lokality/[mapId]`** — bere přednostně override; bez EN varianty se v EN
  ukáže česky s upozorněním „🇨🇿 In Czech only".
- Sdílené UI: `NoteOverrideButton` se přesunul do `files/_shared/` a bere akci
  + hint jako props (nálezy → `setFindNoteOverride`, mapy → `setMapNoteOverride`).
- Nový `czechOnly` klíč v i18n namespace `LocationDetail` (dřív jen `FindDetail`).

### Hlavní strana — showcase přesně přes kontejner + stavy nahoře i na mobilu
- **Fotka „Náhodný 🍀"** teď vyplní **přesně 100 % kontejneru** (`fill`), takže
  její levá/pravá hrana sedí na levou hranu první a pravou hranu poslední
  fotky (dřív byla o ~8 px užší kvůli nativnímu stropu 1200 px < 1216 px).
  `photoDisplay` má nový `fill`.
- **Indikátory stavů** (StateBadges) jsou teď **nahoře na všech velikostech**.
  Na mobilu dřív skákaly dolů a **kolidovaly s datem/GPS** overlayem vlevo
  dole. Týká se všech fotek s overlay stavy (hlavní strana i detail).

### Hlavní strana — showcase/První-Poslední přes celou šířku + rotace + lupa
- **Fotky „Náhodný 🍀" i „První vs poslední"** teď **vyplní celou šířku
  sloupce** (zrušen výškový strop) — okraje sednou na „Nejoblíbenější".
  Portrét proto vyjde vysoký a spodek se odscrolluje; to je zvolený kompromis
  (velká fotka přes celou šířku > vejít se celá na výšku). `photoDisplay` má
  nový `maxVh: null` = bez stropu.
- **Landscape fotky** se na showcase i u První/Poslední **otáčejí 90° CW na
  výšku** (jako na detailu) — konzistentní orientace.
- **První/Poslední** dostaly **lupu s výřezem** vpravo nahoře vedle liku (jako
  všude): query nově načítá i CROP obrázek (`HomeLatestFind.cropImage`).
- **Panel s počtem nálezů** má místo 3 řádků **2**: velké číslo a pod ním
  „nálezů (X nahraných)" — počet nahraných se přesunul do závorky.
- **Pozn.:** nález s nízkým rozlišením originálu (např. #17844 = 960×1280)
  zůstává užší i na plné šířce — layout ho záměrně neroztahuje nad nativní
  velikost, aby nebyl rozmazaný.

### Hlavní strana — „První vs poslední" jako dvě fotky; pryč titulky
- **Sekce „První vs poslední čtyřlístek"** už není dvojice vodorovných
  dlaždic — jsou to **dvě fotky nálezů vedle sebe** (na mobilu pod sebou),
  vyplňují šířku stránky s mezerou mezi nimi, **bez rámečku**. Nad každou je
  **na střed zarovnaný proklikávací nadpis** (`🍀 #1` vlevo = nejstarší nález,
  `🍀 #<max>` vpravo = nejnovější) mířící na detail. Overlaye nad fotkou
  stejně jako u „Náhodný 🍀": vlevo nahoře proklik na mapu (skryto u
  anonymizovaných), vpravo nahoře **like** (bez lupy), na horní hraně
  indikátory stavů, vlevo dole datum+čas a pod ním GPS. **Bez informací o
  lokalitě.** Výškový strop 80vh (dvě fotky sdílí výšku stránky).
- **Nadpis „Náhodný 🍀 #…"** je nově **zarovnaný na střed** (dřív vlevo).
- **Odstraněn titulek „Zajímavosti"** nad čtyřmi dlaždicemi na hlavní straně
  (a s ním i titulek „První vs poslední…" nad novou sekcí). Šest osiřelých
  i18n klíčů (`highlightsHeading`, `firstVsLatestHeading`, `latestFindDetail`,
  `latestFindShowOnMapShort`, `latestFindAnonymizedLocation`,
  `latestFindNoLocation`) smazáno z `cs.json`/`en.json`.

### Overlaye nad fotkou — brand barva (ladí s tlačítky) + 4K šířka
- **Barva textu/ikon** overlayů nad fotkou (detail nálezu i „Náhodný 🍀") je
  teď **`brand-700`** místo `gray-700` — takže v dark theme svítí **zeleně**
  (ne bíle) a **ladí s tlačítky „Mapa"/„Detail"** nad lokační mapkou. Týká se:
  fullscreen, refresh, pin na mapu, hlasovací tlačítko, lupa, datum+čas, GPS
  (nový `tone="brand"` u `GpsValue`), text o rotaci — a **ID lokace** vlevo
  nahoře nad lokační mapkou.
- **Fotka „Náhodný 🍀"** — výškový strop zvednut 80 → 85vh, aby landscape
  dosáhla plné šířky sloupce i na scaled-down 4K (~1080 CSS px).

### Mobil/responzivita — overlaye pod sebou + výškový strop showcase fotky
- **Datum a čas** + **GPS/rotace** overlay na spodní hraně fotky se už
  **nepřekrývají** — jsou naskládané pod sebou (datum nahoře, GPS/rotace pod
  ním), vlevo dole, na všech velikostech (týká se detailu nálezu i „Náhodný 🍀"
  na hlavní stránce).
- **Fotka „Náhodný 🍀"** už není full-width (portrét přetékal na FullHD) —
  dostala **výškový strop 80 % výšky okna**: na FullHD se vejde celá, na 4K
  zůstává velká (do nativní šířky). (`photoDisplay` má nový `maxVh` param,
  `ImageGallery` prop `maxVh`; `fullWidth` zrušen.)

### Oprava — mazání ořezů míjelo NFD názvy; upload teď nahradí osiřelé
- **Bug:** „Smazat všechny ořezy" smazalo DB CROP řádky, ale fyzické soubory s
  **NFD názvem** (diakritika z macOS, např. `RATIBOŘ`) neodstranilo —
  `safeBaseName` dělá NFC a přímý `fs.rename(NFC)` na NFD souboru hodil ENOENT a
  **tiše přeskočil**. Zůstaly osiřelé soubory, které pak blokovaly upload
  („už existuje"). Opraveno: delete teď používá **`resolveDiskPath`**
  (NFC-necitlivé porovnání), takže odstraní i NFD názvy.
- **Upload ořezů** nově: když soubor „už existuje", ale nález **nemá CROP řádek
  v DB** (= osiřelý soubor), upload ho **přesune do koše a zapíše nový**. Reálný
  synced ořez (má DB řádek) se dál chrání a odmítne. → osiřelé soubory z minulého
  mazání se při novém uploadu samy nahradí.

### Admin — hromadné „Smazat všechny ořezy" u checku celé-fotky
- Nad tabulkou checku „Ořez je celá fotka" je tlačítko **„Smazat všechny
  ořezy (N)"** (s potvrzením). Přesune všechny dotčené ořezy do
  `data/.trash/<ts>/crops/` (obnovitelné) a **smaže jejich `find_images` CROP
  řádky** — nálezy tak čistě zůstanou bez ořezu a z checku zmizí. Akce si
  offendery **re-derivuje serverově** (nemaže dle klientského seznamu), takže
  smaže jen to, co check aktuálně hlásí.
- Workflow: smazat → ořezat externě z originálů → nahrát přes /admin → sync.
  Detekce offenderů je teď sdílená (`wholePhotoCropOffenders`) mezi checkem
  i mazáním.

### Admin — nástroj „Ořezat" (crop dialog) u checku (fáze 2–4)
- U checku „Ořez je celá fotka" má každý řádek tlačítko **„Ořezat"**, které
  otevře **dialog se čtvercovým výběrem** (react-easy-crop — zoom/pan do
  čtverce). Uložení **přeořízne ořez z originálu na serveru**, nahradí soubor
  v `data/crops/` (starý se zálohuje do `data/.trash/`), **regeneruje
  watermarkované WebP** a rovnou aktualizuje `find_images` — změna je na webu
  hned (admin = zdroj).
- **EXIF GPS + datum pořízení se přenáší** z originálu na ořez (přes piexifjs),
  orientace se narovná na 1 (pixely už jsou narovnané). Auto-otočení dle EXIF
  originálu je ošetřené.
- Dialog **naviguje na další nález** z checku; tlačítko **„Přeskočit"** posune
  bez uložení. Ořezané řádky dostanou ✓ (z checku zmizí po přenačtení).
- Nové závislosti: `react-easy-crop` (UI), `piexifjs` (EXIF přenos).

### Admin check „Ořez je celá fotka" — náhledy + kopírování ID (fáze 1)
- Řádky checku teď ukazují **malé náhledy originálu a ořezu vedle sebe** — na
  první pohled vidíš, jestli je ořez skutečný výřez (vypadá jinak) nebo celá
  fotka (vypadá stejně).
- Tlačítko **„Kopírovat ID"** vykopíruje čísla všech dotčených nálezů (po jednom
  na řádek) do schránky — pro dořešení jinde.
- Neužitečné tlačítko „Přejmenovat ořez dle originálu" u tohoto checku skryto
  (zůstává jen u checku na neshodu názvů). Vlastní **„Ořezat" nástroj** přijde
  v další fázi.

### Admin check — „Ořez je nejspíš celá fotka, ne výřez"
- Nový check v `/admin/checks` (skupina „Originály ↔ ořezy") vypíše nálezy, kde
  má **ořez stejný poměr stran jako originál a pokrývá ≥50 % jeho plochy** —
  typicky celá fotka nahraná jako ořez (lupa nad fotkou pak neukáže žádnou
  změnu). Detekce je na **poměru stran + ploše**, ne na přesných rozměrech —
  chytí i zmenšené kopie (např. #13801: ořez 1077×1436 vs originál 1200×1600,
  stejné 3:4, 80 % plochy). Řádek nabídne chipy „Originál →" i „Ořez →".

### Detail nálezu — datum a GPS jako overlaye nad fotkou
- Datum a čas se přesunuly z popisku nad fotkou na **overlay vlevo dole nad
  fotkou**; GPS souřadnice (s přepínáním formátu) na **overlay na střed spodní
  hrany** — stejně jako to má sekce „Náhodný 🍀" na hlavní stránce. Datum je
  pinnuté na Europe/Prague.

### Detail nálezu — „Zpět na sbírku" na řádku navigace, u levého okraje fotky
- Tlačítko je **na stejné lince** jako prev/next navigace (absolutní overlay
  vycentrovaný na baru), zarovnané s **levým okrajem fotky**. Pod `md` se skryje
  a převezme ho „Sbírka" chip v app baru (skok nahoru). Pozn.: na úzkém sloupci
  portrétní fotky se širší text-tlačítko může nepatrně překrýt s „🍀 #předchozí".

### Detail nálezu — „Zpět na sbírku" jako tlačítko + šipky v navigaci
- Zpátky ze samotné **ikony ← na plné tlačítko „Zpět na sbírku"** (vlevo v
  navigačním baru). Od `md` nahoru je v baru; pod `md` se skryje a převezme ho
  kompaktní **„Sbírka" chip v app baru** (skočí nahoru jako na mobilu). Titulek
  „🍀 #číslo" zůstává vycentrovaný (dvě `flex-1` buňky balancují).
- Prev/next navigace dostala **decentní chevrony**: `‹` před „🍀 #předchozí"
  a `›` za „🍀 #další".

### „Náhodný 🍀" — bez rámečku, fotka na plnou šířku
- Titulek sekce i **rámeček karty odstraněny**; fotka teď zabírá **plnou šířku
  stránky** (nový `fullWidth` režim `ImageGallery` obchází výškový cap `min(100%,
  1200px, 70vh)`). Pozn.: u portrétních fotek je box vysoký (poměr stran).
- Klikací nadpis je teď **„Náhodný 🍀 #číslo"**, zarovnaný s levým okrajem fotky.
- Tlačítko „Další náhodný 🍀" zrušeno jako tlačítko → **refresh ikona-overlay**
  v levém horním rohu mezi fullscreen a mapou.
- Info „Mění se každých…" přesunuto z popisku pod fotkou na **overlay na střed
  spodní hrany** fotky (vedle datum-overlaye vlevo dole).

### „Náhodný 🍀" — overlaye nad fotkou jako v detailu
- Sekce na hlavní stránce přepracovaná do stejného stylu jako detail nálezu:
  - **Vote** a **„Na mapě"** jsou teď **overlaye nad fotkou** (vote vpravo nahoře,
    mapa vlevo nahoře vedle fullscreen ikony). „Na mapě" je jen ikona.
  - **„Detail nálezu"** tlačítko pryč — proklik je teď **klikací nadpis
    „🍀 #číslo"**. Vedle něj tlačítko **„Další náhodný 🍀"** (rotace).
  - **Datum a čas** = malý overlay vlevo dole (pinnutý na Europe/Prague, ať SSR
    a klient renderují stejný čas).
  - **Stavy nálezu** (LOST, DONATED, GIGANT, …) = indikátory na středu horní hrany
    fotky, stejně jako v detailu; lost nálezy jsou i tady odbarvené.
  - Kód + MapID lokality odstraněny; titulek sekce „Náhodný čtyřlístek" → „Náhodný 🍀".
- **Anonymizované** nálezy dál bez prokliku na mapu i bez map-indikátoru.

### Oprava — zmizelá fotka v „Náhodný čtyřlístek" na hlavní stránce
- Sekce showcase obalovala fotku do `w-fit` (shrink-wrap) kolem `ImageGallery`,
  jejíž šířka je `min(100%, …px, …vh)`. To je **cyklická závislost šířky** —
  některé prohlížeče ji vyhodnotí jako **nulovou** → box fotky zkolaboval na 0
  a sekce vypadala prázdně (overlaye slité doprostřed). Ověřeno CSS testem:
  `w-fit` → 0×0, explicitní šířka → 640×853.
- Wrapper teď dostává **explicitní šířku** `photoDisplay().widthCss` (stejně jako
  to už dělá detail nálezu), takže `100%` uvnitř galerie má definitní základ.
  Detail nálezu byl OK, protože nikdy `w-fit` nepoužil. Viz [gotcha #8](docs/gotchas.md).

### Oprava — anonymizovaný stav v dark theme (tmavé na tmavém)
- **Purple škála v dark theme byla neúplná** (chyběly odstíny 300/500/700) →
  odznak „Anonymizovaný" (`text-purple-700`) padal na default střední fialovou
  na tmavém pozadí (kontrast **2.19:1**). Doplněna celá škála → **7.92:1**.
- **Overlay „?" u anonymizované mapy** (`text-purple-50`) se v dark theme
  přemapoval na tmavou → tmavý text na tmavém scrimu (**1.17:1**). Label má teď
  pevnou světlou barvu nezávislou na theme → **14.00:1**. (Detail nálezu i
  dlaždice v seznamu.)
- Notice banner nad fotkou (`text-purple-900` na `bg-purple-50`) byl v pořádku
  (**13.58:1**) — neměněn. Ostatní theme (light, leaf) byly celou dobu OK.

### Admin — správa textů bannerů nad fotkou nálezu
- Nová sekce **`/admin/banner-texts`**: editace vysvětlujících pruhů nad fotkou
  nálezu (stavy `LOST` / `ANONYMIZED` / `DONATED` / `GIGANT` / `NO_GPS` /
  `NO_PHOTO` + zlatý odznak rekordu) v **češtině i angličtině**.
- **Override vrstva**, ne přepis překladů: výchozí texty zůstávají v
  `messages/<locale>.json`; vlastní verze se ukládají do
  `data/.admin/banner-texts.json` (přežije rsync i re-sync) a čtou se přímo na
  webu. Uloží se jen text, který se **liší od výchozího** — úprava výchozího
  překladu se tak dál propisuje do bannerů, které sis nepřepsal.
- „Vrátit na výchozí" / prázdné pole override odstraní. Změny se projeví hned
  (detaily nálezů se přegenerují přes `revalidatePath`).

### Admin — odhad kapacity disku, předvyplněné poznámky, méně warningů
- **„Místo na disku"** na `/admin` teď ukazuje **odhad, kolik nálezů se ještě
  vejde** — průměrná stopa nálezu na disku (originál + výřez) promítnutá do
  volného místa. Sken zdrojových adresářů je cachovaný na 30 min (přehled
  zůstává svižný).
- **Dialog „pozn."** (`/admin/files/finds`) se **předvyplní aktuální poznámkou**
  z LSP JSONu; **EN pole dostane český text jako podklad** k přeložení — stačí
  upravovat, ne psát od nuly. (Žádný strojový překlad — jen seed textu k ruční
  úpravě.)
- **Lint**: konzistentně false-positive / čistě stylová pravidla vypnuta
  (`jsx-a11y` interakce na overlay/backdrop, `sonarjs` pseudo-random/hashing/
  regex-styl) — warningů při deploji z ~90 na ~16. Zbytek jsou nízkoobjemové
  advisory (ReDoS triáž, hardcoded-secret false-positives u názvů env
  proměnných), nic z toho neblokuje deploy.

### Opravy — „Bez fotky", middleware, #666
- **Nové public obrázky se 404-ovaly** (`clover-illustration.png` → 404): matcher
  next-intl middleware měl **explicitní seznam** vyloučených souborů a nový
  obrázek v něm nebyl → přesměroval se na `/cs/…` a spadl. Nahrazeno **obecným
  vyloučením obrázkových přípon** (png/jpg/webp/gif/ico/svg/avif) — nové obrázky
  už matcher nepotřebují.
- **„Bez fotky"**: upřesněný text banneru a **pozadí placeholderu `bg-gray-50`**
  místo zeleného gradientu.
- **/sbirka seznam**: proklik na mapu (pin) má teď pozadí `bg-gray-50`.
- **Speciální #666**: fakta lokality pod mapou byla šedá na skoro-černém pozadí
  (nečitelná) — dostala světlou kartu jako mapa nad nimi.

### Admin — override poznámek nálezů pro web (CZ/EN)
- Na `/admin/files/finds` má každý originál tlačítko **„pozn."**, které otevře
  dialog s **CZ + volitelnou EN** variantou poznámky. Uloží se do
  `data/.admin/find-note-overrides.json` — **mezivrstva jen pro zobrazení**,
  název souboru ani LSP JSON se nemění (řeší znaky, které v názvu nejdou —
  dvojtečky, tečky…). Přežije rsync i re-sync.
- **Web**: banner pod fotkou nálezu bere přednostně override; když není EN
  varianta, v EN se ukáže česky s upozorněním „🇨🇿 In Czech only" (jako dosud).
- Nový **filtr „S poznámkou"** v seznamu originálů (nálezy s poznámkou v LSP
  JSONu nebo s overridem).
- Fáze pro lokační mapy (`/admin/files/maps`) zatím ne — dle domluvy později.
  *(Doděláno 2026-07 — viz novější záznam „override popisků lokačních map".)*

### /sbirka — provázané filtry Stát → Město → Lokalita
- Filtry se teď kaskádují (celé na klientu — každá lokalita v options nese
  své město i stát):
  - **Stát** → v comboboxu **Město** jsou jen města zvoleného státu.
  - **Město** → automaticky se doplní **Stát** podle města a zamkne se (nejde
    zvolit jiný stát; odemkne se zrušením města). Konec nesmyslů typu
    „Česko + Dublin".
  - **Lokalita** → nabídka je filtrovaná dle státu i města; výběr lokality
    zpětně doplní její město + stát.
- **Kapitalizace měst**: v comboboxu se zobrazují „Dublin" místo „DUBLIN"
  (hodnota pro filtr zůstává původní, kapitalizuje se jen popisek).

### GPS všude + EN varování u českých poznámek
- **Lokalizace GPS dotažena i do řádkového seznamu /sbirka** (`find-list`) —
  teď jsou S/J/V/Z konzistentně na všech veřejných místech (seznam i detail
  nálezů, seznam i detail lokalit, karty, mapa, homepage).
- **Poznámky jsou jen česky**: strojový překlad by znamenal posílat (i citlivé)
  texty třetí straně — proti pravidlům projektu, a je jich 17k+. Takže v EN
  přibylo nenápadné varování **„🇨🇿 In Czech only — not translated"** pod
  poznámkou nálezu (banner pod fotkou) i pod popiskem lokační mapy.

### GPS souřadnice — lokalizace, oprava mezer, nové formáty
- **Směry se lokalizují**: v CS teď S/J/V/Z (Sever/Jih/Východ/Západ) místo
  N/S/E/W — všude, kde se GPS zobrazuje (detail, karty, mapa, /lokality).
- **Oprava „verbose" formátu**: odstraněny mezery navíc za `°` a `'`
  (`S 49°14'09.870" V 17°40'18.970"`).
- **Nové přepínatelné formáty** (tlačítko u GPS cykluje: Apple → Verbose →
  DDM → DD → UTM):
  - **DDM** (stupně + desetinné minuty): `S 49° 14.164 V 017° 40.316`
  - **DD se znaménkem** (kopírovatelné do Google Maps): `49.236075, 17.671936`
  - **UTM** (WGS84): `33U 694497 5455…` — čistě vypočtené, bez závislostí.
  - Pokryto novými unit testy (`gpsFormat.test.ts`).
- **Český rekord**: notice přesunuto do banneru nad fotkou (zlatý, s pohárem)
  a fotka má **zlatý rámeček** (`goldFrame` u `ImageGallery`) místo šedého.
  Hlavička nad fotkou tím úplně zmizela (vše je na fotce / v bannerech).
- **Darovaný nález** má vlastní vizualizaci — stoupající **dárečky + lístečky**
  (`DonatedOverlay`).
- **Oddělené stoupající ikonky**: každý overlay (duchové / otazníčky / dárečky)
  má teď **jiný seed** pozic i časování, takže se u nálezu s víc stavy
  (např. ztracený + anonymizovaný) nekryjí do jednoho sloupce a čtou se jako
  dva samostatné druhy.

### Detail nálezu — duchové, kombinace stavů, drobné opravy
- **Ztracený nález má teď stoupající duchy** místo lístečků; anonymizovaný má
  otazníčky. Overlaye jsou **nezávislé** — anonymizovaný + ztracený nechá
  stoupat **duchy i otazníčky** zároveň (a bannerů je tam pak víc, každý stav
  svůj).
- **Oprava banneru nad lokační mapkou pro lokality bez polygonu**: dřív hlásil
  „mimo polygon (X m od hrany)", ale žádný polygon tam není — teď „mimo okruh
  5 m od středu lokality (X m od středu)".
- **Text „Bez GPS" banneru** zkrácen na „Čtyřlístek byl utržen i vyfocen, ale
  fotka ztratila/neměla EXIF GPS souřadnice."
- **Sjednocená velikost textu** bannerů: stavové bannery nad fotkou, poznámka
  pod fotkou i popisek pod lokační mapkou jsou teď všechny `text-xs`.
- **Mobilní „Zpět na sbírku"** je hned vedle hamburgeru (bez mezery).
- **Zrušené stavy** (Neutržený / Zaniklá lokalita / Bez lokality) už nejsou
  v comboboxu „Stav" na /sbirka.

### Zrušené stavy nálezů — „Neutržený", „Zaniklá lokalita", „Bez lokality"
- Stavy `NOT_PICKED`, `LOCATION_GONE` a `LOCATION_MISSING` byly zrušeny:
  odebrány z `JSON_STATE_MAP` (sync je přestal přiřazovat) a schované z UI
  (`RETIRED_STATES` filtruje `StateBadges`). „Bez lokality" byla špatná kopie
  „Bez GPS"; zaniklou lokalitu už značí prefix kódu `NEEXISTUJE-` + poznámka.
- **Enum hodnoty i filename tokeny zůstávají** (parsování historických názvů se
  nesmí rozbít), ale **`pnpm sync`** (přes `DEPRECATED_STATES` v konvergenci)
  **smaže existující přiřazení** těchto tří stavů ze všech nálezů. → po nasazení
  je potřeba na VPS spustit `pnpm sync`.

### Detail nálezu — stavové bannery, „Bez fotky" a „Bez GPS", back k okraji
- **Back ikona zarovnaná k levému okraji fotky** (desktop): už neplave u kraje
  stránky, ale sedí na levé hraně vycentrovaného sloupce fotky (přes overlay
  vrstvu, klikací zůstává jen odkaz).
- **Vysvětlující bannery nad fotkou pro další stavy** (stackují se, každý svou
  barvou): **Darovaný** (amber), **Gigant** (emerald), **Bez GPS** (yellow),
  **Bez fotky** (slate) — vedle už existujících Ztracený (šedý) a Anonymizovaný
  (fialový).
- **„Bez fotky"**: placeholder má teď stejnou plochu jako reálná fotka (default
  3:4 portrait, mapa i popis se tomu přizpůsobí) a místo emoji je v něm
  **černobílý vysoký clover** (`/clover.png` grayscale) na gradientu.
- **„Bez GPS"**: pod datem se zobrazí GPS řádek, ale se samými otazníky
  (`??°??′??″N …`) — je vidět, že souřadnice by tu mohly být, jen chybí.

### Detail nálezu — rámeček fotky, stavové bannery, anonymizace
- **Fotka má rámeček jako lokační mapka** (`bordered` u `ImageGallery`).
- **Stavové notice jako banner nad fotkou**: „Ztracený" (šedý, s duchem) a
  „Anonymizovaný" (fialový, barvou jako mělo hlášení o anonymizaci) přesunuty
  z hlavičky do banneru na horní hraně fotky — souměrně k poznámce dole
  (`topBanner` u `ImageGallery`). Sjednocený vzhled.
- **Anonymizované nálezy**: celá sekce „Lokalita" (nadpis + placeholder mapka
  s otazníkem) se u nich už nezobrazuje; info o anonymizaci nese banner nad
  fotkou. Navíc mají vlastní vizualizaci jako „Ztracený" — ale místo lístečků
  stoupají malé fialové otazníčky (`AnonymizedOverlay`).
- **„Zpět na sbírku" méně na očích**: na mobilu je teď jako kompaktní čip
  v horní liště (mezi hamburgerem a přepínači CS/EN, jen na detailu nálezu —
  `MainNav` to pozná z cesty), na desktopu zůstává vlevo v liště detailu, ale
  jen jako nenápadná šipka `←` (nový `variant` u `BackToSbirkaLink`).
- **Klávesy šipek**: `←` / `→` na detailu nálezu skočí na předchozí / další
  nález (`FindKeyNav`; ignoruje psaní do polí a klávesy s modifikátory).
- **Popisná sekce pod mapou má šířku mapy**: dřív `max-w-2xl`, teď stejná šířka
  jako fotka/mapa (`photoBox.widthCss`), takže labely a hodnoty lícují s hranami
  mapky.

### Detail nálezu — šířka fotky/mapy, rotace, poznámka jako banner
- **Mapa se roztáhne na šířku fotky (ne naopak)**: šířka se počítá z rozměrů
  fotky (`photoDisplay` v [src/lib/photoBox.ts](src/lib/photoBox.ts)) jako čistý
  CSS výraz `min(100%, Wpx, 70vh·W/H)` a **stejná hodnota** se použije pro box
  fotky i pro figure lokační mapy — sedí na pixel bez měření v prohlížeči.
  (Oprava předchozí verze, kde jsem chybně zmenšoval fotku místo zvětšení mapy.)
- **Fotky na šířku otočené o 90° doprava**: landscape originály se zobrazí jako
  portrait (přes container-query jednotky + `rotate(90deg)`), takže mapka pod
  nimi není přehnaně široká. Ověřeno, že rotace nedeformuje.
- **Poznámka nálezu jako spodní banner na fotce**: přesunuta z hlavičky do
  `figcaption` na spodní hraně fotky (jako mají lokační mapky). Text poznámky
  nálezu i popisku lokační mapy je v bannerech **vycentrovaný**.

### Detail nálezu — doladění
- **Placeholder rámeček fotky**: box fotky si rezervuje místo z poměru stran
  (`aspect-ratio` + `bg-gray-100`) ještě před načtením obrázku, takže při
  překlikávání předchozí/další nález stránka neposkakuje (dřív nejdřív naskočila
  lokalita s mapou a pak ji fotka odsunula dolů).
- **Šířka fotky = šířka mapky**: fotka i lokační mapa mají teď stejnou pevnou
  šířku (`max-w-2xl`), takže na sebe navazují.
- **PIN „Zobrazit na mapě"** má stejné pozadí jako lupa (bílá/blur místo zelené).
- **Indikátory stavů**: overlay je na desktopu na **středu horní hrany** fotky,
  na mobilu na **středu spodní hrany** (dřív levý dolní roh).
- **Osobní konce sbírky**: u nálezu #1 (bez předchozího) je místo prázdného
  lístku „🍀 #0 jen fyzicky" + smajlík autora; u nejnovějšího „🍀 snad brzy"
  (beze změny). Smajlík už není oříznutý do kolečka.
- **Navigace v lokalitě**: `1.` + „Předchozí" u levé hrany sekce, „Další" +
  poslední u pravé; poslední chip ukazuje **číslo posledního nálezu** (pořadí),
  ne text „Max.".

### Patička
- **Přeorganizováno do čtyř skupin**: (1) `© 2026 Safronova čtyřlístkotéka` +
  podpis autora (smajlík · Safronus · LinkedIn), (2) odkaz **Ochrana soukromí**
  (nahradil tagline „Soukromá sbírka čtyřlístků" v copyrightu), (3) `s asistencí
  Claude Code` **bez uvádění modelu** + odkaz na GitHub repo + číslo buildu
  (počet commitů), (4) počet návštěv. GitHub + build number se přesunuly
  z podpisu autora do části o Claude Code.

### Detail nálezu — hlavička, „Čas a poloha" a fotka
- **Titulek přesunut do lišty „Zpět na sbírku"**: z „Nález #123" je teď
  „🍀 #123", vycentrovaný v horní liště. Po stranách titulku jsou tiché
  navigační odkazy na sousední nálezy — vlevo předchozí („🍀 #122"), vpravo
  další („🍀 #124"). Na začátku sbírky předchozí degraduje na vybledlý lísteček;
  na konci sbírky „další" ukazuje osobní **„🍀 snad brzy"** s malým smajlíkem
  autora — mrknutí, že další čtyřlístky se chystají. Už to nejsou orámovaná
  tlačítka, ale prosté odkazy. Na mobilu titulek s navigací spadne na druhý
  řádek pod „Zpět na sbírku". Přístupný název `<h1>` zůstává „Nález #123" (přes
  `aria-label`).
- **Sekce „Čas a poloha" bez rámu a bez nadpisu**: nadpis je samopopisný, tak
  zmizel; zůstává jen datum a čas bez labelu na střed („pátek 3. července 2026
  v 09:00:50") a GPS na střed s přepínačem formátu. Řádky „Odchylka od lokační
  mapy" (je jako banner nad lokační mapkou) a „Vzdálenost od mapy #00001"
  (zbytečná) odstraněny — a s nimi i rám sekce.
- **Ovládání překryté přes fotku**: „Zobrazit na mapě" je zelená kulatá PIN
  ikonka v levém horním rohu; hlasovací tlačítko je v pravém horním rohu vedle
  lupy pro ořez, stejně vysoké jako lupa (`variant="overlay"` u `VoteButton`);
  **indikátory stavů** (Anonymizovaný / Bez fotky / Gigant …) jsou teď overlay
  v levém dolním rohu fotky (dřív vycentrované v hlavičce).

### Admin / anonymizace
- **Anonymizace lokality se plně propíše do nálezů**: dřív šlo přes admin označit
  mapu lokality jako anonymizovanou, ale přidružené nálezy zůstaly veřejné (jen
  `/admin/checks` to hlásil, nešlo to tam vyřešit). Teď toggle anonymizace mapy
  **kaskádně** (`cascadeMapAnon` → `setFindsAnonymized`) pro všechny nálezy dané
  lokality: **(a)** přejmenuje fotky (pole 5 `NE⇆ANO` v originálu i cropu),
  **(b)** zapíše/odebere find ID v `LokaceStavyPoznamky.json`
  `anonymizace.ANONYMIZOVANE` (s `.trash` zálohou). De-anonymizace revertuje, ale
  jen když žádná jiná mapa lokality není anonymizovaná.
- **Pojistka v syncu**: `phaseMeta` anonymizuje každý nález na lokalitě s
  libovolnou anonymizovanou mapou nezávisle na JSONu — rozbitý/ručně upravený
  JSON nemůže nechat nález veřejně viditelný.
- **Komplexní kontrola v `/admin/checks`**: „Anonymizace lokality — soulad
  názvů a JSONu" ověřuje **tří-cestně** — pro každý nález na lokalitě s
  anonymizovanou mapou musí souhlasit (a) název souboru `+ANO+` **a** (b)
  záznam v `LokaceStavyPoznamky.json` `anonymizace.ANONYMIZOVANE` (DB flag je
  z toho odvozený). Detail u offendera říká, co konkrétně nesedí.
- **Fix tlačítka**:
  - u té kontroly **„Anonymizovat všechny"** — srovná **všechny** nálezy anon
    lokalit do plné konzistence (idempotentně: přejmenuje + doplní JSON, hotové
    přeskočí).
  - „JSON položky bez odpovídajícího názvu souboru" → **„Srovnat +ANO+ v názvech"**
    (nálezy anon v DB/JSONu, ale `+NE+` v názvu). Obě pak stačí dorovnat syncem.

### Detail nálezu — sekce „Lokalita"
- **2-sloupcový layout na desktopu**: fakta lokality (kód, plocha, hustota,
  pořadí) + navigace mezi nálezy **vlevo**, mapa **vpravo** — po capnutí mapy
  zbývalo vedle ní hodně prázdna. Na mobilu se to složí pod sebe (fakta →
  navigace → mapa), jako dřív.
- **Popis lokality už není 2×**: vyhozen z horní tabulky (dlouhý text), zůstává
  jen jako popisek pod mapou.
- **Mapa pinnutá doprava, popis vyplní zbytek**: místo gridu s vycentrovanou
  mapou (mezera vlevo i vpravo) teď flex — mapa má pevnou šířku u pravého kraje
  (`lg:w-[40rem]`), popisný sloupec je přesně „panel minus mapa" (`flex-1`).
  Žádná zbytečná mezera a navigační tlačítka se vejdou na jeden řádek.
- **Kód lokality z tabulky pryč**: je už „zapečený" do watermarku vpravo dole
  v mapce, tak se nad ní neopakuje.
- **Navigace rozdělená na dvě strany**: `1.` + „Předchozí na lokalitě" pinnuté
  **vlevo**, „Další na lokalitě" + `poslední` **vpravo** (`ml-auto` drží pravou
  dvojici u kraje i po zalomení v úzkém sloupci).
- **Nadpis „Lokalita" + `#id` je prvním řádkem popisné sekce**: ne hlavička nad
  celým panelem, ale první řádek levého sloupce — díky `lg:items-start` sedí na
  úrovni horní hrany mapky a nad mapkou tak není žádný prázdný řádek (mapa je
  flush nahoře). Nadpis a číslo jsou vertikálně vycentrované (`items-center`).
- **Nový řádek „Pořadí lokality"**: za hustotou nálezů — kolikátá je lokalita
  v žebříčku podle počtu nálezů (`getLocationFindCountRank`, stejný bucketing
  jako veřejný „Top lokalit", takže číslo sedí s /statistiky) + tlačítko, které
  skočí na `/statistiky#top-locations` a rozbalí/zaměří sekci „Top 10 lokalit"
  (sekce dostala kotvu `id="top-locations"`).
- **Přepracováno na frameless, mapa první (nahrazuje 2-sloupec výše)**: sekce už
  nemá rám. Větší centrovaný nadpis „Lokalita" je nad mapou, mapa je
  vycentrovaná a **číslo lokality** je bold overlay v jejím levém horním rohu
  (`locationBadge`). Popisná část je teď **pod mapou**, zúžená na šířku mapy
  (`max-w-2xl`), takže labely lícují s levou hranou mapky a hodnoty s pravou.
  Navigace mezi nálezy lokality přešla na tichý clover-styl jako horní lišta:
  `1. 🍀 | Předchozí 🍀 | Další 🍀 | Max. 🍀` (vybledlá na krajích řetězu).

### Homepage — kartička „Zajímavosti"
- **„Další zajímavost" skočí na kartu**: tlačítko v dlaždici Zajímavostí je pod
  ohybem, hero kartička nahoře — po kliknutí teď stránka plynule scrolluje ke
  kartě a dá jí focus, aby bylo vidět nově načtený lísteček (i pro čtečky).
- **Kartička roste do šířky, ne do výšky**: fixní `w-72/w-80` → `w-80 sm:w-96
  lg:w-[30rem]`; vedle karty je v hero řádku spousta místa, tak se dlouhé texty
  rozlévají na šířku místo natahování na výšku.
- **Vlastní tlačítko rotace v kartě**: v levém dolním rohu tichá „shuffle"
  ikona (tonální dle varianty, odhalí se na hover) — provede rotaci na místě bez
  čekání na časovač. Skryté na „link" kartách (celá karta je odkaz).

### Homepage — časové značky pod úvodem
- **„Poslední aktualizace sbírky" = čas posledního nahrání, ne posledního
  nálezu**: dřív se zobrazoval `MAX(found_at)` (nejnovější EXIF datum nálezu),
  což neodpovídalo popisku „aktualizace". Teď `MAX(created_at)` — kdy sync
  naposledy zapsal řádek do DB (kdy sbírka na webu naposledy narostla). „(+N
  čtyřlístků)" zůstává.
- **„První čtyřlístek zaevidován" = čas prvního nahrání na web**: analogicky
  `MIN(found_at)` → `MIN(created_at)`. Popisek „zaevidován" teď sedí na to, kdy
  se první lísteček dostal na web, ne na jeho EXIF datum nálezu.

### Přístupnost (WCAG AA)
- **Kontrast** na dvou dříve padajících místech (Lighthouse a11y 96 → cíl 100):
  na **/statistiky** labely na světle zeleném `bg-brand-50` / `bg-gray-50`
  (`text-gray-500/400`, ~4,2:1) zvednuty na `gray-600` (~6,6:1) — totals karta,
  „nejrychlejší okno", dlaždice top-nálezů (data), deviation GPS labely
  i placeholdery chybějících jubileí; na **/sbirka**
  disabled tlačítka paginace „← Předchozí / Další →" (`text-gray-700` +
  `opacity-40`) dostala `aria-disabled="true"` — signalizuje disabled stav
  asistenčním technologiím a uplatní WCAG výjimku pro neaktivní ovládací prvky.
  Na **/sbirka** navíc štítek vzdálenosti od hrany AOI (`locationOffsetToneClass`)
  používal `text-amber-600` (3,2:1) — ztmaveno na `amber-700` (5:1); jednou
  změnou se opraví všechny opakující se výskyty napříč nálezy.
- **Klávesové zavírání modálů** (S1082): tři admin modály na custom
  `<div role="dialog">` (QR, QR-PDF, editor Zajímavostí) neměly Esc — přidán
  window-level keydown listener (vzor z veřejného screensaveru). Veřejná část
  už klávesnicově funguje (nativní `<dialog>` + Esc, screensaver). Zbývající
  S1082 nálezy jsou false-positive (statická analýza nevidí nativní/​window Esc)
  → k označení „Safe" v Sonaru.

### Kvalita a bezpečnost (SonarCloud)
- **Napojen SonarCloud** (Automatic Analysis, veřejný projekt) a provedena
  kompletní triage 926 nálezů. Většina „vulnerabilities" jsou kontextové
  false-positive (rating E táhla jediná falešná BLOCKER — `TOKEN_ALPHABET`).
  - **Reálné opravy**: GitHub Actions třetích stran SHA-pinnuty
    (`pnpm/action-setup`, `gitleaks/gitleaks-action`) proti supply-chain
    záměně tagu (S7637); lokální `parseInt` stínící globál přejmenován na
    `parsePositiveInt` v `/mapa` + `/sbirka` (S2137); dvě „obě větve vrací
    totéž" zjednodušeny (`location-popup.ts`, `unlock-code-panel.tsx`, S3923).
  - **False-positive utlumeny** v novém `sonar-project.properties` s doloženým
    odůvodněním (audit trail přímo v repu): Prisma migrace vyloučeny z analýzy
    (31× PL/SQL nález — Postgres DDL čtený jako Oracle), a per-rule ignory pro
    non-krypto SHA-1 (S4790), UI `Math.random` (S2245), iron-session
    `password:` klíč (S2068), `TOKEN_ALPHABET` (S6418), build-time `git` /
    admin `pm2` PATH lookup (S4036) a agentic-path-injection na lokálním
    prep-skriptu (S8707).

### Obsah
- **Oprava rozbité diakritiky** u faktu #21 „Genom jetele": malá písmena
  s diakritikou byla zapsaná jako velká základní (`plazivého`→`plazivEho`,
  `týmu`→`tYmu`, `časopis`→`Casopis` …) — nejspíš artefakt z auditu při přidání
  faktu. Přepsáno na správnou češtinu; sken všech 210 textů potvrdil, že šlo
  o jediný poškozený (91 „miR172" a 186 „iNaturalist" jsou legit CamelCase).
- **Vyčištění editačních poznámek z auditu**: do textu 14 faktů se místo
  aplikované úpravy vlila celá doporučující poznámka („Odstranit…",
  „Doporučuji…", „Nahradit…", „raději necitujme" apod.) — byla živě na webu.
  Nahrazeno zamýšleným čistým zněním (text z uvozovek / tělo bez závorky /
  přerámování na debunk). Fakty **80 (Holan)** a **150 (Saint-Exupéry)**, po
  očištění bez vazby na čtyřlístek, odstraněny (sbírka 210 → 208).
- **Dopřeklad EN**: doplněno **67 chybějících anglických překladů** (fakty
  změněné auditem měly zastaralé EN smazané, běžely na CZ fallback). Nyní má
  EN sidecar plných 208 překladů = 1:1 s CZ. Soubory `clover-texts*.json` jsou
  verzované v gitu (výjimka z `/data/` ignoru).
- **Audit pravdivosti „Zajímavostí"**: homepage fakta (`data/meta/clover-texts.json`)
  prošla hloubkovým auditem — web-research + adversariální ověření **všech 102
  faktů**. **51 bylo nepravdivých nebo nedoložitelných** (vymyšlené osoby, muzea,
  rekordy, literární scény, botanické termíny). Aplikováno: **1 fabrikace
  odstraněna** (#100), **46 přepsáno** na ověřené znění se zdroji, **23 přehnaných
  zjemněno**; **27 ověřených** ponecháno. Autorovy BONUS entry (#111, #666 aj.)
  netknuté. Zastaralé EN překlady u změněných id odstraněny (dočasný fallback na
  CS, čeká re-translation). *(66 „pověr" má zvlášť naznačené přerámování — zatím
  neaplikováno.)*

### Výkon
- **Odlehčení homepage payloadu (facts on-demand)**: rotující kartička
  „Drobnosti" už do iniciálního HTML neserializuje celou sadu ~210 faktů —
  pošle se jen náhodný **seed 8 položek**, zbytek si klient dotáhne po
  hydrataci z nového **`/api/clover-facts`** (Cache-Control 5 min). Dataset
  faktů dřív dominoval váze homepage (~396 KB raw / 91 KB gzip HTML). Bez JS
  karta funguje dál (zobrazí seed). Stat dlaždice „Zajímavosti" počítá
  `total/bonus/kategorie` dál server-side, takže beze změny.
- **Obrázky loga (LCP)**: hero i mobilní `clover.png` (`next/image`) měly
  `width={1024}` (zdroj je 1024×1024/692 KB) bez `sizes` → Next servíroval
  velkou variantu pro **98px displej**. PSI (mobil) to hlásil jako **~731 KiB
  k úspoře** a hlavní příčinu **LCP 6,6 s**. Sníženo na reálné fixní rozměry
  (256/128 px, retina 2×) → Next posílá malou WebP variantu. *(Skóre výkonu
  homepage 74; Přístupnost/Doporučené postupy/SEO 100.)*
- **CLS na detailech (mobil i desktop)**: detailní lokační mapy (`<img>`
  s `h-auto w-full`) neměly rozměry → posun layoutu při doloadování (PSI:
  nález CLS 0,16 mobil; lokalita 0,29 desktop). Doplněny `width`/`height`
  z `imageWidth`/`imageHeight` → prohlížeč rezervuje výšku předem. *(Bajtová
  optimalizace obrázků — menší varianty map/náhledů — vyžaduje re-sync ~17k
  obrázků, řeší se zvlášť.)*
- **/sbirka LCP (mobil i desktop)**: náhledy nálezů se všechny lazy-loadovaly
  včetně prvního nad ohybem → PSI hlásil **LCP 3,7 s i na desktopu**
  („nepoužívej lazy pro LCP obrázek"). První řádek (grid ≤4, list ≤3) teď
  `loading="eager"` + `fetchPriority="high"`, zbytek zůstává lazy.
  `FindThumbnail`/`FindCard`/`FindGrid`/`FindList` dostaly `priority` prop.
- **/statistiky doc-latency (SSR cache agregací)**: 10 těžkých agregací
  (časové řady, heatmapa, top lokality, rekordy, série…) se počítalo při
  **každém** requestu → PSI hlásil latenci dokumentu **~1410 ms** (nejhorší
  stránka, Výkon 69). Stránka měla `revalidate = 21600`, ale `force-dynamic`
  layout to přebíjel. Agregace obaleny do `unstable_cache` (revalidate 6 h,
  tag `stats`) → data se cachnou napříč requesty i pod force-dynamic; request
  je cache-hit místo přepočtu. Výsledky jsou serializable (datumy jako ISO
  stringy, jdou i jako RSC props do grafů).
- **/mapa payload — přesnost souřadnic**: polygony (`ST_AsGeoJSON` bez limitu)
  i marker/center souřadnice se serializovaly na **9 desetin** (~0,1 mm).
  Zkráceno na **6** (`ST_AsGeoJSON(l.polygon, 6)` + `ROUND(…, 6)`; ~0,11 m,
  vizuálně identické) → menší HTML (polygony dominují 179 KB gzip). Deviation
  výpočet používá raw geometrii, ne zaokrouhlený výstup → nedotčen. *(Hlavní
  bolest /mapa — LCP 6,5 s — jsou ale externí OSM dlaždice, mimo naši
  kontrolu. Leaflet se mimo /mapa nenačítá — code-split je OK.)*

### Výkon (pokr.)
- **A2 — mapové náhledy na `-thumb`**: lokační mapy se generovaly jen v plné
  velikosti (~800 px) a servírovaly se tak i do 80–200 px náhledů v seznamech
  (~4× overdraw, PSI ~0,5 MB na /lokality). `generateMapWebP` teď vytváří i
  `{sha}-thumb.webp` (256 px; **5 KB vs 33 KB = −85 %/mapa**, backfill i pro
  existující mapy přes maps-only sync), a seznam lokalit (`location-list-row`)
  + náhled v seznamu nálezů (`find-list`) ho používají přes helper
  `mapThumbUrl`. Detail mapy zůstává na plné variantě.

### Přidáno
- **Stránka „Ochrana soukromí"** (`/soukromi`, `/en/soukromi`) + odkaz v
  patičce. Informační povinnost dle čl. 13 GDPR: správce + kontakt, co a proč
  se zpracovává (cookieless GoatCounter, IP v bezpečnostních logách, hashovaný
  otisk u hlasování, OSM dlaždice jako třetí strana), právní základy (oprávněný
  zájem), doby uchování, práva subjektu + ÚOOÚ. Cs/en přes `Privacy` namespace,
  v sitemapě. **Cookie lišta záměrně není** — web nemá sledovací ani reklamní
  cookies (jen funkční `vote_voter_uuid` a `theme` v localStorage), souhlas se
  dle § 89 z. č. 127/2005 Sb. nevyžaduje.

### Přístupnost
- **Kontrast textů** (dle Lighthouse): smysluplné sekundární texty povýšeny na
  `text-gray-600`/`-700`, aby splnily WCAG AA 4.5:1 — časové značky na home,
  popisky měsíců ve sparkline, počet hlasů, datum v retrospektivě, patička
  (build #, „přes", jazyk. poznámka), **hint stat-dlaždice na `bg-brand-50`**
  („X nahraných"), **dlaždice Zajímavosti** („N kategorií"), **poznámka pod
  mapou** („Mění se každých…") a **kartička Drobností** (kategorie + countdown;
  odstraněno kontrast-ubíjející `opacity-70`). Dekorativní `aria-hidden`
  separátory (`·`, `→`) nechány — z kontrastu jsou vyňaté.
- **Pořadí nadpisů**: titulek rotující kartičky Drobností byl `<h3>` hned pod
  `<h1>` (přeskok úrovně) → změněn na `<p>`; je to dekorativní rotující obsah
  v `<aside aria-label>`, takže nadpis do osnovy stránky nepatří. Styl řídí
  atribut `[data-fact-title]`, beze změny vzhledu.

### Automatizace / údržba
- **Dependabot** (`.github/dependabot.yml`): týdenní hlídání npm (Next.js,
  React, Prisma, …) i GitHub Actions + okamžité PR pro bezpečnostní
  aktualizace (po zapnutí „Dependabot security updates" v Settings). PR se
  po CI mergují ručně (kvůli auto-deployi na `main`).
- **Audit kódu — ESLint pluginy**: `eslint-plugin-security`,
  `eslint-plugin-sonarjs` (lokální „SONAR" pravidla), `eslint-plugin-jsx-a11y`
  (plná a11y sada) a `eslint-plugin-no-unsanitized` (DOM-XSS). Naladěno na
  vysoký signál: šumivá maintainability pravidla vypnuta, bezpečnost/a11y/bugy
  jako `warn` (nerozbijí deploy-gate), `no-unsanitized/property` +
  `detect-eval` + `detect-child-process` jako `error`. Aktuálně **0 errorů,
  78 warningů** (backlog k postupnému úklidu).
- **gitleaks** (`.github/workflows/gitleaks.yml`): CI sken celé git historie
  na commitnutá tajemství (klíče, hesla, private keys) — u veřejného repa
  důležité. Zdarma pro osobní/public repo.

### Bezpečnost
- **Next.js 15.5.15 → 15.5.20**: záplata **7 high** CVE (3× DoS — Server Actions /
  connection / image; 3× middleware/proxy bypass; 1× SSRF) + moderaty (XSS v App
  Routeru, cache poisoning RSC). `pnpm audit --prod` klesl ze 17 (7 high) na 4
  (2 low + 2 moderate, jen build-time / admin PDF transitivní). Admin auth u nás
  nejede přes middleware (server-guard + nginx cloak), takže bypass CVE nás bolí
  míň; reálně relevantní byly DoS/SSRF/XSS.
- **Reálné allowlist IP pryč z veřejného repa**: domácí/záložní IP se scrubly
  z trackovaných souborů (`deploy/permaban-whitelist.conf` je teď jen šablona
  s placeholdery, `deploy/README.md` příklady, `docs/gotchas.md`). Skutečné
  adresy žijí výhradně v `/etc/permaban-whitelist.conf` a nginx configu na
  VPS — odkud je skripty reálně čtou, takže se nic nerozbilo.
- **robots.txt už neprozrazuje `/admin`**: `Disallow: /admin/` odstraněn.
  robots.txt je veřejně čitelný, takže ta řádka fungovala jako ukazatel na
  admin cestu pro kohokoli, kdo dělá průzkum — opak skrývání. Admin drží mimo
  indexy hlavička `X-Robots-Tag: noindex, nofollow, noarchive` (middleware na
  každé `/admin` odpovědi), autentizace (WebAuthn + iron-session) a volitelný
  Nginx IP-allowlist cloak. `/api/` a `/go/` (JSON / QR-redirect, nic citlivého)
  v robots zůstávají kvůli crawl-budget hygieně.

### Změněno
- **Brandová OG karta** `/og` teď používá **autorovu ručně kreslenou
  čtyřlístek-ilustraci** („SAFRONUS" na stonku) + tvářičku jako podpis v
  rohu (místo generovaného geometrického čtyřlístku), na stejném zeleném
  gradientu. Assety `public/og-{clover.png,face.webp}`, normalizované přes
  sharp na PNG a vložené jako data URL.

### SEO / dosah (průběžně)
- **Detail nálezu + detail lokality**: self-referencing `canonical` + hreflang
  (cs/en/x-default) v `<head>`, `og:locale`/`og:url`, a **OG/Twitter obrázek**
  (fotka nálezu / náhled mapy, `summary_large_image`) → sdílení na sítích má
  konečně náhledový obrázek. Anonymizované nálezy/lokality zůstávají `noindex`
  bez obrázku. Logika je v `generateMetadata` (helper `src/lib/seo.ts`), takže
  platí i pro každý budoucí nález automaticky. *(Batch 1.)*
- **Vynucení https** pro canonical/OG/sitemap/robots (`siteBaseUrl()`), i když
  má prod `.env` `http://`.
- **Sekční stránky** (home, sbírka, lokality, mapa, statistiky): canonical +
  hreflang + `og:locale`/`og:url` + **brandová OG karta** (`/og`,
  `ImageResponse`, bezfontová vektorová zelená karta se čtyřlístkem,
  `summary_large_image`). *(Batch 2.)*
- **IndexNow** (`src/lib/indexnow.ts` + `/indexnow-key`): `pnpm sync` po
  přidání nálezů sám pingne Bing / Seznam.cz / Yandex s URL **nově
  vložených** (a neanonymizovaných) nálezů → indexace v hodinách, ne dnech.
  Best-effort (selhání nerozbije sync), localhost/dry-run = no-op.
- **Ověření webmaster nástrojů**: `<meta>` tagy pro Google / Bing / Seznam
  přes env (`GOOGLE_SITE_VERIFICATION`, `BING_SITE_VERIFICATION`,
  `SEZNAM_WMT`) — vykreslí se, jen když je token nastavený. *(Batch 4.)*
- **Strukturovaná data (JSON-LD)** *(Batch 3)*: `WebSite`+`SearchAction` na
  homepage (vyhledávací box v Google, napojený na `/sbirka?q=`),
  `BreadcrumbList` + `ImageObject` (foto, datum, místo, GPS) na detailu
  nálezu, `BreadcrumbList` + `Place`+`GeoCoordinates` na detailu lokality.
  Neviditelný `<script type="application/ld+json">` (nulový vliv na UI);
  bezpečné vložení (escape `<`), anonymizované nálezy/lokality JSON-LD
  nedostanou.

## 2026-06

### Přidáno
- **/statistiky — „Nejvíce čtyřlístků na jeden zátah"**: panel s největším
  jedním sběrem (globální série nálezů s mezerou ≤ 15 min); proklik dlaždic
  vede na přesně ten zátah v `/sbirka` (instant-resolution `fromTs`/`toTs`
  filtr, ne celý den).
- **/statistiky — nejdelší série dnů s nálezem**: v řádku přepínačů nad
  heatmapou (počet dní + datum od–do + proklik na první/poslední nález).
- **/statistiky — proklik first→last** u panelů „Nejvíc za…" (6 kalendářních
  + 3 klouzavé) a sekundy u „Nejrychlejších 10/100".
- **/statistiky — neúplné krajní roky**: první a aktuální rok v tempu označené
  (počítá se z méně dní, ne podhodnocené).
- **Domů — „Pole darovaného štěstí"**: pole rozházených pin-čtyřlístků pod
  „Malou omluvou" (rozdané nálezy), spravované v `/admin/donated`.
- **Domů — „První vs poslední čtyřlístek"**: dlaždice prvního i posledního
  nálezu; tlačítko „Celý žebříček" → `/statistiky#top-finds` (rozbalí sekci).
- **Speciální efekty nálezů** (`/admin/special`): `record`/`heavenly`/`hellish`
  k libovolnému ID; „Rekord 🏆" (zlatá + tricolora + trofej/vlajka) provázaný
  napříč detailem, mapou, statistikami i seznamem; #666 „pekelný" styl.
- **Ztracený nález** — pietní vzhled detailu (odbarvené fotky, banner,
  stoupající mizející sprška) + grayscale fotek v `/sbirka`.
- **Anonymizované nálezy v `/sbirka`** — placeholder mapka s „?" rozostřením
  jako na detailu.

### Opraveno / bezpečnost
- **EXIF**: malé „volné" fotky pod prahem konverze se servírovaly s původními
  metadaty (GPS) — teď se vždy stripují.
- **+2h posun** v časech na `/statistiky` (found_at je naivní Prague wall-clock).
- Bezpečnostní aktualizace systémového balíčku na hostu (podrobnosti
  v neveřejné provozní dokumentaci).
- Deploy maže `.next/cache` před buildem (zrušený build otrávil cache → chybějící
  Tailwind utility v CSS).
- Deploy `concurrency.cancel-in-progress: false` — zrušený build uprostřed
  zanechával rozbitý `.next` (bez `BUILD_ID`), což se projevilo až crash-loopem
  po rebootu (502). Viz `docs/gotchas.md` #5.
- Mobil: „plavání" šířky (overflow-x na `<html>`), výška sparkline grafu.

### Dokumentace
- `docs/deployment.md` + `CLAUDE.md` srovnány se skutečností produkce.
- `docs/admin-overview.md` doplněn o sekce Efekty, Rozdané, QR, Hlasování,
  Návštěvnost, Kontroly, Audit.
- README: spolupráce přešla z Claude Opus 4.8 na **Claude Fable 5** (i v patičce).

---

Starší historie (scaffolding → fáze 1–8, admin track, mapy, statistiky) viz
`git log` a `docs/admin-overview.md`.
