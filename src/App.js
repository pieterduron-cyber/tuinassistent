import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, NavLink } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import Dashboard from './pages/Dashboard';
import PlantToevoegen from './pages/PlantToevoegen';
import Inventaris from './pages/Inventaris';
import Kalender from './pages/Kalender';
import AlertsPage from './pages/AlertsPage';
import './App.css';

export default function App() {
  const [ongelezen, setOngelezen] = useState(0);

  useEffect(() => {
    fetch('/api/alerts?ongelezen=true')
      .then(r => r.json())
      .then(d => setOngelezen(d.ongelezen || 0))
      .catch(() => {});
  }, []);

  return (
    <Router>
      <div className="app">
        <header className="app-header">
          <div className="header-inner">
            <div className="logo">
              <span className="logo-icon">🌿</span>
              <span className="logo-text">TuinAssistent</span>
            </div>
            <nav className="main-nav">
              <NavLink to="/" end className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>
                Dashboard
              </NavLink>
              <NavLink to="/toevoegen" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>
                + Plant
              </NavLink>
              <NavLink to="/inventaris" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>
                Inventaris
              </NavLink>
              <NavLink to="/kalender" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>
                Kalender
              </NavLink>
              <NavLink to="/alerts" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>
                Alerts
                {ongelezen > 0 && <span className="badge">{ongelezen}</span>}
              </NavLink>
            </nav>
          </div>
        </header>

        <main className="app-main">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/toevoegen" element={<PlantToevoegen />} />
            <Route path="/inventaris" element={<Inventaris />} />
            <Route path="/kalender" element={<Kalender />} />
            <Route path="/alerts" element={<AlertsPage onAlertChange={setOngelezen} />} />
          </Routes>
        </main>

        <Toaster
          position="bottom-right"
          toastOptions={{
            style: {
              background: '#1a2e1a',
              color: '#e8f5e9',
              border: '1px solid #2d5a27',
              borderRadius: '8px',
              fontFamily: 'Inter, sans-serif'
            }
          }}
        />
      </div>
    </Router>
  );
}
