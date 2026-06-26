# 🌿 TuinAssistent

> Slimme tuindatabase met AI plant identificatie, seizoenskalender en weersalerts — gebouwd op dezelfde architectuur als de Maaltijdplanner.

## Functies

- 📷 **Plant identificatie** via foto upload → Claude Vision analyseert en identificeert
- ✏️ **Validatie & aanpassing** — bevestig of corrigeer het AI-resultaat
- 🗃️ **Tuin inventaris** — volledige database in Notion
- 📅 **Seizoenskalender** — AI genereert acties per maand voor élke plant
- 🔔 **Slimme alerts** — op basis van seizoen, weersverwachting en plantenstatus

## Technische architectuur

```
React (CRA) → Netlify Functions → Notion API
                              → Anthropic API (Claude Sonnet)
                              → OpenWeather API (optioneel)
```

## Notion databases

| Database | Inhoud |
|---|---|
| **Planten Inventaris** | Naam, type, locatie, status, zorg, foto |
| **Tuin Acties** | Seizoenskalender, prioriteit, status |
| **Tuin Alerts** | Weers- en seizoensgebonden waarschuwingen |

---

## Installatie & Setup

### 1. GitHub repository aanmaken

```bash
# Initialiseer git in dit project
cd tuinassistent
git init
git add .
git commit -m "🌿 Initial commit: TuinAssistent PoC"

# Maak repo aan op GitHub en push
gh repo create tuinassistent --public --source=. --push
# OF via GitHub.com: New repository → push

git remote add origin https://github.com/JOUW_USERNAME/tuinassistent.git
git push -u origin main
```

### 2. Notion setup

**Stap 1:** Maak een nieuwe pagina "Tuinassistent" in Notion

**Stap 2:** Geef je Notion integratie toegang:
- Klik op `...` rechtsbovenin de pagina
- `Add connections` → kies je integratie (zelfde als voor Maaltijdplanner)

**Stap 3:** Run het setup script:
```bash
NOTION_TOKEN=ntn_F550394785127VFEEv7x6ecBnp6X9LgdKt8rHMepTW0gpo node setup-notion.js
```

Het script maakt 3 databases aan en print de IDs.

### 3. Netlify site aanmaken

**Via Netlify CLI:**
```bash
npm install -g netlify-cli
netlify login
netlify init
# Kies "Create & configure a new site"
# Build command: npm run build
# Publish directory: build
```

**Via dashboard:** netlify.com → "Add new site" → "Import from Git" → kies je repo

### 4. Environment variables instellen

In Netlify dashboard → Site settings → Environment variables, voeg toe:

| Variabele | Waarde |
|---|---|
| `NOTION_TOKEN` | `ntn_F550394785127VFEEv7x6ecBnp6X9LgdKt8rHMepTW0gpo` |
| `ANTHROPIC_API_KEY` | jouw Anthropic API sleutel |
| `NOTION_PLANTEN_DB_ID` | ID uit setup script |
| `NOTION_ACTIES_DB_ID` | ID uit setup script |
| `NOTION_ALERTS_DB_ID` | ID uit setup script |
| `OPENWEATHER_API_KEY` | optioneel, gratis op openweathermap.org |

### 5. Deployen

```bash
git push origin main
# Netlify detecteert de push en start automatisch een build
```

---

## Lokaal ontwikkelen

```bash
# Dependencies installeren
npm install

# In netlify/functions
cd netlify/functions && npm install && cd ../..

# .env aanmaken
cp .env.example .env
# Vul de waarden in .env

# Starten met Netlify Dev (functions + React samen)
netlify dev
```

App is bereikbaar op `http://localhost:8888`

---

## Roadmap commerciële laag

### Fase 2 — Whitelabel / B2B

- [ ] Multi-tenant: per klant eigen Notion workspace koppelen
- [ ] White-label UI: logo, kleuren, domeinnaam configureerbaar
- [ ] Productaanbevelingen: tuinacties koppelen aan product-SKUs (Gardena/Soudal)
- [ ] Webhook triggers: actie gepland → producttip sturen

### Fase 3 — Platform

- [ ] Plantenbibliotheek (gedeeld, niet per gebruiker)
- [ ] Weer-integratie (meerdere locaties)
- [ ] Push notifications (seizoensalerts)
- [ ] Foto-opslag (Cloudinary of Supabase Storage)
- [ ] Native mobile (React Native of PWA)

---

## Structuur

```
tuinassistent/
├── public/
│   └── index.html
├── src/
│   ├── App.js              # Routing
│   ├── App.css             # Design system
│   └── pages/
│       ├── Dashboard.js    # Overzicht
│       ├── PlantToevoegen.js  # Foto upload + AI + wizard
│       ├── Inventaris.js   # Plantenlijst + detail
│       ├── Kalender.js     # Seizoenskalender
│       └── AlertsPage.js   # Alerts beheer
├── netlify/
│   └── functions/
│       ├── identify-plant.js  # Claude Vision
│       ├── planten.js         # CRUD Notion
│       ├── acties.js          # Kalender + AI generatie
│       └── alerts.js          # Alerts + AI generatie
├── netlify.toml
├── setup-notion.js
└── package.json
```
