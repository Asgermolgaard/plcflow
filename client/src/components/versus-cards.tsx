import styled from 'styled-components';
import { X, Check, AlertTriangle } from 'lucide-react';
import { StyledNavButton } from './styled-nav-button';

const manualItems = [
  "Manual coding is slow & error-prone",
  "Vendor formats are incompatible",
  "Legacy code is difficult to update",
  "Outdated, expensive software",
  "Severe talent bottlenecks"
];

const aiItems = [
  "Instant code generation",
  "Seamless cross-vendor translation",
  "Automated legacy modernization",
  "Modern, cost-effective tools",
  "Faster & cheaper delivery"
];

export function VersusCards() {
  return (
    <Wrapper>
      <div className="versus-section">
        <div className="background-effects">
          <div className="grid-pattern" />
          <div className="radial-glow" />
          <div className="gradient-overlay" />
        </div>
        
        <div className="content-container" data-testid="versus-cards">
          <div className="cards-grid">
            <div className="card-wrapper card-wrapper--left">
              <div className="card card--manual">
                <div className="card__header">
                  <h3 className="card__title card__title--manual">without plcflow</h3>
                  <p className="card__subtitle">High cost & slow speed.</p>
                </div>
                
                <div className="card__divider" />
                
                <ul className="card__list">
                  {manualItems.map((item, i) => (
                    <li key={i} className="card__item">
                      <span className="card__icon card__icon--error">
                        <X className="icon" />
                      </span>
                      <span className="card__text">{item}</span>
                    </li>
                  ))}
                </ul>
                
                <div className="card__footer">
                  <span className="outcome-pill outcome-pill--danger">
                    <AlertTriangle className="pill-icon" />
                    Outcome: High Risk
                  </span>
                </div>
              </div>
            </div>

            <div className="vs-badge">
              <span>VS</span>
            </div>

            <div className="card-wrapper card-wrapper--right">
              <div className="card card--ai">
                <div className="card__header">
                  <h3 className="card__title card__title--ai">with plcflow</h3>
                  <p className="card__subtitle">High speed & low cost.</p>
                </div>
                
                <div className="card__divider" />
                
                <ul className="card__list">
                  {aiItems.map((item, i) => (
                    <li key={i} className="card__item">
                      <span className="card__icon card__icon--success">
                        <Check className="icon" />
                      </span>
                      <span className="card__text">{item}</span>
                    </li>
                  ))}
                </ul>
                
                <div className="card__footer">
                  <StyledNavButton href="/subscribe" data-testid="link-versus-subscribe" className="cta-button">
                    Get Started
                  </StyledNavButton>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Wrapper>
  );
}

const Wrapper = styled.div`
  --navy-dark: hsl(222, 47%, 7%);
  --navy-mid: hsl(222, 35%, 12%);
  --cyan-primary: hsl(189, 100%, 50%);
  --cyan-light: hsl(189, 100%, 70%);
  --cyan-glow: hsla(189, 100%, 50%, 0.4);
  --red-primary: hsl(0, 72%, 50%);
  --red-light: hsl(0, 85%, 65%);
  --red-glow: hsla(0, 72%, 50%, 0.3);
  --text-primary: hsl(0, 0%, 98%);
  --text-secondary: hsl(220, 15%, 75%);
  --border-subtle: hsla(220, 20%, 30%, 0.5);
  
  font-family: 'Inter', system-ui, -apple-system, sans-serif;

  .versus-section {
    position: relative;
    width: 100%;
    padding: 4rem 1.5rem;
  }

  .background-effects {
    position: absolute;
    inset: 0;
    overflow: hidden;
    pointer-events: none;
  }

  .grid-pattern {
    position: absolute;
    inset: 0;
    background-image: 
      linear-gradient(hsla(220, 30%, 25%, 0.08) 1px, transparent 1px),
      linear-gradient(90deg, hsla(220, 30%, 25%, 0.08) 1px, transparent 1px);
    background-size: 40px 40px;
  }

  .radial-glow {
    position: absolute;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    width: 120%;
    height: 120%;
    background: radial-gradient(
      ellipse at center,
      hsla(210, 80%, 35%, 0.12) 0%,
      hsla(220, 60%, 20%, 0.05) 40%,
      transparent 70%
    );
  }

  .gradient-overlay {
    position: absolute;
    inset: 0;
    background: linear-gradient(
      180deg,
      transparent 0%,
      hsla(222, 47%, 5%, 0.3) 100%
    );
  }

  .content-container {
    position: relative;
    max-width: 1150px;
    margin: 0 auto;
  }

  .cards-grid {
    display: grid;
    grid-template-columns: 1fr;
    gap: 2rem;
    align-items: stretch;
    position: relative;
    
    @media (min-width: 900px) {
      grid-template-columns: 1fr auto 1fr;
      gap: 1.5rem;
    }
  }

  .card-wrapper {
    display: flex;
    justify-content: center;
  }

  .card-wrapper--left {
    @media (min-width: 900px) {
      justify-content: flex-end;
    }
  }

  .card-wrapper--right {
    @media (min-width: 900px) {
      justify-content: flex-start;
    }
  }

  .card {
    width: 100%;
    max-width: 420px;
    min-height: 480px;
    padding: 2rem 2rem 2rem;
    border-radius: 1.25rem;
    background: var(--navy-mid);
    border: 1px solid var(--border-subtle);
    display: flex;
    flex-direction: column;
    transition: transform 0.3s ease, box-shadow 0.3s ease;
    position: relative;
  }

  .card:hover {
    transform: translateY(-4px) scale(1.01);
  }

  .card--manual {
    background: linear-gradient(
      145deg,
      hsla(222, 35%, 14%, 1) 0%,
      hsla(0, 20%, 12%, 0.9) 100%
    );
    border-color: hsla(0, 50%, 30%, 0.4);
  }

  .card--manual:hover {
    box-shadow: 
      0 20px 40px hsla(0, 0%, 0%, 0.3),
      0 0 30px var(--red-glow);
  }

  .card--ai {
    background: linear-gradient(
      145deg,
      hsla(200, 35%, 14%, 1) 0%,
      hsla(189, 30%, 12%, 0.9) 100%
    );
    border-color: hsla(189, 80%, 40%, 0.4);
    box-shadow: 
      0 0 40px hsla(189, 100%, 50%, 0.1),
      inset 0 1px 0 hsla(189, 100%, 70%, 0.1);
  }

  .card--ai:hover {
    box-shadow: 
      0 20px 40px hsla(0, 0%, 0%, 0.3),
      0 0 50px var(--cyan-glow),
      inset 0 1px 0 hsla(189, 100%, 70%, 0.15);
  }

  .card__header {
    margin-bottom: 0.5rem;
  }

  .card__title {
    font-size: 1.5rem;
    font-weight: 700;
    margin: 0 0 0.375rem 0;
    letter-spacing: -0.02em;
  }

  .card__title--manual {
    color: var(--red-light);
  }

  .card__title--ai {
    color: var(--cyan-light);
  }

  .card__subtitle {
    font-size: 1rem;
    color: var(--text-secondary);
    margin: 0;
    line-height: 1.5;
  }

  .card__divider {
    height: 1px;
    background: linear-gradient(
      90deg,
      transparent 0%,
      var(--border-subtle) 20%,
      var(--border-subtle) 80%,
      transparent 100%
    );
    margin: 1rem 0 1.25rem;
  }

  .card__list {
    list-style: none;
    padding: 0;
    margin: 0;
    display: flex;
    flex-direction: column;
    gap: 1rem;
    flex: 1;
  }

  .card__item {
    display: flex;
    align-items: flex-start;
    gap: 0.875rem;
  }

  .card__icon {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 1.625rem;
    height: 1.625rem;
    border-radius: 50%;
    flex-shrink: 0;
    margin-top: 0.1rem;
  }

  .card__icon .icon {
    width: 0.875rem;
    height: 0.875rem;
    stroke-width: 2.5;
  }

  .card__icon--error {
    background: hsla(0, 70%, 45%, 0.2);
    color: var(--red-light);
    border: 1px solid hsla(0, 70%, 50%, 0.3);
  }

  .card__icon--success {
    background: hsla(189, 80%, 40%, 0.2);
    color: var(--cyan-light);
    border: 1px solid hsla(189, 80%, 50%, 0.3);
  }

  .card__text {
    font-size: 1rem;
    line-height: 1.6;
    color: var(--text-secondary);
  }

  .card__footer {
    margin-top: auto;
    padding-top: 1.5rem;
  }

  .outcome-pill {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.5rem 1rem;
    border-radius: 2rem;
    font-size: 0.875rem;
    font-weight: 600;
  }

  .outcome-pill--danger {
    background: hsla(0, 70%, 45%, 0.15);
    color: var(--red-light);
    border: 1px solid hsla(0, 70%, 50%, 0.25);
  }

  .outcome-pill .pill-icon {
    width: 0.875rem;
    height: 0.875rem;
  }

  .card__footer .cta-button {
    width: 100%;
  }

  .card__footer > div {
    width: 100%;
  }

  .card__footer button {
    width: 100%;
    min-height: 48px;
    font-size: 1rem;
    font-weight: 600;
    border-radius: 0.625rem;
    background: linear-gradient(
      135deg,
      hsl(210, 100%, 50%) 0%,
      hsl(189, 100%, 45%) 100%
    );
    border: none;
    color: white;
    cursor: pointer;
    transition: transform 0.2s ease, box-shadow 0.2s ease;
    box-shadow: 0 4px 15px hsla(200, 100%, 50%, 0.3);
  }

  .card__footer button:hover {
    transform: translateY(-2px);
    box-shadow: 0 6px 25px hsla(200, 100%, 50%, 0.4);
  }

  .card__footer button:focus-visible {
    outline: 2px solid var(--cyan-primary);
    outline-offset: 2px;
  }

  .card__footer button:active {
    transform: translateY(0);
  }

  .vs-badge {
    display: none;
    
    @media (min-width: 900px) {
      display: flex;
      align-items: center;
      justify-content: center;
      align-self: center;
      width: 3.5rem;
      height: 3.5rem;
      border-radius: 50%;
      background: linear-gradient(145deg, hsl(222, 35%, 18%), hsl(222, 35%, 12%));
      border: 2px solid hsl(210, 100%, 50%);
      font-weight: 800;
      font-size: 0.9rem;
      color: hsl(210, 100%, 70%);
      letter-spacing: 0.05em;
      box-shadow: 
        0 0 20px hsla(210, 100%, 50%, 0.4),
        0 0 40px hsla(210, 100%, 50%, 0.2),
        inset 0 1px 0 hsla(210, 100%, 70%, 0.2);
      z-index: 10;
      position: relative;
    }
  }

  @media (max-width: 899px) {
    .cards-grid::before {
      content: 'VS';
      display: flex;
      align-items: center;
      justify-content: center;
      width: 3rem;
      height: 3rem;
      border-radius: 50%;
      background: linear-gradient(145deg, hsl(222, 35%, 18%), hsl(222, 35%, 12%));
      border: 2px solid hsl(210, 100%, 50%);
      font-weight: 800;
      font-size: 0.8rem;
      color: hsl(210, 100%, 70%);
      margin: 0 auto;
      box-shadow: 
        0 0 15px hsla(210, 100%, 50%, 0.4),
        0 0 30px hsla(210, 100%, 50%, 0.2);
      order: 1;
    }
    
    .card-wrapper--left {
      order: 0;
    }
    
    .card-wrapper--right {
      order: 2;
    }
  }
`;
