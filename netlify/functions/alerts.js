// netlify/functions/alerts.js
// Slimme tuinalerts op basis van seizoen, weer en plantenstatus

const NOTION_TOKEN = process.env.NOTION_TOKEN;
const NOTION_ALERTS_DB_ID = process.env.NOTION_ALERTS_DB_ID;
const NOTION_PLANTEN_DB_ID = process.env.NOTION_PLANTEN_DB_ID;
const OPENWEATHER_API_KEY = process.env.OPENWEATHER_API_KEY;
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

async function getWeather(city = 'Erpe-Mere,BE') {
  if (!OPENWEATHER_API_KEY) {
    // Mock weerdata als geen API key beschikbaar
    return {
      temp: 18,
      feels_like: 16,
      humidity: 75,
      description: 'bewolkt',
      wind_speed: 3.5,
      forecast: []
    };
  }
  
  try {
    const res = await fetch(
      `https://api.openweathermap.org/data/2.5/weather?q=${city}&appid=${OPENWEATHER_API_KEY}&units=metric&lang=nl`
    );
    const data = await res.json();
    
    return {
      temp: data.main?.temp,
      feels_like: data.main?.feels_like,
      humidity: data.main?.humidity,
      description: data.weather?.[0]?.description,
      wind_speed: data.wind?.speed,
      rain: data.rain?.['1h'] || 0
    };
  } catch (e) {
    console.warn('Weather API fout:', e.message);
    return null;
  }
}

function parseAlert(page) {
  const p = page.properties;
  return {
    id: page.id,
    titel: p.Titel?.title?.[0]?.text?.content || '',
    type: p.Type?.select?.name || '',
    ernst: p.Ernst?.select?.name || 'Info',
    bericht: p.Bericht?.rich_text?.[0]?.text?.content || '',
    plant_betrokken: p.Plant_betrokken?.rich_text?.[0]?.text?.content || '',
    datum_aangemaakt: p.Datum_aangemaakt?.date?.start || null,
    gelezen: p.Gelezen?.checkbox || false,
    actie_ondernomen: p.Actie_ondernomen?.checkbox || false,
    created_time: page.created_time
  };
}

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 200, headers: corsHeaders, body: '' };
  }

  const method = event.httpMethod;
  const path = event.path;

  try {
    // GET /alerts - Alle alerts ophalen
    if (method === 'GET' && !path.includes('generate') && !path.includes('markeer')) {
      const params = event.queryStringParameters || {};
      const queryBody = {
        sorts: [{ property: 'Datum_aangemaakt', direction: 'descending' }]
      };
      
      if (params.ongelezen === 'true') {
        queryBody.filter = { property: 'Gelezen', checkbox: { equals: false } };
      }

      const data = await notionRequest(
        `/databases/${NOTION_ALERTS_DB_ID}/query`, 'POST', queryBody
      );
      
      // Begrens tot 50 meest recente
      const alerts = data.results.slice(0, 50).map(parseAlert);

      return {
        statusCode: 200,
        headers: corsHeaders,
        body: JSON.stringify({
          alerts,
          ongelezen: alerts.filter(a => !a.gelezen).length
        })
      };
    }

    // POST /alerts/generate - Genereer slimme alerts via AI
    if (method === 'POST' && path.includes('generate')) {
      const { locatie = 'Erpe-Mere,BE' } = JSON.parse(event.body || '{}');
      
      // Haal planten en weer parallel op
      const [plantenData, weer] = await Promise.all([
        notionRequest(`/databases/${NOTION_PLANTEN_DB_ID}/query`, 'POST', {
          filter: { property: 'Status', select: { does_not_equal: 'Verwijderd' } }
        }),
        getWeather(locatie)
      ]);

      const planten = plantenData.results.map(p => ({
        naam: p.properties.Naam?.title?.[0]?.text?.content || '',
        type: p.properties.Type?.select?.name || '',
        status: p.properties.Status?.select?.name || '',
        bewatering: p.properties.Bewatering_frequentie?.select?.name || '',
        zonlicht: p.properties.Zonlicht?.select?.name || '',
        laatste_actie: p.properties.Laatste_actie?.date?.start || null
      })).filter(p => p.naam);

      const now = new Date();
      const maand = now.getMonth() + 1;
      const dag = now.getDate();

      const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

      const prompt = `Je bent een Belgische tuinexpert die slimme alerts genereert.

Huidige situatie:
- Datum: ${now.toLocaleDateString('nl-BE')} (maand ${maand}, dag ${dag})
- Locatie: ${locatie}
- Weer: ${weer ? `${weer.temp}°C, ${weer.description}, vochtigheid ${weer.humidity}%, wind ${weer.wind_speed}m/s` : 'Niet beschikbaar'}

Planten in de tuin:
${planten.map(p => `- ${p.naam} [${p.type}] Status: ${p.status}${p.laatste_actie ? `, laatste actie: ${p.laatste_actie}` : ''}, bewatering: ${p.bewatering}`).join('\n')}

Genereer relevante tuinalerts. Denk aan:
- Seizoensgebonden acties voor deze tijd van het jaar
- Weersgebonden waarschuwingen (vorst, droogte, storm)
- Bewateringsnood op basis van weer en frequentie
- Oogstmomenten die naderen
- Bescherming nodig?

Geef UITSLUITEND een JSON array:
[
  {
    "titel": "Korte alerttitel",
    "type": "Vorst|Droogte|Plaag|Ziekte|Oogst|Seizoen|Bewatering|Bemesting",
    "ernst": "Kritiek|Waarschuwing|Info",
    "bericht": "Duidelijke uitleg wat er moet gebeuren en waarom",
    "plant_betrokken": "Plantnaam of 'Alle planten' of leeg"
  }
]

Geef alleen relevante, concrete alerts. Maximaal 5 alerts. Geen generieke adviezen.`;

      const response = await client.messages.create({
        model: 'claude-sonnet-4-6',
        max_tokens: 1500,
        messages: [{ role: 'user', content: prompt }]
      });

      const rawText = response.content[0].text.trim();
      const cleaned = rawText.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      const newAlerts = JSON.parse(cleaned);

      // Sla alerts op in Notion
      const savedAlerts = [];
      const today = now.toISOString().split('T')[0];
      
      for (const alert of newAlerts) {
        const page = await notionRequest('/pages', 'POST', {
          parent: { database_id: NOTION_ALERTS_DB_ID },
          properties: {
            Titel: { title: [{ text: { content: alert.titel } }] },
            Type: { select: { name: alert.type } },
            Ernst: { select: { name: alert.ernst } },
            Bericht: { rich_text: [{ text: { content: alert.bericht } }] },
            Plant_betrokken: { rich_text: [{ text: { content: alert.plant_betrokken || '' } }] },
            Datum_aangemaakt: { date: { start: today } },
            Gelezen: { checkbox: false },
            Actie_ondernomen: { checkbox: false }
          }
        });
        savedAlerts.push(parseAlert(page));
      }

      return {
        statusCode: 200,
        headers: corsHeaders,
        body: JSON.stringify({
          alerts: savedAlerts,
          weer,
          count: savedAlerts.length
        })
      };
    }

    // PATCH /alerts/:id/markeer - Alert als gelezen markeren
    if (method === 'PATCH' && path.includes('markeer')) {
      const segments = path.split('/').filter(Boolean);
      const alertId = segments[segments.length - 2];
      const { gelezen, actie_ondernomen } = JSON.parse(event.body || '{}');

      const props = {};
      if (gelezen != null) props.Gelezen = { checkbox: gelezen };
      if (actie_ondernomen != null) props.Actie_ondernomen = { checkbox: actie_ondernomen };

      const page = await notionRequest(`/pages/${alertId}`, 'PATCH', { properties: props });

      return {
        statusCode: 200,
        headers: corsHeaders,
        body: JSON.stringify(parseAlert(page))
      };
    }

    return {
      statusCode: 404,
      headers: corsHeaders,
      body: JSON.stringify({ error: 'Route niet gevonden' })
    };

  } catch (err) {
    console.error('alerts function error:', err);
    return {
      statusCode: 500,
      headers: corsHeaders,
      body: JSON.stringify({ error: err.message })
    };
  }
};
