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
        <ManualCard>
          <div className="card">
            <div className="card__border" />
            <div className="card_title__container">
              <span className="card_title">without plcflow</span>
              <p className="card_paragraph">High cost & slow speed.</p>
            </div>
            <hr className="line" />
            <ul className="card__list card__list--spaced">
              {manualItems.map((item, i) => (
                <li key={i} className="card__list_item">
                  <span className="check check--large">
                    <X className="check_icon check_icon--large" />
                  </span>
                  <span className="list_text">{item}</span>
                </li>
              ))}
            </ul>
            <div className="card__footer">⚠ Outcome: High Risk</div>
          </div>
        </ManualCard>

        <div className="vs-badge">VS</div>

        <AICard>
          <div className="card">
            <div className="card__border" />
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
            <div className="card__cta">
              <StyledNavButton href="/subscribe" data-testid="link-versus-subscribe">
                Subscribe
              </StyledNavButton>
            </div>
          </div>
        </AICard>
      </div>
    </Wrapper>
  );
}

const Wrapper = styled.div`
  .versus-container {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 1.5rem;
    
    @media (min-width: 1024px) {
      flex-direction: row;
      justify-content: center;
      gap: 2rem;
    }
  }

  .vs-badge {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 3rem;
    height: 3rem;
    border-radius: 50%;
    background: hsl(240, 15%, 15%);
    border: 2px solid hsl(240, 9%, 25%);
    font-weight: 700;
    font-size: 0.875rem;
    color: hsl(0, 0%, 70%);
    flex-shrink: 0;
  }
`;

const cardStyles = `
  .card {
    --white: hsl(0, 0%, 100%);
    --black: hsl(240, 15%, 9%);
    --paragraph: hsl(0, 0%, 83%);
    --line: hsl(240, 9%, 17%);

    position: relative;
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    padding: 1.25rem;
    width: 100%;
    max-width: 22rem;
    min-height: 320px;
    background-color: hsla(240, 15%, 9%, 1);
    border-radius: 1rem;
    box-shadow: 0px -16px 24px 0px rgba(255, 255, 255, 0.25) inset;
  }

  .card::before {
    content: "";
    position: absolute;
    inset: -2px;
    border-radius: 1rem;
    padding: 2px;
    background: conic-gradient(
      from var(--glow-angle, 0deg),
      transparent 0deg,
      var(--glow-color) 60deg,
      transparent 120deg,
      transparent 360deg
    );
    -webkit-mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
    mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
    -webkit-mask-composite: xor;
    mask-composite: exclude;
    animation: glow-rotate 8s linear infinite;
    pointer-events: none;
  }

  @keyframes glow-rotate {
    0% { --glow-angle: 0deg; }
    100% { --glow-angle: 360deg; }
  }

  @property --glow-angle {
    syntax: "<angle>";
    initial-value: 0deg;
    inherits: false;
  }

  .card .card__border {
    display: none;
  }

  .card .card_title__container {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
  }

  .card .card_title__container .card_title {
    font-size: 1.125rem;
    font-weight: 700;
    color: var(--white);
  }

  .card .card_title__container .card_paragraph {
    font-size: 0.8rem;
    color: var(--paragraph);
    margin: 0;
  }

  .card .line {
    width: 100%;
    height: 1px;
    background-color: var(--line);
    border: none;
    margin: 0.25rem 0;
  }

  .card .card__list {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    list-style: none;
    padding: 0;
    margin: 0;
  }

  .card .card__list .card__list_item {
    display: flex;
    align-items: flex-start;
    gap: 0.5rem;
  }

  .card .card__list .card__list_item .check {
    display: flex;
    justify-content: center;
    align-items: center;
    width: 1rem;
    height: 1rem;
    flex-shrink: 0;
    margin-top: 0.125rem;
  }

  .card .card__list .card__list_item .check .check_icon {
    width: 0.75rem;
    height: 0.75rem;
  }

  .card .card__list .card__list_item .list_text {
    font-size: 0.8rem;
    color: var(--paragraph);
    line-height: 1.4;
  }
`;

const ManualCard = styled.div`
  ${cardStyles}
  
  transform: scale(0.95);
  opacity: 0.9;

  .card {
    --primary: hsl(0, 72%, 51%);
    --glow-color: hsl(0, 85%, 50%);
    background-image: radial-gradient(
        at 88% 40%,
        hsla(240, 15%, 9%, 1) 0px,
        transparent 85%
      ),
      radial-gradient(at 49% 30%, hsla(240, 15%, 9%, 1) 0px, transparent 85%),
      radial-gradient(at 14% 26%, hsla(240, 15%, 9%, 1) 0px, transparent 85%),
      radial-gradient(at 0% 64%, hsl(0, 70%, 35%) 0px, transparent 85%),
      radial-gradient(at 41% 94%, hsl(0, 65%, 40%) 0px, transparent 85%),
      radial-gradient(at 100% 99%, hsl(0, 60%, 25%) 0px, transparent 85%);
  }

  .card .card_title__container .card_title {
    color: hsl(0, 85%, 65%);
  }

  .card .card__list .card__list_item .check {
    color: hsl(0, 85%, 55%);
  }

  .card .card__list--spaced {
    gap: 1rem;
  }

  .card .card__list .card__list_item .check.check--large {
    width: 1rem;
    height: 1rem;
    margin-top: 0.15rem;
  }

  .card .card__list .card__list_item .check .check_icon.check_icon--large {
    width: 1rem;
    height: 1rem;
  }

  .card .card__footer {
    margin-top: auto;
    padding-top: 0.75rem;
    text-align: center;
    font-size: 0.8rem;
    font-weight: 600;
    color: hsl(0, 70%, 55%);
  }
`;

const AICard = styled.div`
  ${cardStyles}
  
  transform: scale(1.12);
  z-index: 10;
  position: relative;

  .card {
    --primary: hsl(189, 92%, 58%);
    --glow-color: hsl(189, 100%, 60%);
    min-height: 400px;
    border: 2px solid hsla(189, 100%, 50%, 0.5);
    background-image: radial-gradient(
        at 88% 40%,
        hsla(200, 20%, 12%, 1) 0px,
        transparent 85%
      ),
      radial-gradient(at 49% 30%, hsla(200, 20%, 12%, 1) 0px, transparent 85%),
      radial-gradient(at 14% 26%, hsla(200, 20%, 12%, 1) 0px, transparent 85%),
      radial-gradient(at 0% 64%, hsl(189, 100%, 50%) 0px, transparent 60%),
      radial-gradient(at 41% 94%, hsl(200, 100%, 55%) 0px, transparent 60%),
      radial-gradient(at 100% 99%, hsl(210, 100%, 50%) 0px, transparent 60%);
    box-shadow: 
      0 0 40px hsla(189, 100%, 50%, 0.3),
      0 0 80px hsla(189, 100%, 50%, 0.2),
      0 0 120px hsla(189, 100%, 50%, 0.1),
      0 20px 40px hsla(0, 0%, 0%, 0.4),
      inset 0 1px 0 hsla(189, 100%, 70%, 0.15);
  }

  .card .card_title__container .card_title {
    color: hsl(189, 100%, 70%);
    font-size: 1.25rem;
  }

  .card .card__list .card__list_item .check {
    color: hsl(189, 100%, 60%);
  }

  .card .card__cta {
    margin-top: auto;
    padding-top: 1.5rem;
    display: flex;
    justify-content: center;
  }

  .card .card__cta button {
    width: 100%;
    min-height: 3.5rem;
    font-size: 1.1rem;
    font-weight: 700;
    padding: 1rem 1.5rem;
  }
`;
