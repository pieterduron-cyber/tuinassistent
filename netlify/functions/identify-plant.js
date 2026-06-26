// netlify/functions/identify-plant.js
// Plant identificatie via Claude Vision API

const Anthropic = require('@anthropic-ai/sdk');

exports.handler = async (event) => {
  const headers = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Content-Type': 'application/json'
  };

  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 200, headers, body: '' };
  }

  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, headers, body: JSON.stringify({ error: 'Method not allowed' }) };
  }

  try {
    const { imageBase64, mediaType = 'image/jpeg' } = JSON.parse(event.body);

    if (!imageBase64) {
      return { statusCode: 400, headers, body: JSON.stringify({ error: 'Geen afbeelding ontvangen' }) };
    }

    const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

    const response = await client.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 1500,
      messages: [{
        role: 'user',
        content: [
          {
            type: 'image',
            source: {
              type: 'base64',
              media_type: mediaType,
              data: imageBase64
            }
          },
          {
            type: 'text',
            text: `Je bent een expert botanist en tuinassistent. Analyseer deze plant foto en geef een gedetailleerde identificatie.

Geef je antwoord UITSLUITEND als JSON in dit exacte formaat, zonder markdown of extra tekst:
{
  "naam": "Gewone naam in het Nederlands",
  "latijnse_naam": "Wetenschappelijke naam",
  "familie": "Plantenfamilie",
  "type": "Groente|Fruit|Kruiden|Bloem|Struik|Boom|Overig",
  "confidence": 0.85,
  "beschrijving": "Korte beschrijving van de plant (2-3 zinnen)",
  "kenmerken": ["kenmerk 1", "kenmerk 2", "kenmerk 3"],
  "zonlicht": "Volle zon|Halfschaduw|Schaduw",
  "bewatering": "Dagelijks|2x per week|Wekelijks|2x per maand|Maandelijks",
  "grond_type": "Beschrijving van ideale grondsoort",
  "zorg_tips": ["tip 1", "tip 2", "tip 3"],
  "seizoensacties": {
    "lente": "Wat te doen in de lente",
    "zomer": "Wat te doen in de zomer",
    "herfst": "Wat te doen in de herfst",
    "winter": "Wat te doen in de winter"
  },
  "mogelijke_problemen": ["mogelijk probleem 1", "mogelijk probleem 2"],
  "eetbaar": true,
  "giftig_voor_dieren": false,
  "alternatieve_namen": ["alternatief 1", "alternatief 2"]
}`
          }
        ]
      }]
    });

    const rawText = response.content[0].text.trim();
    
    // Parse JSON veilig
    let plantData;
    try {
      // Verwijder eventuele markdown code blocks
      const cleaned = rawText.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      plantData = JSON.parse(cleaned);
    } catch (parseErr) {
      console.error('JSON parse error:', parseErr, 'Raw:', rawText);
      return {
        statusCode: 422,
        headers,
        body: JSON.stringify({ 
          error: 'Kon plant niet identificeren. Probeer een duidelijkere foto.',
          raw: rawText
        })
      };
    }

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({ success: true, plant: plantData })
    };

  } catch (err) {
    console.error('identify-plant error:', err);
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ error: err.message || 'Interne serverfout' })
    };
  }
};
