import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import './AlertsPage.css';

const ERNST_ICOON = { Kritiek: '🚨', Waarschuwing: '⚠️', Info: 'ℹ️' };
const TYPE_ICOON = {
  Vorst: '❄️', Droogte: '🌵', Plaag: '🐛', Ziekte: '🦠',
  Oogst: '🌾', Seizoen: '🍂', Bewatering: '💧', Bemesting: '🌱'
};

export default function AlertsPage({ onAlertChange }) {
  const [alerts, setAlerts] = useState([]);
  const [laden, setLaden] = useState(true);
  const [genereren, setGenereren] = useState(false);
  const [filterErnst, setFilterErnst] = useState('');
  const [toonAlleen, setToonAlleen] = useState('ongelezen');

  useEffect(() => { laadAlerts(); }, [toonAlleen]);

  async function laadAlerts() {
    setLaden(true);
    try {
      const params = toonAlleen === 'ongelezen' ? '?ongelezen=true' : '';
      const res = await fetch(`/api/alerts${params}`);
      const data = await res.json();
      setAlerts(data.alerts || []);
      if (onAlertChange) onAlertChange(data.ongelezen || 0);
    } catch {
      toast.error('Kon alerts niet laden');
    } finally {
      setLaden(false);
    }
  }

  async function genereerAlerts() {
    setGenereren(true);
    try {
      const res = await fetch('/api/alerts/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ locatie: 'Erpe-Mere,BE' })
      });
      const data = await res.json();
      toast.success(`${data.count} nieuwe alerts gegenereerd!`);
      laadAlerts();
    } catch {
      toast.error('Genereren mislukt');
    } finally {
      setGenereren(false);
    }
  }

  async function markeerGelezen(alertId) {
    try {
      await fetch(`/api/alerts/${alertId}/markeer`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ gelezen: true })
      });
      laadAlerts();
    } catch {
      toast.error('Kon alert niet bijwerken');
    }
  }

  async function markeerActieOndernomen(alertId) {
    try {
      await fetch(`/api/alerts/${alertId}/markeer`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ gelezen: true, actie_ondernomen: true })
      });
      toast.success('Alert afgehandeld ✓');
      laadAlerts();
    } catch {
      toast.error('Bijwerken mislukt');
    }
  }

  async function allesGelezen() {
    const ongelezenAlerts = alerts.filter(a => !a.gelezen);
    await Promise.all(ongelezenAlerts.map(a => markeerGelezen(a.id)));
    toast.success('Alle alerts als gelezen gemarkeerd');
  }

  const gefilterd = alerts.filter(a => !filterErnst || a.ernst === filterErnst);
  const ongelezen = alerts.filter(a => !a.gelezen).length;
  const kritiek = alerts.filter(a => a.ernst === 'Kritiek' && !a.gelezen).length;

  return (
    <div className="alerts-pagina">
      <div className="pagina-header">
        <h1 className="pagina-titel">
          Alerts
          {ongelezen > 0 && <span className="pagina-badge">{ongelezen}</span>}
        </h1>
        <p className="pagina-subtitel">AI-gegenereerde waarschuwingen op basis van seizoen en weersverwachting</p>
      </div>

      {kritiek > 0 && (
        <div className="kritiek-banner">
          🚨 <strong>{kritiek} kritieke alert{kritiek > 1 ? 's' : ''}</strong> vereisen onmiddellijke aandacht
        </div>
      )}

      <div className="alerts-actiebalk">
        <div className="alerts-filters">
          <div className="tab-groep">
            <button
              className={`tab ${toonAlleen === 'ongelezen' ? 'actief' : ''}`}
              onClick={() => setToonAlleen('ongelezen')}
            >
              Ongelezen {ongelezen > 0 && `(${ongelezen})`}
            </button>
            <button
              className={`tab ${toonAlleen === 'alle' ? 'actief' : ''}`}
              onClick={() => setToonAlleen('alle')}
            >
              Alle alerts
            </button>
          </div>

          <select
            className="formulier-select"
            value={filterErnst}
            onChange={e => setFilterErnst(e.target.value)}
            style={{ width: 'auto' }}
          >
            <option value="">Alle ernstniveaus</option>
            <option value="Kritiek">Kritiek</option>
            <option value="Waarschuwing">Waarschuwing</option>
            <option value="Info">Info</option>
          </select>
        </div>

        <div className="alerts-knoppen">
          {ongelezen > 0 && (
            <button onClick={allesGelezen} className="knop knop-ghost knop-klein">
              Alles als gelezen
            </button>
          )}
          <button onClick={genereerAlerts} disabled={genereren} className="knop knop-primair">
            {genereren ? '⏳ Bezig...' : '🔍 Alerts genereren'}
          </button>
        </div>
      </div>

      {laden ? (
        <div className="laad-container">
          <div className="laad-spinner" />
          <p>Alerts laden...</p>
        </div>
      ) : gefilterd.length === 0 ? (
        <div className="leeg-state kaart">
          <div className="leeg-icoon">🌿</div>
          <h3>{toonAlleen === 'ongelezen' ? 'Geen ongelezen alerts' : 'Geen alerts'}</h3>
          <p>
            {toonAlleen === 'ongelezen'
              ? 'Goed bezig! Je tuin heeft geen openstaande meldingen.'
              : 'Genereer AI-alerts op basis van je planten en het huidige seizoen.'
            }
          </p>
          <button onClick={genereerAlerts} disabled={genereren} className="knop knop-primair">
            {genereren ? 'Genereren...' : 'Alerts genereren'}
          </button>
        </div>
      ) : (
        <div className="alerts-lijst">
          {gefilterd.map(alert => (
            <div
              key={alert.id}
              className={`alert-kaart kaart ernst-${alert.ernst.toLowerCase()} ${alert.gelezen ? 'gelezen' : ''} ${alert.actie_ondernomen ? 'afgehandeld' : ''}`}
            >
              <div className="alert-kaart-header">
                <div className="alert-kaart-links">
                  <span className="alert-type-icoon">
                    {TYPE_ICOON[alert.type] || '🔔'}
                  </span>
                  <div>
                    <div className="alert-kaart-titel-rij">
                      <span className={`ernst-label ernst-${alert.ernst.toLowerCase()}`}>
                        {ERNST_ICOON[alert.ernst]} {alert.ernst}
                      </span>
                      <span className="alert-type-naam">{alert.type}</span>
                      {!alert.gelezen && <span className="nieuw-dot" title="Ongelezen" />}
                    </div>
                    <h3 className="alert-kaart-titel">{alert.titel}</h3>
                    {alert.plant_betrokken && (
                      <span className="alert-plant-tag">🌿 {alert.plant_betrokken}</span>
                    )}
                  </div>
                </div>

                <div className="alert-kaart-status">
                  {alert.actie_ondernomen ? (
                    <span className="afgehandeld-badge">✓ Afgehandeld</span>
                  ) : (
                    <div className="alert-acties-knoppen">
                      {!alert.gelezen && (
                        <button
                          onClick={() => markeerGelezen(alert.id)}
                          className="knop knop-ghost knop-klein"
                        >
                          Gelezen
                        </button>
                      )}
                      <button
                        onClick={() => markeerActieOndernomen(alert.id)}
                        className="knop knop-secundair knop-klein"
                      >
                        ✓ Actie ondernomen
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <p className="alert-kaart-bericht">{alert.bericht}</p>

              {alert.datum_aangemaakt && (
                <span className="alert-datum">
                  {new Date(alert.datum_aangemaakt).toLocaleDateString('nl-BE', {
                    day: 'numeric', month: 'long', year: 'numeric'
                  })}
                </span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
