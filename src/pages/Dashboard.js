import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import './Dashboard.css';

const MAANDEN = ['Januari','Februari','Maart','April','Mei','Juni','Juli','Augustus','September','Oktober','November','December'];
const SEIZOENEN = ['Winter','Winter','Lente','Lente','Lente','Zomer','Zomer','Zomer','Herfst','Herfst','Herfst','Winter'];
const SEIZOEN_ICOON = { Lente: '🌸', Zomer: '☀️', Herfst: '🍂', Winter: '❄️' };

export default function Dashboard() {
  const [planten, setPlanten] = useState([]);
  const [acties, setActies] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [laden, setLaden] = useState(true);
  const [genererenActies, setGenererenActies] = useState(false);
  const [genererenAlerts, setGenererenAlerts] = useState(false);

  const nu = new Date();
  const huidigeSeizoen = SEIZOENEN[nu.getMonth()];
  const huidigeMaand = MAANDEN[nu.getMonth()];

  useEffect(() => {
    laadAlles();
  }, []);

  async function laadAlles() {
    setLaden(true);
    try {
      const [plantenRes, actiesRes, alertsRes] = await Promise.all([
        fetch('/api/planten'),
        fetch(`/api/acties?maand=${huidigeMaand}&status=Gepland`),
        fetch('/api/alerts?ongelezen=true')
      ]);
      const [plantenData, actiesData, alertsData] = await Promise.all([
        plantenRes.json(), actiesRes.json(), alertsRes.json()
      ]);
      setPlanten(plantenData.planten || []);
      setActies((actiesData.acties || []).slice(0, 5));
      setAlerts((alertsData.alerts || []).slice(0, 4));
    } catch {
      toast.error('Kon data niet laden');
    } finally {
      setLaden(false);
    }
  }

  async function genereerActies() {
    setGenererenActies(true);
    try {
      const res = await fetch('/api/acties/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ maand: huidigeMaand })
      });
      const data = await res.json();
      toast.success(`${data.count} acties gegenereerd voor ${huidigeMaand}!`);
      laadAlles();
    } catch {
      toast.error('Fout bij genereren van acties');
    } finally {
      setGenererenActies(false);
    }
  }

  async function genereerAlerts() {
    setGenererenAlerts(true);
    try {
      const res = await fetch('/api/alerts/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ locatie: 'Erpe-Mere,BE' })
      });
      const data = await res.json();
      toast.success(`${data.count} alerts gegenereerd!`);
      laadAlles();
    } catch {
      toast.error('Fout bij genereren van alerts');
    } finally {
      setGenererenAlerts(false);
    }
  }

  const statusTelling = planten.reduce((acc, p) => {
    acc[p.status] = (acc[p.status] || 0) + 1;
    return acc;
  }, {});

  const typeTelling = planten.reduce((acc, p) => {
    acc[p.type] = (acc[p.type] || 0) + 1;
    return acc;
  }, {});

  if (laden) {
    return (
      <div className="laad-container">
        <div className="laad-spinner" />
        <p>Tuin laden...</p>
      </div>
    );
  }

  return (
    <div className="dashboard">
      <div className="dashboard-hero">
        <div className="hero-tekst">
          <div className="seizoen-badge">
            {SEIZOEN_ICOON[huidigeSeizoen]} {huidigeSeizoen} · {huidigeMaand}
          </div>
          <h1 className="pagina-titel">Jouw Tuin</h1>
          <p className="pagina-subtitel">
            {planten.length} planten · {alerts.length} ongelezen alerts · {acties.length} geplande acties
          </p>
        </div>
        <div className="hero-acties">
          <Link to="/toevoegen" className="knop knop-primair knop-groter">
            🌱 Plant toevoegen
          </Link>
          <button
            onClick={genereerActies}
            disabled={genererenActies || planten.length === 0}
            className="knop knop-secundair"
          >
            {genererenActies ? '⏳ Bezig...' : '📅 Acties genereren'}
          </button>
          <button
            onClick={genereerAlerts}
            disabled={genererenAlerts || planten.length === 0}
            className="knop knop-secundair"
          >
            {genererenAlerts ? '⏳ Bezig...' : '🔔 Alerts checken'}
          </button>
        </div>
      </div>

      {planten.length === 0 ? (
        <div className="leeg-state kaart">
          <div className="leeg-icoon">🌱</div>
          <h3>Begin je tuindatabase</h3>
          <p>Voeg je eerste plant toe via foto upload of handmatig, en bouw je persoonlijke tuin inventaris op.</p>
          <Link to="/toevoegen" className="knop knop-primair">Plant toevoegen</Link>
        </div>
      ) : (
        <>
          {/* Stats rij */}
          <div className="raster-4 stats-rij">
            <div className="stat-kaart">
              <div className="stat-nummer">{planten.length}</div>
              <div className="stat-label">Totaal planten</div>
            </div>
            <div className="stat-kaart stat-groen">
              <div className="stat-nummer">{statusTelling['Gezond'] || 0}</div>
              <div className="stat-label">Gezond</div>
            </div>
            <div className="stat-kaart stat-oranje">
              <div className="stat-nummer">{statusTelling['Aandacht nodig'] || 0}</div>
              <div className="stat-label">Aandacht nodig</div>
            </div>
            <div className="stat-kaart stat-rood">
              <div className="stat-nummer">{alerts.length}</div>
              <div className="stat-label">Ongelezen alerts</div>
            </div>
          </div>

          <div className="dashboard-rij">
            {/* Alerts kolom */}
            <div className="kaart">
              <div className="kaart-header">
                <span className="kaart-titel">🔔 Actieve Alerts</span>
                <Link to="/alerts" className="knop knop-ghost knop-klein">Alle alerts</Link>
              </div>
              <div className="kaart-inhoud">
                {alerts.length === 0 ? (
                  <p className="geen-items">Geen openstaande alerts</p>
                ) : (
                  <ul className="alert-lijst">
                    {alerts.map(alert => (
                      <li key={alert.id} className={`alert-item ernst-${alert.ernst.toLowerCase()}`}>
                        <span className="alert-ernst">{alert.ernst}</span>
                        <div>
                          <strong>{alert.titel}</strong>
                          {alert.plant_betrokken && (
                            <span className="alert-plant"> · {alert.plant_betrokken}</span>
                          )}
                          <p className="alert-bericht">{alert.bericht}</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            {/* Acties kolom */}
            <div className="kaart">
              <div className="kaart-header">
                <span className="kaart-titel">📋 Te doen deze maand</span>
                <Link to="/kalender" className="knop knop-ghost knop-klein">Kalender</Link>
              </div>
              <div className="kaart-inhoud">
                {acties.length === 0 ? (
                  <div>
                    <p className="geen-items">Nog geen acties voor {huidigeMaand}</p>
                    <button
                      onClick={genereerActies}
                      disabled={genererenActies}
                      className="knop knop-secundair knop-klein"
                      style={{ marginTop: '12px' }}
                    >
                      {genererenActies ? 'Bezig...' : 'AI acties genereren'}
                    </button>
                  </div>
                ) : (
                  <ul className="actie-lijst">
                    {acties.map(actie => (
                      <li key={actie.id} className="actie-item">
                        <span className={`prioriteit-dot prioriteit-${actie.prioriteit.toLowerCase()}`} />
                        <div>
                          <strong>{actie.actie}</strong>
                          <span className="actie-plant"> · {actie.plant_naam}</span>
                          {actie.datum_gepland && (
                            <span className="actie-datum">
                              {new Date(actie.datum_gepland).toLocaleDateString('nl-BE', { day: 'numeric', month: 'short' })}
                            </span>
                          )}
                        </div>
                        <span className="type-tag">{actie.type_actie}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>

          {/* Recente planten */}
          <div className="kaart">
            <div className="kaart-header">
              <span className="kaart-titel">🌿 Recentste planten</span>
              <Link to="/inventaris" className="knop knop-ghost knop-klein">Volledige inventaris</Link>
            </div>
            <div className="planten-preview-rij">
              {planten.slice(0, 6).map(plant => (
                <div key={plant.id} className="plant-preview-kaart">
                  {plant.foto_url ? (
                    <img src={plant.foto_url} alt={plant.naam} className="plant-preview-foto" />
                  ) : (
                    <div className="plant-preview-placeholder">
                      {plant.type === 'Groente' ? '🥦' : plant.type === 'Fruit' ? '🍓' : plant.type === 'Kruiden' ? '🌿' : plant.type === 'Bloem' ? '🌸' : '🌱'}
                    </div>
                  )}
                  <div className="plant-preview-info">
                    <strong>{plant.naam}</strong>
                    <span>{plant.type}</span>
                    <span className={`status-label status-${plant.status.toLowerCase().replace(' ', '-').replace('ë', 'e')}`}>
                      {plant.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
