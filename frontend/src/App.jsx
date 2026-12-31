import { useEffect, useState } from 'react';
import Footer from './components/Footer.jsx';
import Header from './components/Header.jsx';
import HomePage from './pages/HomePage.jsx';
import WorkspacePage from './pages/WorkspacePage.jsx';
import { fetchHealth } from './services/api.js';

export default function App() {
  const [currentPage, setCurrentPage] = useState('home');
  const [maxInputLength, setMaxInputLength] = useState(15000);

  useEffect(() => {
    let active = true;

    fetchHealth()
      .then((health) => {
        if (!active) return;
        if (health.maxInputLength) {
          setMaxInputLength(health.maxInputLength);
        }
      })
      .catch(() => {
        // Keep default client-side max length if health check fails; real errors show on submit.
      });

    return () => {
      active = false;
    };
  }, []);

  const handleNavigate = (page) => {
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="app-shell">
      <Header currentPage={currentPage} onNavigate={handleNavigate} />

      <main className="app-main">
        {currentPage === 'home' ? (
          <HomePage onStart={() => handleNavigate('workspace')} />
        ) : (
          <WorkspacePage maxInputLength={maxInputLength} />
        )}
      </main>

      <Footer />
    </div>
  );
}
