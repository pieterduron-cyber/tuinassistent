// netlify/functions/acties.js
// Seizoenskalender en tuin acties beheer

const NOTION_TOKEN = process.env.NOTION_TOKEN;
const NOTION_ACTIES_DB_ID = process.env.NOTION_ACTIES_DB_ID;
const NOTION_PLANTEN_DB_ID = process.env.NOTION_PLANTEN_DB_ID;
const NOTION_API = 'https://api.notion.com/v1';
const Anthropic = require('@anthropic-ai/sdk');

const notionHeaders = {
  'Authorization': `Bearer ${NOTION_TOKEN}`,
  'Content-Type': 'application/json',
  'Notion-Version': '2022-06-28'
};

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Content-Type': 'application/json'
};

async function notionRequest(endpoint, method = 'GET', body = null) {
  const res = await fetch(`${NOTION_API}${endpoint}`, {
    method,
    headers: notionHeaders,
    body: body ? JSON.stringify(body) : undefined
  });
  if (!res.ok) throw new Error(`Notion ${res.status}: ${await res.text()}`);
  return res.json();
}

const MAANDEN = ['Januari','Februari','Maart','April','Mei','Juni','Juli','Augustus','September','Oktober','November','December'];
const SEIZOENEN = ['Winter','Winter','Lente','Lente','Lente','Zomer','Zomer','Zomer','Herfst','Herfst','Herfst','Winter'];

function buildActieProperties(actie) {
  const now = new Date();
  const maand = MAANDEN[now.getMonth()];
  const seizoen = SEIZOENEN[now.getMonth()];
  const props = {};
  
  if (actie.actie) props.Actie = { title: [{ text: { content: actie.actie } }] };
  if (actie.plant_naam) props.Plant_naam = { rich_text: [{ text: { content: actie.plant_naam } }] };
  if (actie.type_actie) props.Type_actie = { select: { name: actie.type_actie } };
  if (actie.datum_gepland) props.Datum_gepland = { date: { start: actie.datum_gepland } };
  if (actie.datum_uitgevoerd) props.Datum_uitgevoerd = { date: { start: actie.datum_uitgevoerd } };
  props.Maand = { select: { name: actie.maand || maand } };
  props.Seizoen = { select: { name: actie.seizoen || seizoen } };
  if (actie.prioriteit) props.Prioriteit = { select: { name: actie.prioriteit } };
  if (actie.status) props.Status = { select: { name: actie.status } };
  if (actie.notities) props.Notities = { rich_text: [{ text: { content: actie.notities } }] };
  if (actie.ai_aanbeveling != null) props.AI_aanbeveling = { checkbox: actie.ai_aanbeveling };
  
  return props;
}

function parseActie(page) {
  const p = page.properties;
  return {
    id: page.id,
    actie: p.Actie?.title?.[0]?.text?.content || '',
    plant_naam: p.Plant_naam?.rich_text?.[0]?.text?.content || '',
    type_actie: p.Type_actie?.select?.name || '',
    datum_gepland: p.Datum_gepland?.date?.start || null,
    datum_uitgevoerd: p.Datum_uitgevoerd?.date?.start || null,
    maand: p.Maand?.select?.name || '',
    seizoen: p.Seizoen?.select?.name || '',
    prioriteit: p.Prioriteit?.select?.name || 'Gemiddeld',
    status: p.Status?.select?.name || 'Gepland',
    notities: p.Notities?.rich_text?.[0]?.text?.content || '',
    ai_aanbeveling: p.AI_aanbeveling?.checkbox || false,
    created_time: page.created_time
  };
}

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 200, headers: corsHeaders, body: '' };
  }

  const method = event.httpMethod;
  const path = event.path;
  const segments = path.split('/').filter(Boolean);
  const lastSegment = segments[segments.length - 1];
  
  try {
    // POST /acties/generate - AI genereert seizoensacties voor alle planten
    if (method === 'POST' && path.includes('generate')) {
      const { maand, jaar } = JSON.parse(event.body || '{}');
      
      // Haal alle planten op
      const plantenData = await notionRequest(
        `/databases/${NOTION_PLANTEN_DB_ID}/query`, 'POST',
        { filter: { property: 'Status', select: { does_not_equal: 'Verwijderd' } } }
      );
      
      const planten = plantenData.results.map(p => ({
        naam: p.properties.Naam?.title?.[0]?.text?.content || '',
        type: p.properties.Type?.select?.name || '',
        latijnse_naam: p.properties.Latijnse_naam?.rich_text?.[0]?.text?.content || ''
      })).filter(p => p.naam);

      if (planten.length === 0) {
        return {
          statusCode: 200,
          headers: corsHeaders,
          body: JSON.stringify({ acties: [], message: 'Geen planten gevonden in inventaris' })
        };
      }

      const targetMaand = maand || MAANDEN[new Date().getMonth()];
      const targetJaar = jaar || new Date().getFullYear();
      
      const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
      
      const prompt = `Je bent een Belgische tuinexpert. Genereer concrete tuinacties voor ${targetMaand} ${targetJaar} voor deze planten in België:

${planten.map(p => `- ${p.naam}${p.latijnse_naam ? ` (${p.latijnse_naam})` : ''} [${p.type}]`).join('\n')}

Geef UITSLUITEND een JSON array, zonder markdown of extra tekst:
[
  {
    "plant_naam": "Naam van de plant",
    "actie": "Concrete actienaam",
    "type_actie": "Zaaien|Planten|Bewateren|Bemesten|Snoeien|Oogsten|Beschermen|Verspenen|Overwinteren",
    "prioriteit": "Hoog|Gemiddeld|Laag",
    "datum_gepland": "${targetJaar}-${String(MAANDEN.indexOf(targetMaand) + 1).padStart(2, '0')}-15",
    "notities": "Korte uitleg waarom en hoe"
  }
]

Geef alleen acties die relevant zijn voor ${targetMaand} in België. Maximaal 3 acties per plant. Wees specifiek en praktisch.`;

      const response = await client.messages.create({
        model: 'claude-sonnet-4-6',
        max_tokens: 2000,
        messages: [{ role: 'user', content: prompt }]
      });

      const rawText = response.content[0].text.trim();
      const cleaned = rawText.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      const acties = JSON.parse(cleaned);
      
      // Sla acties op in Notion
      const savedActies = [];
      for (const actie of acties) {
        const page = await notionRequest('/pages', 'POST', {
          parent: { database_id: NOTION_ACTIES_DB_ID },
          properties: buildActieProperties({
            ...actie,
            maand: targetMaand,
            seizoen: SEIZOENEN[MAANDEN.indexOf(targetMaand)],
            status: 'Gepland',
            ai_aanbeveling: true
          })
        });
        savedActies.push(parseActie(page));
      }

      return {
        statusCode: 200,
        headers: corsHeaders,
        body: JSON.stringify({ 
          acties: savedActies,
          count: savedActies.length,
          message: `${savedActies.length} acties gegenereerd voor ${targetMaand}` 
        })
      };
    }

    // GET /acties - Alle acties ophalen (optioneel filter op maand/seizoen)
    if (method === 'GET') {
      const params = event.queryStringParameters || {};
      const filters = [];
      
      if (params.maand) {
        filters.push({ property: 'Maand', select: { equals: params.maand } });
      }
      if (params.seizoen) {
        filters.push({ property: 'Seizoen', select: { equals: params.seizoen } });
      }
      if (params.status) {
        filters.push({ property: 'Status', select: { equals: params.status } });
      }
      if (params.plant) {
        filters.push({ property: 'Plant_naam', rich_text: { contains: params.plant } });
      }

      const queryBody = {
        sorts: [
          { property: 'Datum_gepland', direction: 'ascending' },
          { property: 'Prioriteit', direction: 'ascending' }
        ]
      };
      
      if (filters.length === 1) queryBody.filter = filters[0];
      else if (filters.length > 1) queryBody.filter = { and: filters };

      const data = await notionRequest(
        `/databases/${NOTION_ACTIES_DB_ID}/query`, 'POST', queryBody
      );

      return {
        statusCode: 200,
        headers: corsHeaders,
        body: JSON.stringify({
          acties: data.results.map(parseActie),
          total: data.results.length
        })
      };
    }

    // POST /acties - Nieuwe actie aanmaken
    if (method === 'POST') {
      const actie = JSON.parse(event.body);
      if (!actie.status) actie.status = 'Gepland';
      
      const page = await notionRequest('/pages', 'POST', {
        parent: { database_id: NOTION_ACTIES_DB_ID },
        properties: buildActieProperties(actie)
      });

      return {
        statusCode: 201,
        headers: corsHeaders,
        body: JSON.stringify(parseActie(page))
      };
    }

    // PATCH /acties/:id - Actie bijwerken (bv. als gedaan markeren)
    if (method === 'PATCH' && lastSegment && lastSegment.length === 36) {
      const updates = JSON.parse(event.body);
      if (updates.status === 'Gedaan' && !updates.datum_uitgevoerd) {
        updates.datum_uitgevoerd = new Date().toISOString().split('T')[0];
      }
      
      const page = await notionRequest(`/pages/${lastSegment}`, 'PATCH', {
        properties: buildActieProperties(updates)
      });

      return {
        statusCode: 200,
        headers: corsHeaders,
        body: JSON.stringify(parseActie(page))
      };
    }

    return {
      statusCode: 404,
      headers: corsHeaders,
      body: JSON.stringify({ error: 'Route niet gevonden' })
    };

  } catch (err) {
    console.error('acties function error:', err);
    return {
      statusCode: 500,
      headers: corsHeaders,
      body: JSON.stringify({ error: err.message })
    };
  }
};
