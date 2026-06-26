#!/usr/bin/env node
/**
 * TUINASSISTENT - Notion Database Setup
 * Maak de 3 databases aan in je Notion workspace
 * 
 * Gebruik: node setup-notion.js
 * Vereiste: NOTION_TOKEN in .env of als env var
 */

const NOTION_TOKEN = process.env.NOTION_TOKEN || 'ntn_F550394785127VFEEv7x6ecBnp6X9LgdKt8rHMepTW0gpo';
const NOTION_API = 'https://api.notion.com/v1';

const headers = {
  'Authorization': `Bearer ${NOTION_TOKEN}`,
  'Content-Type': 'application/json',
  'Notion-Version': '2022-06-28'
};

async function notionRequest(endpoint, method = 'GET', body = null) {
  const res = await fetch(`${NOTION_API}${endpoint}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Notion API error ${res.status}: ${err}`);
  }
  return res.json();
}

async function findOrCreatePage(title) {
  // Zoek bestaande pagina in workspace
  const search = await notionRequest('/search', 'POST', {
    query: title,
    filter: { property: 'object', value: 'page' }
  });
  
  const existing = search.results.find(r => 
    r.properties?.title?.title?.[0]?.text?.content === title ||
    r.properties?.Name?.title?.[0]?.text?.content === title
  );
  
  if (existing) {
    console.log(`✓ Pagina gevonden: ${title} (${existing.id})`);
    return existing.id;
  }
  
  throw new Error(`Maak eerst een pagina "${title}" aan in Notion en geef de integratie toegang.`);
}

async function createDatabase(parentPageId, title, properties) {
  console.log(`\n📋 Database aanmaken: ${title}...`);
  
  // Check of database al bestaat
  const search = await notionRequest('/search', 'POST', {
    query: title,
    filter: { property: 'object', value: 'database' }
  });
  
  const existing = search.results.find(r => 
    r.title?.[0]?.text?.content === title
  );
  
  if (existing) {
    console.log(`✓ Bestaat al: ${existing.id}`);
    return existing.id;
  }
  
  const db = await notionRequest('/databases', 'POST', {
    parent: { type: 'page_id', page_id: parentPageId },
    title: [{ type: 'text', text: { content: title } }],
    properties
  });
  
  console.log(`✓ Aangemaakt: ${db.id}`);
  return db.id;
}

async function setup() {
  console.log('🌿 TUINASSISTENT - Notion Setup\n');
  console.log('Verbinding testen...');
  
  const me = await notionRequest('/users/me');
  console.log(`✓ Verbonden als: ${me.name || me.id}\n`);
  
  // Zoek de Tuinassistent root pagina
  console.log('Zoeken naar "Tuinassistent" pagina in Notion...');
  const search = await notionRequest('/search', 'POST', {
    query: 'Tuinassistent',
    filter: { property: 'object', value: 'page' }
  });
  
  let parentPageId;
  if (search.results.length > 0) {
    parentPageId = search.results[0].id;
    console.log(`✓ Pagina gevonden: ${parentPageId}`);
  } else {
    throw new Error(
      '\n❌ Geen "Tuinassistent" pagina gevonden.\n\n' +
      'Stap 1: Maak in Notion een nieuwe pagina "Tuinassistent" aan.\n' +
      'Stap 2: Klik op "..." → "Add connections" → kies jouw integratie.\n' +
      'Stap 3: Herstart dit script.\n'
    );
  }

  // === DATABASE 1: Planten Inventaris ===
  const plantenDbId = await createDatabase(parentPageId, 'Planten Inventaris', {
    Naam: { title: {} },
    Latijnse_naam: { rich_text: {} },
    Familie: { rich_text: {} },
    Type: {
      select: {
        options: [
          { name: 'Groente', color: 'green' },
          { name: 'Fruit', color: 'orange' },
          { name: 'Kruiden', color: 'yellow' },
          { name: 'Bloem', color: 'pink' },
          { name: 'Struik', color: 'brown' },
          { name: 'Boom', color: 'gray' },
          { name: 'Overig', color: 'default' }
        ]
      }
    },
    Locatie: { rich_text: {} },
    Geplant_op: { date: {} },
    Status: {
      select: {
        options: [
          { name: 'Gezond', color: 'green' },
          { name: 'Aandacht nodig', color: 'yellow' },
          { name: 'Ziek', color: 'red' },
          { name: 'Gesnoeid', color: 'blue' },
          { name: 'Geoogst', color: 'purple' },
          { name: 'Verwijderd', color: 'gray' }
        ]
      }
    },
    Bewatering_frequentie: {
      select: {
        options: [
          { name: 'Dagelijks', color: 'blue' },
          { name: '2x per week', color: 'green' },
          { name: 'Wekelijks', color: 'yellow' },
          { name: '2x per maand', color: 'orange' },
          { name: 'Maandelijks', color: 'red' }
        ]
      }
    },
    Zonlicht: {
      select: {
        options: [
          { name: 'Volle zon', color: 'yellow' },
          { name: 'Halfschaduw', color: 'orange' },
          { name: 'Schaduw', color: 'gray' }
        ]
      }
    },
    Grond_type: { rich_text: {} },
    Laatste_actie: { date: {} },
    Notities: { rich_text: {} },
    Foto_url: { url: {} },
    Confidence_score: { number: { format: 'percent' } },
    Tags: { multi_select: { options: [] } }
  });

  // === DATABASE 2: Tuin Acties (Seizoenskalender) ===
  const actiesDbId = await createDatabase(parentPageId, 'Tuin Acties', {
    Actie: { title: {} },
    Plant_naam: { rich_text: {} },
    Type_actie: {
      select: {
        options: [
          { name: 'Zaaien', color: 'green' },
          { name: 'Planten', color: 'blue' },
          { name: 'Bewateren', color: 'blue' },
          { name: 'Bemesten', color: 'brown' },
          { name: 'Snoeien', color: 'orange' },
          { name: 'Oogsten', color: 'yellow' },
          { name: 'Beschermen', color: 'red' },
          { name: 'Verspenen', color: 'purple' },
          { name: 'Overwinteren', color: 'gray' }
        ]
      }
    },
    Datum_gepland: { date: {} },
    Datum_uitgevoerd: { date: {} },
    Maand: {
      select: {
        options: [
          { name: 'Januari', color: 'blue' },
          { name: 'Februari', color: 'blue' },
          { name: 'Maart', color: 'green' },
          { name: 'April', color: 'green' },
          { name: 'Mei', color: 'green' },
          { name: 'Juni', color: 'yellow' },
          { name: 'Juli', color: 'yellow' },
          { name: 'Augustus', color: 'orange' },
          { name: 'September', color: 'orange' },
          { name: 'Oktober', color: 'red' },
          { name: 'November', color: 'gray' },
          { name: 'December', color: 'gray' }
        ]
      }
    },
    Seizoen: {
      select: {
        options: [
          { name: 'Lente', color: 'green' },
          { name: 'Zomer', color: 'yellow' },
          { name: 'Herfst', color: 'orange' },
          { name: 'Winter', color: 'blue' }
        ]
      }
    },
    Prioriteit: {
      select: {
        options: [
          { name: 'Hoog', color: 'red' },
          { name: 'Gemiddeld', color: 'yellow' },
          { name: 'Laag', color: 'green' }
        ]
      }
    },
    Status: {
      select: {
        options: [
          { name: 'Gepland', color: 'blue' },
          { name: 'In uitvoering', color: 'yellow' },
          { name: 'Gedaan', color: 'green' },
          { name: 'Overgeslagen', color: 'gray' }
        ]
      }
    },
    Notities: { rich_text: {} },
    AI_aanbeveling: { checkbox: {} }
  });

  // === DATABASE 3: Tuin Alerts ===
  const alertsDbId = await createDatabase(parentPageId, 'Tuin Alerts', {
    Titel: { title: {} },
    Type: {
      select: {
        options: [
          { name: 'Vorst', color: 'blue' },
          { name: 'Droogte', color: 'orange' },
          { name: 'Plaag', color: 'red' },
          { name: 'Ziekte', color: 'purple' },
          { name: 'Oogst', color: 'yellow' },
          { name: 'Seizoen', color: 'green' },
          { name: 'Bewatering', color: 'blue' },
          { name: 'Bemesting', color: 'brown' }
        ]
      }
    },
    Ernst: {
      select: {
        options: [
          { name: 'Kritiek', color: 'red' },
          { name: 'Waarschuwing', color: 'yellow' },
          { name: 'Info', color: 'blue' }
        ]
      }
    },
    Bericht: { rich_text: {} },
    Plant_betrokken: { rich_text: {} },
    Datum_aangemaakt: { date: {} },
    Gelezen: { checkbox: {} },
    Actie_ondernomen: { checkbox: {} }
  });

  console.log('\n✅ Setup voltooid!\n');
  console.log('Kopieer deze Database IDs naar je Netlify environment variables:\n');
  console.log(`NOTION_PLANTEN_DB_ID=${plantenDbId}`);
  console.log(`NOTION_ACTIES_DB_ID=${actiesDbId}`);
  console.log(`NOTION_ALERTS_DB_ID=${alertsDbId}`);
  console.log('\nVoeg ook toe:');
  console.log('NOTION_TOKEN=ntn_F550394785127VFEEv7x6ecBnp6X9LgdKt8rHMepTW0gpo');
  console.log('ANTHROPIC_API_KEY=<jouw sleutel>');
  console.log('OPENWEATHER_API_KEY=<optioneel, voor weersalerts>');
}

setup().catch(err => {
  console.error('\n❌ Fout:', err.message);
  process.exit(1);
});
