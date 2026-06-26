import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import './Inventaris.css';

const TYPE_ICOON = {
  Groente: '🥦', Fruit: '🍓', Kruiden: '🌿', Bloem: '🌸',
  Struik: '🌳', Boom: '🌲', Overig: '🌱'
};

const STATUS_KLASSE = {
  'Gezond': 'status-gezond', 'Aandacht nodig': 'status-aandacht',
  'Ziek': 'status-ziek', 'Geoogst': 'status-geoogst',
  'Gesnoeid': 'status-gesnoeid', 'Verwijderd': 'status-verwijderd'
};

export default function Inventaris() {
  const [planten, setPlanten] = useState([]);
  const [laden, setLaden] = useState(true);
  const [zoekterm, setZoekterm] = useState('');
  const [filterType, setFilterType] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [geselecteerd, setGeselecteerd] = useState(null);
  const [bewerken, setBewerken] = useState(false);
  const [bewerkData, setBewerkData] = useState({});

  useEffect(() => { laadPlanten(); }, []);

  async function laadPlanten() {
    setLaden(true);
    try {
      const res = await fetch('/api/planten');
      const data = await res.json();
      setPlanten(data.planten || []);
    } catch {
      toast.error('Kon planten niet laden');
    } finally {
      setLaden(false);
    }
  }

  async function statusUpdaten(plantId, nieuweStatus) {
    try {
      await fetch(`/api/planten/${plantId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nieuweStatus, laatste_actie: new Date().toISOString().split('T')[0] })
      });
      toast.success('Status bijgewerkt');
      laadPlanten();
    } catch {
      toast.error('Status update mislukt');
    }
  }

  async function plantVerwijderen(plantId, naam) {
    if (!window.confirm(`"${naam}" verwijderen uit je tuin?`)) return;
    try {
      await fetch(`/api/planten/${plantId}`, { method: 'DELETE' });
      toast.success(`${naam} verwijderd`);
      setGeselecteerd(null);
      laadPlanten();
    } catch {
      toast.error('Verwijderen mislukt');
    }
  }

  async function bewerkOpslaan() {
    try {
      await fetch(`/api/planten/${geselecteerd.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bewerkData)
      });
      toast.success('Plant bijgewerkt');
      setBewerken(false);
      laadPlanten();
    } catch {
      toast.error('Opslaan mislukt');
    }
  }

  const gefilterd = planten.filter(p => {
    const matchZoek = !zoekterm || 
      p.naam.toLowerCase().includes(zoekterm.toLowerCase()) ||
      p.latijnse_naam.toLowerCase().includes(zoekterm.toLowerCase()) ||
      p.locatie.toLowerCase().includes(zoekterm.toLowerCase());
    const matchType = !filterType || p.type === filterType;
    const matchStatus = !filterStatus || p.status === filterStatus;
    return matchZoek && matchType && matchStatus;
  });

  const types = [...new Set(planten.map(p => p.type).filter(Boolean))];
  const statussen = [...new Set(planten.map(p => p.status).filter(Boolean))];

  if (laden) return (
    <div className="laad-container">
      <div className="laad-spinner" />
      <p>Inventaris laden...</p>
    </div>
  );

  return (
    <div className="inventaris">
      <div className="pagina-header">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div>
            <h1 className="pagina-titel">Inventaris</h1>
            <p className="pagina-subtitel">{planten.length} planten in je tuin</p>
          </div>
          <Link to="/toevoegen" className="knop knop-primair">+ Plant toevoegen</Link>
        </div>
      </div>

      {/* Filters */}
      <div className="inventaris-filters">
        <input
          type="search"
          className="formulier-input zoek-input"
          placeholder="🔍 Zoek op naam, locatie..."
          value={zoekterm}
          onChange={e => setZoekterm(e.target.value)}
        />
        <select className="formulier-select filter-select" value={filterType} onChange={e => setFilterType(e.target.value)}>
          <option value="">Alle types</option>
          {types.map(t => <option key={t}>{t}</option>)}
        </select>
        <select className="formulier-select filter-select" value={filterStatus} onChange={e => setFilterStatus(e.target.value)}>
          <option value="">Alle statussen</option>
          {statussen.map(s => <option key={s}>{s}</option>)}
        </select>
      </div>

      {planten.length === 0 ? (
        <div className="leeg-state kaart">
          <div className="leeg-icoon">🌱</div>
          <h3>Nog geen planten</h3>
          <p>Voeg je eerste plant toe via foto upload of handmatig.</p>
          <Link to="/toevoegen" className="knop knop-primair">Plant toevoegen</Link>
        </div>
      ) : gefilterd.length === 0 ? (
        <div className="leeg-state kaart">
          <div className="leeg-icoon">🔍</div>
          <h3>Geen resultaten</h3>
          <p>Pas de filters aan of verwijder de zoekterm.</p>
        </div>
      ) : (
        <div className="inventaris-layout">
          {/* Plantenlijst */}
          <div className="planten-lijst">
            {gefilterd.map(plant => (
              <div
                key={plant.id}
                className={`plant-rij ${geselecteerd?.id === plant.id ? 'geselecteerd' : ''}`}
                onClick={() => { setGeselecteerd(plant); setBewerken(false); }}
              >
                <div className="plant-icoon">
                  {plant.foto_url ? (
                    <img src={plant.foto_url} alt={plant.naam} />
                  ) : (
                    <span>{TYPE_ICOON[plant.type] || '🌱'}</span>
                  )}
                </div>
                <div className="plant-info">
                  <strong className="plant-naam">{plant.naam}</strong>
                  {plant.latijnse_naam && <em className="plant-latijn">{plant.latijnse_naam}</em>}
                  <div className="plant-meta">
                    {plant.locatie && <span>📍 {plant.locatie}</span>}
                    {plant.bewatering_frequentie && <span>💧 {plant.bewatering_frequentie}</span>}
                  </div>
                </div>
                <div className="plant-status-col">
                  <span className={`status-label ${STATUS_KLASSE[plant.status] || ''}`}>
                    {plant.status}
                  </span>
                  <span className="plant-type-tag">{plant.type}</span>
                </div>
              </div>
            ))}
          </div>

          {/* Detail panel */}
          {geselecteerd && (
            <div className="plant-detail kaart">
              <div className="kaart-header">
                <span className="kaart-titel">
                  {TYPE_ICOON[geselecteerd.type]} {geselecteerd.naam}
                </span>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button onClick={() => { setBewerken(true); setBewerkData({ ...geselecteerd }); }} className="knop knop-secundair knop-klein">
                    ✏️ Bewerken
                  </button>
                  <button onClick={() => setGeselecteerd(null)} className="knop knop-ghost knop-klein">✕</button>
                </div>
              </div>

              {!bewerken ? (
                <div className="plant-detail-inhoud">
                  <div className={`status-label ${STATUS_KLASSE[geselecteerd.status] || ''}`} style={{ marginBottom: '16px', display: 'inline-flex' }}>
                    {geselecteerd.status}
                  </div>

                  <div className="detail-grid">
                    {geselecteerd.latijnse_naam && (
                      <div className="detail-item">
                        <span className="detail-label">Latijnse naam</span>
                        <em>{geselecteerd.latijnse_naam}</em>
                      </div>
                    )}
                    {geselecteerd.familie && (
                      <div className="detail-item">
                        <span className="detail-label">Familie</span>
                        <span>{geselecteerd.familie}</span>
                      </div>
                    )}
                    {geselecteerd.locatie && (
                      <div className="detail-item">
                        <span className="detail-label">Locatie</span>
                        <span>{geselecteerd.locatie}</span>
                      </div>
                    )}
                    {geselecteerd.zonlicht && (
                      <div className="detail-item">
                        <span className="detail-label">Zonlicht</span>
                        <span>{geselecteerd.zonlicht}</span>
                      </div>
                    )}
                    {geselecteerd.bewatering_frequentie && (
                      <div className="detail-item">
                        <span className="detail-label">Bewatering</span>
                        <span>{geselecteerd.bewatering_frequentie}</span>
                      </div>
                    )}
                    {geselecteerd.grond_type && (
                      <div className="detail-item">
                        <span className="detail-label">Grond</span>
                        <span>{geselecteerd.grond_type}</span>
                      </div>
                    )}
                    {geselecteerd.geplant_op && (
                      <div className="detail-item">
                        <span className="detail-label">Geplant op</span>
                        <span>{new Date(geselecteerd.geplant_op).toLocaleDateString('nl-BE')}</span>
                      </div>
                    )}
                  </div>

                  {geselecteerd.notities && (
                    <div className="detail-notities">
                      <span className="detail-label">Notities</span>
                      <p>{geselecteerd.notities}</p>
                    </div>
                  )}

                  <div className="detail-snelle-acties">
                    <span className="detail-label">Snelle status update</span>
                    <div className="snelle-status-knoppen">
                      {['Gezond', 'Aandacht nodig', 'Geoogst', 'Gesnoeid'].map(s => (
                        <button
                          key={s}
                          onClick={() => statusUpdaten(geselecteerd.id, s)}
                          className={`knop knop-klein knop-ghost ${geselecteerd.status === s ? 'actief-status' : ''}`}
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    onClick={() => plantVerwijderen(geselecteerd.id, geselecteerd.naam)}
                    className="knop knop-gevaar knop-klein"
                    style={{ marginTop: '16px' }}
                  >
                    🗑 Verwijderen
                  </button>
                </div>
              ) : (
                <div className="kaart-inhoud">
                  <div className="formulier-groep">
                    <label className="formulier-label">Naam</label>
                    <input className="formulier-input" value={bewerkData.naam || ''} onChange={e => setBewerkData(p => ({ ...p, naam: e.target.value }))} />
                  </div>
                  <div className="formulier-groep">
                    <label className="formulier-label">Locatie</label>
                    <input className="formulier-input" value={bewerkData.locatie || ''} onChange={e => setBewerkData(p => ({ ...p, locatie: e.target.value }))} />
                  </div>
                  <div className="formulier-groep">
                    <label className="formulier-label">Status</label>
                    <select className="formulier-select" value={bewerkData.status || ''} onChange={e => setBewerkData(p => ({ ...p, status: e.target.value }))}>
                      {['Gezond', 'Aandacht nodig', 'Ziek', 'Gesnoeid', 'Geoogst'].map(s => <option key={s}>{s}</option>)}
                    </select>
                  </div>
                  <div className="formulier-groep">
                    <label className="formulier-label">Notities</label>
                    <textarea className="formulier-textarea" value={bewerkData.notities || ''} onChange={e => setBewerkData(p => ({ ...p, notities: e.target.value }))} />
                  </div>
                  <div className="stap-knoppen">
                    <button onClick={() => setBewerken(false)} className="knop knop-ghost">Annuleren</button>
                    <button onClick={bewerkOpslaan} className="knop knop-primair">Opslaan</button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
