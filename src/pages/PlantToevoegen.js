import React, { useState, useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import './PlantToevoegen.css';

const STAPPEN = ['Foto', 'Valideer', 'Details', 'Opslaan'];

const TYPE_OPTIES = ['Groente', 'Fruit', 'Kruiden', 'Bloem', 'Struik', 'Boom', 'Overig'];
const BEWATERING_OPTIES = ['Dagelijks', '2x per week', 'Wekelijks', '2x per maand', 'Maandelijks'];
const ZONLICHT_OPTIES = ['Volle zon', 'Halfschaduw', 'Schaduw'];
const STATUS_OPTIES = ['Gezond', 'Aandacht nodig', 'Ziek', 'Gesnoeid'];

export default function PlantToevoegen() {
  const navigate = useNavigate();
  const [stap, setStap] = useState(0);
  const [preview, setPreview] = useState(null);
  const [imageBase64, setImageBase64] = useState(null);
  const [mediaType, setMediaType] = useState('image/jpeg');
  const [identificeren, setIdentificeren] = useState(false);
  const [opslaan, setOpslaan] = useState(false);
  const [plantData, setPlantData] = useState(null);
  const [formulier, setFormulier] = useState({
    naam: '',
    latijnse_naam: '',
    familie: '',
    type: 'Overig',
    locatie: '',
    geplant_op: new Date().toISOString().split('T')[0],
    status: 'Gezond',
    bewatering_frequentie: 'Wekelijks',
    zonlicht: 'Volle zon',
    grond_type: '',
    notities: '',
    confidence_score: null,
    zorg_tips: [],
    seizoensacties: {}
  });

  const onDrop = useCallback((acceptedFiles) => {
    const file = acceptedFiles[0];
    if (!file) return;

    setMediaType(file.type || 'image/jpeg');

    const reader = new FileReader();
    reader.onload = (e) => {
      setPreview(e.target.result);
      // Extraheer base64 zonder data URL prefix
      const base64 = e.target.result.split(',')[1];
      setImageBase64(base64);
    };
    reader.readAsDataURL(file);
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'image/*': ['.jpg', '.jpeg', '.png', '.webp', '.heic'] },
    maxFiles: 1,
    maxSize: 10 * 1024 * 1024 // 10MB
  });

  async function identificeer() {
    if (!imageBase64) return;
    setIdentificeren(true);

    try {
      const res = await fetch('/api/identify-plant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64, mediaType })
      });

      const data = await res.json();

      if (!res.ok) throw new Error(data.error || 'Identificatie mislukt');

      const plant = data.plant;
      setPlantData(plant);

      // Vul formulier in vanuit AI resultaat
      setFormulier(prev => ({
        ...prev,
        naam: plant.naam || '',
        latijnse_naam: plant.latijnse_naam || '',
        familie: plant.familie || '',
        type: plant.type || 'Overig',
        bewatering_frequentie: plant.bewatering || 'Wekelijks',
        zonlicht: plant.zonlicht || 'Volle zon',
        grond_type: plant.grond_type || '',
        notities: plant.beschrijving || '',
        confidence_score: plant.confidence || null,
        zorg_tips: plant.zorg_tips || [],
        seizoensacties: plant.seizoensacties || {}
      }));

      setStap(1);
      toast.success(`Plant herkend: ${plant.naam}!`);
    } catch (err) {
      toast.error(err.message || 'Kon plant niet identificeren');
    } finally {
      setIdentificeren(false);
    }
  }

  function handmatigInvoeren() {
    setStap(1);
  }

  function updateFormulier(veld, waarde) {
    setFormulier(prev => ({ ...prev, [veld]: waarde }));
  }

  async function slaOp() {
    if (!formulier.naam.trim()) {
      toast.error('Plantnaam is verplicht');
      return;
    }

    setOpslaan(true);
    try {
      const payload = {
        ...formulier,
        // Als er een foto was, sla de preview URL op (in productie: upload naar Cloudinary/S3)
        // Voor PoC: we slaan de URL leeg of gebruiken placeholder
        foto_url: null
      };

      const res = await fetch('/api/planten', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Opslaan mislukt');
      }

      const saved = await res.json();
      toast.success(`${saved.naam} toegevoegd aan je tuin!`);
      navigate('/inventaris');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setOpslaan(false);
    }
  }

  return (
    <div className="plant-toevoegen">
      <div className="pagina-header">
        <h1 className="pagina-titel">Plant toevoegen</h1>
        <p className="pagina-subtitel">Identificeer via foto of voer handmatig in</p>
      </div>

      {/* Stappen indicator */}
      <div className="stappen-indicator">
        {STAPPEN.map((s, i) => (
          <div key={s} className={`stap-item ${i === stap ? 'actief' : ''} ${i < stap ? 'gedaan' : ''}`}>
            <div className="stap-cirkel">{i < stap ? '✓' : i + 1}</div>
            <span className="stap-label">{s}</span>
            {i < STAPPEN.length - 1 && <div className="stap-lijn" />}
          </div>
        ))}
      </div>

      {/* STAP 0: Foto upload */}
      {stap === 0 && (
        <div className="kaart stap-kaart">
          <div className="kaart-inhoud">
            <div {...getRootProps()} className={`dropzone ${isDragActive ? 'actief' : ''} ${preview ? 'heeft-foto' : ''}`}>
              <input {...getInputProps()} />
              {preview ? (
                <div className="foto-preview">
                  <img src={preview} alt="Plant preview" />
                  <button
                    className="foto-verwijder"
                    onClick={(e) => { e.stopPropagation(); setPreview(null); setImageBase64(null); }}
                  >
                    ✕
                  </button>
                </div>
              ) : (
                <div className="dropzone-inhoud">
                  <div className="dropzone-icoon">📷</div>
                  <h3>Foto uploaden</h3>
                  <p>{isDragActive ? 'Laat los om te uploaden...' : 'Sleep een foto hierheen of klik om te kiezen'}</p>
                  <span className="dropzone-hint">JPG, PNG, WEBP · max 10MB</span>
                </div>
              )}
            </div>

            <div className="upload-acties">
              {preview ? (
                <button
                  onClick={identificeer}
                  disabled={identificeren}
                  className="knop knop-primair knop-groter"
                >
                  {identificeren ? (
                    <><span className="laad-dot" /> AI identificeert plant...</>
                  ) : (
                    '🔍 Plant identificeren'
                  )}
                </button>
              ) : null}
              <button onClick={handmatigInvoeren} className="knop knop-ghost">
                Handmatig invoeren zonder foto
              </button>
            </div>
          </div>
        </div>
      )}

      {/* STAP 1: Valideer AI resultaat */}
      {stap === 1 && (
        <div className="raster-2 valideer-rij">
          {/* AI resultaat preview */}
          {plantData && (
            <div className="kaart ai-resultaat">
              <div className="kaart-header">
                <span className="kaart-titel">🤖 AI identificatie</span>
                <span className="confidence-badge">
                  {Math.round((plantData.confidence || 0) * 100)}% zeker
                </span>
              </div>
              <div className="kaart-inhoud">
                {preview && <img src={preview} alt="Plant" className="ai-foto" />}
                <h3 className="ai-plantnaam">{plantData.naam}</h3>
                <p className="ai-latijn">{plantData.latijnse_naam}</p>
                <p className="ai-beschrijving">{plantData.beschrijving}</p>

                {plantData.kenmerken && (
                  <div className="ai-sectie">
                    <strong>Kenmerken</strong>
                    <ul>
                      {plantData.kenmerken.map((k, i) => <li key={i}>{k}</li>)}
                    </ul>
                  </div>
                )}

                <div className="ai-badges">
                  {plantData.eetbaar && <span className="ai-badge groen">🥗 Eetbaar</span>}
                  {plantData.giftig_voor_dieren && <span className="ai-badge rood">⚠️ Giftig voor dieren</span>}
                </div>
              </div>
            </div>
          )}

          {/* Formulier om te valideren/aanpassen */}
          <div className="kaart">
            <div className="kaart-header">
              <span className="kaart-titel">✏️ Gegevens aanpassen</span>
            </div>
            <div className="kaart-inhoud">
              <div className="formulier-groep">
                <label className="formulier-label">Naam *</label>
                <input
                  type="text"
                  className="formulier-input"
                  value={formulier.naam}
                  onChange={e => updateFormulier('naam', e.target.value)}
                  placeholder="bijv. Trostomaat"
                />
              </div>

              <div className="formulier-rij">
                <div className="formulier-groep">
                  <label className="formulier-label">Latijnse naam</label>
                  <input
                    type="text"
                    className="formulier-input"
                    value={formulier.latijnse_naam}
                    onChange={e => updateFormulier('latijnse_naam', e.target.value)}
                  />
                </div>
                <div className="formulier-groep">
                  <label className="formulier-label">Familie</label>
                  <input
                    type="text"
                    className="formulier-input"
                    value={formulier.familie}
                    onChange={e => updateFormulier('familie', e.target.value)}
                  />
                </div>
              </div>

              <div className="formulier-rij">
                <div className="formulier-groep">
                  <label className="formulier-label">Type</label>
                  <select className="formulier-select" value={formulier.type} onChange={e => updateFormulier('type', e.target.value)}>
                    {TYPE_OPTIES.map(o => <option key={o}>{o}</option>)}
                  </select>
                </div>
                <div className="formulier-groep">
                  <label className="formulier-label">Status</label>
                  <select className="formulier-select" value={formulier.status} onChange={e => updateFormulier('status', e.target.value)}>
                    {STATUS_OPTIES.map(o => <option key={o}>{o}</option>)}
                  </select>
                </div>
              </div>

              <div className="formulier-rij">
                <div className="formulier-groep">
                  <label className="formulier-label">Zonlicht</label>
                  <select className="formulier-select" value={formulier.zonlicht} onChange={e => updateFormulier('zonlicht', e.target.value)}>
                    {ZONLICHT_OPTIES.map(o => <option key={o}>{o}</option>)}
                  </select>
                </div>
                <div className="formulier-groep">
                  <label className="formulier-label">Bewatering</label>
                  <select className="formulier-select" value={formulier.bewatering_frequentie} onChange={e => updateFormulier('bewatering_frequentie', e.target.value)}>
                    {BEWATERING_OPTIES.map(o => <option key={o}>{o}</option>)}
                  </select>
                </div>
              </div>

              <div className="stap-knoppen">
                <button onClick={() => setStap(0)} className="knop knop-ghost">← Terug</button>
                <button onClick={() => setStap(2)} className="knop knop-primair" disabled={!formulier.naam.trim()}>
                  Verder →
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* STAP 2: Extra details */}
      {stap === 2 && (
        <div className="kaart stap-kaart">
          <div className="kaart-header">
            <span className="kaart-titel">📝 Locatie & details</span>
          </div>
          <div className="kaart-inhoud">
            <div className="formulier-rij">
              <div className="formulier-groep">
                <label className="formulier-label">Locatie in tuin</label>
                <input
                  type="text"
                  className="formulier-input"
                  value={formulier.locatie}
                  onChange={e => updateFormulier('locatie', e.target.value)}
                  placeholder="bijv. Achtertuin, moestuin bed 2"
                />
              </div>
              <div className="formulier-groep">
                <label className="formulier-label">Geplant op</label>
                <input
                  type="date"
                  className="formulier-input"
                  value={formulier.geplant_op}
                  onChange={e => updateFormulier('geplant_op', e.target.value)}
                />
              </div>
            </div>

            <div className="formulier-groep">
              <label className="formulier-label">Grondsoort</label>
              <input
                type="text"
                className="formulier-input"
                value={formulier.grond_type}
                onChange={e => updateFormulier('grond_type', e.target.value)}
                placeholder="bijv. Humusrijke, licht zure grond"
              />
            </div>

            <div className="formulier-groep">
              <label className="formulier-label">Notities</label>
              <textarea
                className="formulier-textarea"
                value={formulier.notities}
                onChange={e => updateFormulier('notities', e.target.value)}
                placeholder="Extra opmerkingen, bijzonderheden..."
                rows={4}
              />
            </div>

            {formulier.zorg_tips.length > 0 && (
              <div className="zorg-tips-sectie">
                <strong>🌿 AI zorgtips (worden opgeslagen in Notion)</strong>
                <ul>
                  {formulier.zorg_tips.map((tip, i) => <li key={i}>{tip}</li>)}
                </ul>
              </div>
            )}

            <div className="stap-knoppen">
              <button onClick={() => setStap(1)} className="knop knop-ghost">← Terug</button>
              <button onClick={() => setStap(3)} className="knop knop-primair">
                Overzicht →
              </button>
            </div>
          </div>
        </div>
      )}

      {/* STAP 3: Bevestig & opslaan */}
      {stap === 3 && (
        <div className="kaart stap-kaart">
          <div className="kaart-header">
            <span className="kaart-titel">✅ Overzicht & opslaan</span>
          </div>
          <div className="kaart-inhoud bevestig-overzicht">
            {preview && <img src={preview} alt="Plant" className="bevestig-foto" />}

            <div className="overzicht-grid">
              <div className="overzicht-item">
                <span className="overzicht-label">Naam</span>
                <span className="overzicht-waarde">{formulier.naam}</span>
              </div>
              {formulier.latijnse_naam && (
                <div className="overzicht-item">
                  <span className="overzicht-label">Latijns</span>
                  <span className="overzicht-waarde">{formulier.latijnse_naam}</span>
                </div>
              )}
              <div className="overzicht-item">
                <span className="overzicht-label">Type</span>
                <span className="overzicht-waarde">{formulier.type}</span>
              </div>
              <div className="overzicht-item">
                <span className="overzicht-label">Zonlicht</span>
                <span className="overzicht-waarde">{formulier.zonlicht}</span>
              </div>
              <div className="overzicht-item">
                <span className="overzicht-label">Bewatering</span>
                <span className="overzicht-waarde">{formulier.bewatering_frequentie}</span>
              </div>
              {formulier.locatie && (
                <div className="overzicht-item">
                  <span className="overzicht-label">Locatie</span>
                  <span className="overzicht-waarde">{formulier.locatie}</span>
                </div>
              )}
              <div className="overzicht-item">
                <span className="overzicht-label">Geplant op</span>
                <span className="overzicht-waarde">
                  {new Date(formulier.geplant_op).toLocaleDateString('nl-BE')}
                </span>
              </div>
            </div>

            <div className="stap-knoppen">
              <button onClick={() => setStap(2)} className="knop knop-ghost">← Aanpassen</button>
              <button
                onClick={slaOp}
                disabled={opslaan}
                className="knop knop-primair knop-groter"
              >
                {opslaan ? '⏳ Opslaan...' : '🌱 Toevoegen aan tuin'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
