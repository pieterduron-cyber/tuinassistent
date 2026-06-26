import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import './Kalender.css';

const MAANDEN = ['Jan','Feb','Mrt','Apr','Mei','Jun','Jul','Aug','Sep','Okt','Nov','Dec'];
const MAANDEN_LANG = ['Januari','Februari','Maart','April','Mei','Juni','Juli','Augustus','September','Oktober','November','December'];
const SEIZOENEN = ['Winter','Winter','Lente','Lente','Lente','Zomer','Zomer','Zomer','Herfst','Herfst','Herfst','Winter'];

const SEIZOEN_KLEUR = { Lente: '#6aab78', Zomer: '#f4c842', Herfst: '#e8913a', Winter: '#7eb8d4' };
const TYPE_KLEUR = {
  Zaaien: '#a8d5b5', Planten: '#6aab78', Bewateren: '#7eb8d4', Bemesten: '#b5956a',
  Snoeien: '#e8913a', Oogsten: '#f4c842', Beschermen: '#e88080', Verspenen: '#c4a8d5',
  Overwinteren: '#8ca8c4'
};

export default function Kalender() {
  const [acties, setActies] = useState([]);
  const [laden, setLaden] = useState(true);
  const [actieveMaand, setActieveMaand] = useState(new Date().getMonth());
  const [filterStatus, setFilterStatus] = useState('');
  const [genererenMaand, setGenererenMaand] = useState(false);

  useEffect(() => { laadActies(); }, [actieveMaand, filterStatus]);

  async function laadActies() {
    setLaden(true);
    try {
      const params = new URLSearchParams({ maand: MAANDEN_LANG[actieveMaand] });
      if (filterStatus) params.set('status', filterStatus);

      const res = await fetch(`/api/acties?${params}`);
      const data = await res.json();
      setActies(data.acties || []);
    } catch {
      toast.error('Kon acties niet laden');
    } finally {
      setLaden(false);
    }
  }

  async function genererenVoorMaand() {
    setGenererenMaand(true);
    try {
      const res = await fetch('/api/acties/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ maand: MAANDEN_LANG[actieveMaand] })
      });
      const data = await res.json();
      toast.success(data.message || 'Acties gegenereerd!');
      laadActies();
    } catch {
      toast.error('Genereren mislukt');
    } finally {
      setGenererenMaand(false);
    }
  }

  async function markeerGedaan(actieId) {
    try {
      await fetch(`/api/acties/${actieId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'Gedaan' })
      });
      toast.success('Actie als gedaan gemarkeerd ✓');
      laadActies();
    } catch {
      toast.error('Kon status niet bijwerken');
    }
  }

  const huidigSeizoen = SEIZOENEN[actieveMaand];
  const actiesPerPlant = acties.reduce((acc, a) => {
    const naam = a.plant_naam || 'Algemeen';
    if (!acc[naam]) acc[naam] = [];
    acc[naam].push(a);
    return acc;
  }, {});

  const gepland = acties.filter(a => a.status === 'Gepland').length;
  const gedaan = acties.filter(a => a.status === 'Gedaan').length;

  return (
    <div className="kalender">
      <div className="pagina-header">
        <h1 className="pagina-titel">Seizoenskalender</h1>
        <p className="pagina-subtitel">Tuin acties per maand, gegenereerd door AI op basis van jouw planten</p>
      </div>

      {/* Maanden navigatie */}
      <div className="maanden-nav kaart">
        {MAANDEN.map((m, i) => (
          <button
            key={m}
            onClick={() => setActieveMaand(i)}
            className={`maand-knop ${i === actieveMaand ? 'actief' : ''} seizoen-${SEIZOENEN[i].toLowerCase()}`}
          >
            <span className="maand-naam">{m}</span>
            <span className="maand-seizoen">{SEIZOENEN[i]}</span>
          </button>
        ))}
      </div>

      {/* Maand header */}
      <div className="maand-header">
        <div>
          <h2 className="maand-titel">
            <span
              className="seizoen-dot"
              style={{ background: SEIZOEN_KLEUR[huidigSeizoen] }}
            />
            {MAANDEN_LANG[actieveMaand]}
          </h2>
          <span className="maand-meta">
            {gepland} gepland · {gedaan} gedaan · {acties.length} totaal
          </span>
        </div>
        <div className="maand-acties">
          <select
            className="formulier-select"
            value={filterStatus}
            onChange={e => setFilterStatus(e.target.value)}
            style={{ width: 'auto' }}
          >
            <option value="">Alle statussen</option>
            <option value="Gepland">Gepland</option>
            <option value="Gedaan">Gedaan</option>
            <option value="Overgeslagen">Overgeslagen</option>
          </select>
          <button
            onClick={genererenVoorMaand}
            disabled={genererenMaand}
            className="knop knop-secundair"
          >
            {genererenMaand ? '⏳ Genereren...' : `🤖 AI acties voor ${MAANDEN[actieveMaand]}`}
          </button>
        </div>
      </div>

      {laden ? (
        <div className="laad-container">
          <div className="laad-spinner" />
          <p>Acties laden...</p>
        </div>
      ) : acties.length === 0 ? (
        <div className="leeg-state kaart">
          <div className="leeg-icoon">📅</div>
          <h3>Geen acties voor {MAANDEN_LANG[actieveMaand]}</h3>
          <p>Laat AI seizoensacties genereren op basis van de planten in je inventaris.</p>
          <button onClick={genererenVoorMaand} disabled={genererenMaand} className="knop knop-primair">
            {genererenMaand ? 'Genereren...' : 'AI acties genereren'}
          </button>
        </div>
      ) : (
        <div className="kalender-inhoud">
          {/* Voortgang balk */}
          <div className="voortgang-kaart kaart">
            <div className="voortgang-tekst">
              <span>{gedaan} van {acties.length} acties gedaan</span>
              <span>{Math.round((gedaan / acties.length) * 100)}%</span>
            </div>
            <div className="voortgang-balk">
              <div
                className="voortgang-vulling"
                style={{ width: `${(gedaan / acties.length) * 100}%` }}
              />
            </div>
          </div>

          {/* Acties per plant */}
          {Object.entries(actiesPerPlant).map(([plant, plantActies]) => (
            <div key={plant} className="plant-acties-sectie kaart">
              <div className="kaart-header">
                <span className="kaart-titel">🌿 {plant}</span>
                <span className="plant-acties-telling">
                  {plantActies.filter(a => a.status === 'Gedaan').length}/{plantActies.length}
                </span>
              </div>
              <div className="acties-tabel">
                {plantActies.map(actie => (
                  <div key={actie.id} className={`actie-tabel-rij status-${actie.status.toLowerCase().replace(' ', '-')}`}>
                    <div className="actie-type-badge" style={{ background: TYPE_KLEUR[actie.type_actie] || '#e0e0e0' }}>
                      {actie.type_actie}
                    </div>
                    <div className="actie-info">
                      <strong>{actie.actie}</strong>
                      {actie.notities && <p className="actie-notitie">{actie.notities}</p>}
                    </div>
                    <div className="actie-rechts">
                      <span className={`prioriteit-badge prioriteit-${actie.prioriteit?.toLowerCase()}`}>
                        {actie.prioriteit}
                      </span>
                      {actie.datum_gepland && (
                        <span className="actie-datum-klein">
                          {new Date(actie.datum_gepland).toLocaleDateString('nl-BE', { day: 'numeric', month: 'short' })}
                        </span>
                      )}
                      {actie.ai_aanbeveling && <span className="ai-tag">AI</span>}
                    </div>
                    {actie.status === 'Gepland' && (
                      <button onClick={() => markeerGedaan(actie.id)} className="gedaan-knop" title="Markeer als gedaan">
                        ✓
                      </button>
                    )}
                    {actie.status === 'Gedaan' && (
                      <span className="gedaan-vinkje" title={actie.datum_uitgevoerd ? `Gedaan op ${new Date(actie.datum_uitgevoerd).toLocaleDateString('nl-BE')}` : 'Gedaan'}>
                        ✓
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
