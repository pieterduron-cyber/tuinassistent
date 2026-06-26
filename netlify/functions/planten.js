// netlify/functions/planten.js
// CRUD operaties voor Planten Inventaris database in Notion

const NOTION_TOKEN = process.env.NOTION_TOKEN;
const NOTION_PLANTEN_DB_ID = process.env.NOTION_PLANTEN_DB_ID;
const NOTION_API = 'https://api.notion.com/v1';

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
  
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Notion ${method} ${endpoint}: ${res.status} - ${err}`);
  }
  
  return res.json();
}

function buildProperties(plant) {
  const props = {};
  
  if (plant.naam) props.Naam = { title: [{ text: { content: plant.naam } }] };
  if (plant.latijnse_naam) props.Latijnse_naam = { rich_text: [{ text: { content: plant.latijnse_naam } }] };
  if (plant.familie) props.Familie = { rich_text: [{ text: { content: plant.familie } }] };
  if (plant.type) props.Type = { select: { name: plant.type } };
  if (plant.locatie) props.Locatie = { rich_text: [{ text: { content: plant.locatie } }] };
  if (plant.geplant_op) props.Geplant_op = { date: { start: plant.geplant_op } };
  if (plant.status) props.Status = { select: { name: plant.status } };
  if (plant.bewatering_frequentie) props.Bewatering_frequentie = { select: { name: plant.bewatering_frequentie } };
  if (plant.zonlicht) props.Zonlicht = { select: { name: plant.zonlicht } };
  if (plant.grond_type) props.Grond_type = { rich_text: [{ text: { content: plant.grond_type } }] };
  if (plant.laatste_actie) props.Laatste_actie = { date: { start: plant.laatste_actie } };
  if (plant.notities) props.Notities = { rich_text: [{ text: { content: plant.notities } }] };
  if (plant.foto_url) props.Foto_url = { url: plant.foto_url };
  if (plant.confidence_score != null) props.Confidence_score = { number: plant.confidence_score };
  if (plant.tags && plant.tags.length > 0) {
    props.Tags = { multi_select: plant.tags.map(t => ({ name: t })) };
  }
  
  return props;
}

function parsePlant(page) {
  const p = page.properties;
  return {
    id: page.id,
    naam: p.Naam?.title?.[0]?.text?.content || '',
    latijnse_naam: p.Latijnse_naam?.rich_text?.[0]?.text?.content || '',
    familie: p.Familie?.rich_text?.[0]?.text?.content || '',
    type: p.Type?.select?.name || '',
    locatie: p.Locatie?.rich_text?.[0]?.text?.content || '',
    geplant_op: p.Geplant_op?.date?.start || null,
    status: p.Status?.select?.name || 'Gezond',
    bewatering_frequentie: p.Bewatering_frequentie?.select?.name || '',
    zonlicht: p.Zonlicht?.select?.name || '',
    grond_type: p.Grond_type?.rich_text?.[0]?.text?.content || '',
    laatste_actie: p.Laatste_actie?.date?.start || null,
    notities: p.Notities?.rich_text?.[0]?.text?.content || '',
    foto_url: p.Foto_url?.url || null,
    confidence_score: p.Confidence_score?.number || null,
    tags: p.Tags?.multi_select?.map(t => t.name) || [],
    created_time: page.created_time,
    last_edited_time: page.last_edited_time
  };
}

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 200, headers: corsHeaders, body: '' };
  }

  const method = event.httpMethod;
  const path = event.path.replace('/api/planten', '').replace('/.netlify/functions/planten', '');
  const segments = path.split('/').filter(Boolean);
  const pageId = segments[0];

  try {
    // GET /planten - Alle planten ophalen
    if (method === 'GET' && !pageId) {
      const data = await notionRequest(`/databases/${NOTION_PLANTEN_DB_ID}/query`, 'POST', {
        sorts: [{ property: 'Naam', direction: 'ascending' }]
      });
      
      return {
        statusCode: 200,
        headers: corsHeaders,
        body: JSON.stringify({
          planten: data.results.map(parsePlant),
          total: data.results.length
        })
      };
    }

    // GET /planten/:id - Één plant ophalen
    if (method === 'GET' && pageId) {
      const page = await notionRequest(`/pages/${pageId}`);
      return {
        statusCode: 200,
        headers: corsHeaders,
        body: JSON.stringify(parsePlant(page))
      };
    }

    // POST /planten - Nieuwe plant toevoegen
    if (method === 'POST') {
      const plant = JSON.parse(event.body);
      
      // Stel default status in
      if (!plant.status) plant.status = 'Gezond';
      if (!plant.geplant_op) plant.geplant_op = new Date().toISOString().split('T')[0];

      const children = [];
      
      // Voeg zorg-informatie toe als body blocks
      if (plant.zorg_tips && plant.zorg_tips.length > 0) {
        children.push({
          object: 'block',
          type: 'heading_2',
          heading_2: { rich_text: [{ text: { content: '🌿 Zorgtips' } }] }
        });
        plant.zorg_tips.forEach(tip => {
          children.push({
            object: 'block',
            type: 'bulleted_list_item',
            bulleted_list_item: { rich_text: [{ text: { content: tip } }] }
          });
        });
      }
      
      if (plant.seizoensacties) {
        children.push({
          object: 'block',
          type: 'heading_2',
          heading_2: { rich_text: [{ text: { content: '📅 Seizoensacties' } }] }
        });
        ['lente', 'zomer', 'herfst', 'winter'].forEach(s => {
          if (plant.seizoensacties[s]) {
            children.push({
              object: 'block',
              type: 'paragraph',
              paragraph: { rich_text: [
                { text: { content: `${s.charAt(0).toUpperCase() + s.slice(1)}: `, annotations: { bold: true } } },
                { text: { content: plant.seizoensacties[s] } }
              ]}
            });
          }
        });
      }

      const page = await notionRequest('/pages', 'POST', {
        parent: { database_id: NOTION_PLANTEN_DB_ID },
        properties: buildProperties(plant),
        children: children.length > 0 ? children : undefined
      });

      return {
        statusCode: 201,
        headers: corsHeaders,
        body: JSON.stringify(parsePlant(page))
      };
    }

    // PATCH /planten/:id - Plant bijwerken
    if (method === 'PATCH' && pageId) {
      const updates = JSON.parse(event.body);
      
      const page = await notionRequest(`/pages/${pageId}`, 'PATCH', {
        properties: buildProperties(updates)
      });

      return {
        statusCode: 200,
        headers: corsHeaders,
        body: JSON.stringify(parsePlant(page))
      };
    }

    // DELETE /planten/:id - Plant archiveren
    if (method === 'DELETE' && pageId) {
      await notionRequest(`/pages/${pageId}`, 'PATCH', {
        archived: true
      });

      return {
        statusCode: 200,
        headers: corsHeaders,
        body: JSON.stringify({ success: true, message: 'Plant gearchiveerd' })
      };
    }

    return {
      statusCode: 404,
      headers: corsHeaders,
      body: JSON.stringify({ error: 'Route niet gevonden' })
    };

  } catch (err) {
    console.error('planten function error:', err);
    return {
      statusCode: 500,
      headers: corsHeaders,
      body: JSON.stringify({ error: err.message })
    };
  }
};
