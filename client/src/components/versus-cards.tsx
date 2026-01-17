import styled from 'styled-components';
import { X, Check } from 'lucide-react';
import { StyledNavButton } from './styled-nav-button';

const manualItems = [
  "Manual coding is slow & hard",
  "Vendor formats are incompatible",
  "Legacy code is hard to update",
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
      <div className="versus-container" data-testid="versus-cards">
        <ManualCard className="manual-card">
          <div className="card">
            <div className="card_title__container">
              <span className="card_title">without plcflow</span>
              <p className="card_paragraph">High cost & slow speed.</p>
            </div>
            <hr className="line" />
            <ul className="card__list">
              {manualItems.map((item, i) => (
                <li key={i} className="card__list_item">
                  <span className="check">
                    <X className="check_icon" />
                  </span>
                  <span className="list_text">{item}</span>
                </li>
              ))}
            </ul>
            <div className="card__footer">Outcome: High Risk</div>
          </div>
        </ManualCard>

        <div className="vs-badge">
          <span>VS</span>
        </div>

        <AICard className="ai-card">
          <div className="card">
            <div className="card_title__container">
              <span className="card_title">with plcflow</span>
              <p className="card_paragraph">High speed & low cost.</p>
            </div>
            <hr className="line" />
            <ul className="card__list">
              {aiItems.map((item, i) => (
                <li key={i} className="card__list_item">
                  <span className="check">
                    <Check className="check_icon" />
                  </span>
                  <span className="list_text">{item}</span>
                </li>
              ))}
            </ul>
            <div className="card__footer card__footer--success">Outcome: Predictable Delivery</div>
            <div className="card__cta">
              <StyledNavButton href="/converter" data-testid="link-versus-cta">
                Try the Converter
              </StyledNavButton>
            </div>
          </div>
        </AICard>
      </div>
    </Wrapper>
  );
}

const Wrapper = styled.div`
  position: relative;
  padding: 2rem 0;

  .versus-container {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 1rem;
    position: relative;
    
    @media (min-width: 1024px) {
      flex-direction: row;
      justify-content: center;
      align-items: stretch;
      gap: 0;
    }
  }

  .vs-badge {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 3.5rem;
    height: 3.5rem;
    border-radius: 50%;
    background: linear-gradient(135deg, hsl(220, 25%, 12%) 0%, hsl(220, 20%, 8%) 100%);
    border: 2px solid hsl(200, 100%, 50%);
    font-weight: 800;
    font-size: 0.875rem;
    letter-spacing: 0.05em;
    color: hsl(200, 100%, 70%);
    flex-shrink: 0;
    z-index: 10;
    box-shadow: 
      0 0 20px hsla(200, 100%, 50%, 0.4),
      0 0 40px hsla(200, 100%, 50%, 0.2),
      inset 0 0 15px hsla(200, 100%, 50%, 0.1);
    animation: vs-pulse 3s ease-in-out infinite;
    
    @media (min-width: 1024px) {
      position: absolute;
      left: 50%;
      top: 50%;
      transform: translate(-50%, -50%);
    }
  }

  @keyframes vs-pulse {
    0%, 100% {
      box-shadow: 
        0 0 20px hsla(200, 100%, 50%, 0.4),
        0 0 40px hsla(200, 100%, 50%, 0.2),
        inset 0 0 15px hsla(200, 100%, 50%, 0.1);
    }
    50% {
      box-shadow: 
        0 0 25px hsla(200, 100%, 50%, 0.6),
        0 0 50px hsla(200, 100%, 50%, 0.3),
        inset 0 0 20px hsla(200, 100%, 50%, 0.15);
    }
  }

  .manual-card {
    @media (min-width: 1024px) {
      transform: scale(0.95);
      opacity: 0.9;
    }
  }

  .ai-card {
    @media (min-width: 1024px) {
      transform: scale(1.02);
      z-index: 5;
    }
  }
`;

const cardBase = `
  .card {
    --white: hsl(0, 0%, 100%);
    --paragraph: hsl(0, 0%, 80%);
    --line: hsla(0, 0%, 100%, 0.1);

    position: relative;
    display: flex;
    flex-direction: column;
    gap: 1.25rem;
    padding: 2rem 2.25rem;
    width: 100%;
    max-width: 26rem;
    min-height: 400px;
    background: rgba(12, 16, 24, 0.7);
    backdrop-filter: blur(16px);
    -webkit-backdrop-filter: blur(16px);
    border-radius: 1.5rem;
    border: 1px solid rgba(255, 255, 255, 0.08);
    transition: all 0.3s ease;
  }

  .card:hover {
    transform: translateY(-4px);
  }

  .card .card_title__container {
    display: flex;
    flex-direction: column;
    gap: 0.375rem;
  }

  .card .card_title__container .card_title {
    font-size: 1.5rem;
    font-weight: 700;
    letter-spacing: -0.02em;
  }

  .card .card_title__container .card_paragraph {
    font-size: 0.95rem;
    color: var(--paragraph);
    margin: 0;
    opacity: 0.8;
  }

  .card .line {
    width: 100%;
    height: 1px;
    background: linear-gradient(90deg, transparent 0%, var(--line) 50%, transparent 100%);
    border: none;
    margin: 0.25rem 0;
  }

  .card .card__list {
    display: flex;
    flex-direction: column;
    gap: 1rem;
    list-style: none;
    padding: 0;
    margin: 0;
  }

  .card .card__list .card__list_item {
    display: flex;
    align-items: flex-start;
    gap: 0.875rem;
  }

  .card .card__list .card__list_item .check {
    display: flex;
    justify-content: center;
    align-items: center;
    width: 1.25rem;
    height: 1.25rem;
    flex-shrink: 0;
    margin-top: 0.1rem;
  }

  .card .card__list .card__list_item .check .check_icon {
    width: 1.125rem;
    height: 1.125rem;
  }

  .card .card__list .card__list_item .list_text {
    font-size: 0.95rem;
    color: var(--paragraph);
    line-height: 1.5;
  }

  .card .card__footer {
    margin-top: auto;
    padding-top: 1rem;
    font-size: 0.85rem;
    font-weight: 600;
    opacity: 0.9;
  }

  .card .card__cta {
    padding-top: 0.5rem;
    display: flex;
    justify-content: flex-start;
  }
`;

const ManualCard = styled.div`
  ${cardBase}

  .card {
    box-shadow: 
      0 4px 24px rgba(0, 0, 0, 0.3),
      0 0 60px rgba(220, 38, 38, 0.08);
    border-color: rgba(220, 38, 38, 0.15);
  }

  .card:hover {
    box-shadow: 
      0 8px 32px rgba(0, 0, 0, 0.4),
      0 0 80px rgba(220, 38, 38, 0.12);
    border-color: rgba(220, 38, 38, 0.25);
  }

  .card .card_title__container .card_title {
    color: hsl(0, 75%, 65%);
  }

  .card .card__list .card__list_item .check {
    color: hsl(0, 80%, 55%);
  }

  .card .card__footer {
    color: hsl(0, 70%, 60%);
  }
`;

const AICard = styled.div`
  ${cardBase}

  .card {
    border-color: rgba(56, 189, 248, 0.2);
    box-shadow: 
      0 4px 24px rgba(0, 0, 0, 0.3),
      0 0 60px rgba(56, 189, 248, 0.1),
      0 0 100px rgba(56, 189, 248, 0.05);
  }

  .card:hover {
    box-shadow: 
      0 8px 32px rgba(0, 0, 0, 0.4),
      0 0 80px rgba(56, 189, 248, 0.15),
      0 0 120px rgba(56, 189, 248, 0.08);
    border-color: rgba(56, 189, 248, 0.35);
  }

  .card .card_title__container .card_title {
    color: hsl(195, 100%, 70%);
  }

  .card .card__list .card__list_item .check {
    color: hsl(160, 80%, 50%);
  }

  .card .card__footer--success {
    color: hsl(160, 70%, 55%);
  }
`;
