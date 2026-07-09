// netlify/functions/setup-notion.js
const NOTION_TOKEN = process.env.NOTION_TOKEN;
const NOTION_API = 'https://api.notion.com/v1';

const headers = {
  'Access-Control-Allow-Origin': '*',
  'Content-Type': 'application/json'
};

const notionHeaders = {
  'Authorization': `Bearer ${NOTION_TOKEN}`,
  'Content-Type': 'application/json',
  'Notion-Version': '2022-06-28'
};

async function notionRequest(endpoint, method = 'GET', body = null) {
  const res = await fetch(`${NOTION_API}${endpoint}`, {
    method,
    headers: notionHeaders,
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || `Notion ${res.status}`);
  return data;
}

async function findOrCreateDb(parentId, title, properties) {
  const search = await notionRequest('/search', 'POST', {
    query: title,
    filter: { property: 'object', value: 'database' }
  });
  const existing = search.results?.find(r => r.title?.[0]?.text?.content === title);
  if (existing) return { id: existing.id, bestaand: true };
  const db = await notionRequest('/databases', 'POST', {
    parent: { type: 'page_id', page_id: parentId },
    title: [{ type: 'text', text: { content: title } }],
    properties
  });
  return { id: db.id, bestaand: false };
}

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 200, headers, body: '' };
  if (!NOTION_TOKEN) return { statusCode: 500, headers, body: JSON.stringify({ error: 'NOTION_TOKEN niet ingesteld' }) };

  try {
    await notionRequest('/users/me');

    const search = await notionRequest('/search', 'POST', {
      query: 'Tuinassistent',
      filter: { property: 'object', value: 'page' }
    });

    if (!search.results?.length) {
      return { statusCode: 404, headers, body: JSON.stringify({ error: 'Pagina "Tuinassistent" niet gevonden. Maak die aan in Notion en geef de integratie toegang.' }) };
    }

    const parentId = search.results[0].id;
    const MAANDEN = ['Januari','Februari','Maart','April','Mei','Juni','Juli','Augustus','September','Oktober','November','December'];

    const planten = await findOrCreateDb(parentId, 'Planten Inventaris', {
      Naam: { title: {} }, Latijnse_naam: { rich_text: {} }, Familie: { rich_text: {} },
      Type: { select: { options: [
        { name: 'Groente', color: 'green' }, { name: 'Fruit', color: 'orange' },
        { name: 'Kruiden', color: 'yellow' }, { name: 'Bloem', color: 'pink' },
        { name: 'Struik', color: 'brown' }, { name: 'Boom', color: 'gray' }, { name: 'Overig', color: 'default' }
      ]}},
      Locatie: { rich_text: {} }, Geplant_op: { date: {} },
      Status: { select: { options: [
        { name: 'Gezond', color: 'green' }, { name: 'Aandacht nodig', color: 'yellow' },
        { name: 'Ziek', color: 'red' }, { name: 'Gesnoeid', color: 'blue' },
        { name: 'Geoogst', color: 'purple' }, { name: 'Verwijderd', color: 'gray' }
      ]}},
      Bewatering_frequentie: { select: { options: [
        { name: 'Dagelijks', color: 'blue' }, { name: '2x per week', color: 'green' },
        { name: 'Wekelijks', color: 'yellow' }, { name: '2x per maand', color: 'orange' }, { name: 'Maandelijks', color: 'red' }
      ]}},
      Zonlicht: { select: { options: [
        { name: 'Volle zon', color: 'yellow' }, { name: 'Halfschaduw', color: 'orange' }, { name: 'Schaduw', color: 'gray' }
      ]}},
      Grond_type: { rich_text: {} }, Laatste_actie: { date: {} }, Notities: { rich_text: {} },
      Foto_url: { url: {} }, Confidence_score: { number: { format: 'percent' } }, Tags: { multi_select: { options: [] } }
    });

    const acties = await findOrCreateDb(parentId, 'Tuin Acties', {
      Actie: { title: {} }, Plant_naam: { rich_text: {} },
      Type_actie: { select: { options: [
        { name: 'Zaaien', color: 'green' }, { name: 'Planten', color: 'blue' },
        { name: 'Bewateren', color: 'blue' }, { name: 'Bemesten', color: 'brown' },
        { name: 'Snoeien', color: 'orange' }, { name: 'Oogsten', color: 'yellow' },
        { name: 'Beschermen', color: 'red' }, { name: 'Verspenen', color: 'purple' }, { name: 'Overwinteren', color: 'gray' }
      ]}},
      Datum_gepland: { date: {} }, Datum_uitgevoerd: { date: {} },
      Maand: { select: { options: MAANDEN.map(m => ({ name: m, color: 'default' })) }},
      Seizoen: { select: { options: [
        { name: 'Lente', color: 'green' }, { name: 'Zomer', color: 'yellow' },
        { name: 'Herfst', color: 'orange' }, { name: 'Winter', color: 'blue' }
      ]}},
      Prioriteit: { select: { options: [
        { name: 'Hoog', color: 'red' }, { name: 'Gemiddeld', color: 'yellow' }, { name: 'Laag', color: 'green' }
      ]}},
      Status: { select: { options: [
        { name: 'Gepland', color: 'blue' }, { name: 'In uitvoering', color: 'yellow' },
        { name: 'Gedaan', color: 'green' }, { name: 'Overgeslagen', color: 'gray' }
      ]}},
      Notities: { rich_text: {} }, AI_aanbeveling: { checkbox: {} }
    });

    const alerts = await findOrCreateDb(parentId, 'Tuin Alerts', {
      Titel: { title: {} },
      Type: { select: { options: [
        { name: 'Vorst', color: 'blue' }, { name: 'Droogte', color: 'orange' },
        { name: 'Plaag', color: 'red' }, { name: 'Ziekte', color: 'purple' },
        { name: 'Oogst', color: 'yellow' }, { name: 'Seizoen', color: 'green' },
        { name: 'Bewatering', color: 'blue' }, { name: 'Bemesting', color: 'brown' }
      ]}},
      Ernst: { select: { options: [
        { name: 'Kritiek', color: 'red' }, { name: 'Waarschuwing', color: 'yellow' }, { name: 'Info', color: 'blue' }
      ]}},
      Bericht: { rich_text: {} }, Plant_betrokken: { rich_text: {} },
      Datum_aangemaakt: { date: {} }, Gelezen: { checkbox: {} }, Actie_ondernomen: { checkbox: {} }
    });

    return {
      statusCode: 200, headers,
      body: JSON.stringify({
        success: true,
        bericht: '✅ Notion databases aangemaakt! Kopieer de IDs naar Netlify environment variables.',
        databases: {
          NOTION_PLANTEN_DB_ID: planten.id,
          NOTION_ACTIES_DB_ID: acties.id,
          NOTION_ALERTS_DB_ID: alerts.id
        },
        status: {
          planten: planten.bestaand ? 'bestond al' : 'nieuw aangemaakt',
          acties: acties.bestaand ? 'bestond al' : 'nieuw aangemaakt',
          alerts: alerts.bestaand ? 'bestond al' : 'nieuw aangemaakt'
        }
      })
    };
  } catch (err) {
    return { statusCode: 500, headers, body: JSON.stringify({ error: err.message }) };
  }
};
