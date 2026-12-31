export default function Header({ currentPage, onNavigate }) {
  return (
    <header className="site-header">
      <div className="container header-inner">
        <button
          type="button"
          className="brand-mark"
          onClick={() => onNavigate('home')}
          aria-label="BRIEFREADY home"
        >
          <span className="brand-symbol" aria-hidden="true">
            BR
          </span>
          <span className="brand-name">BRIEFREADY</span>
        </button>

        <nav className="header-nav" aria-label="Primary navigation">
          <button
            type="button"
            className={`nav-link ${currentPage === 'home' ? 'is-active' : ''}`}
            onClick={() => onNavigate('home')}
          >
            Home
          </button>
          <button
            type="button"
            className={`nav-link ${currentPage === 'workspace' ? 'is-active' : ''}`}
            onClick={() => onNavigate('workspace')}
          >
            Workspace
          </button>
        </nav>
      </div>
    </header>
  );
}
