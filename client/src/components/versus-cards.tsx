import styled from 'styled-components';
import { X, Check } from 'lucide-react';

const manualItems = [
  "Manual logic is slow & error-prone",
  "Vendor lock-in limits flexibility",
  "Legacy code is fragile/risky",
  "Scaling and reuse is difficult",
  "Shortage of skilled engineers"
];

const aiItems = [
  "Generates & verifies code instantly",
  "Translates logic across vendors (Siemens/Rockwell)",
  "Modernizes legacy spaghetti code automatically",
  "Auto-refactors for consistent structure",
  "AI acts as a force multiplier"
];

export function VersusCards() {
  return (
    <Wrapper>
      <div className="versus-container" data-testid="versus-cards">
        <ManualCard data-testid="card-manual">
          <div className="card_title__container">
            <span className="card_title">Manual Development</span>
            <p className="card_paragraph">High risk & slow deployment</p>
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
        </ManualCard>

        <div className="vs-badge">VS</div>

        <AICard data-testid="card-ai">
          <div className="card_title__container">
            <span className="card_title">plcflow AI Platform</span>
            <p className="card_paragraph">10x Faster Deployment</p>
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

const ManualCard = styled.div`
  --white: hsl(0, 0%, 100%);
  --black: hsl(240, 15%, 9%);
  --paragraph: hsl(0, 0%, 83%);
  --line: hsl(240, 9%, 17%);
  --primary: hsl(0, 72%, 51%);

  position: relative;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  padding: 1.25rem;
  width: 100%;
  max-width: 22rem;
  min-height: 320px;
  background-color: hsla(240, 15%, 9%, 1);
  background-image: radial-gradient(
      at 88% 40%,
      hsla(240, 15%, 9%, 1) 0px,
      transparent 85%
    ),
    radial-gradient(at 49% 30%, hsla(240, 15%, 9%, 1) 0px, transparent 85%),
    radial-gradient(at 14% 26%, hsla(240, 15%, 9%, 1) 0px, transparent 85%),
    radial-gradient(at 0% 64%, hsl(0, 70%, 26%) 0px, transparent 85%),
    radial-gradient(at 41% 94%, hsl(0, 65%, 30%) 0px, transparent 85%),
    radial-gradient(at 100% 99%, hsl(0, 60%, 18%) 0px, transparent 85%);
  border-radius: 1rem;
  box-shadow: 0px -16px 24px 0px rgba(255, 255, 255, 0.25) inset;

  &::before {
    content: "";
    position: absolute;
    inset: -2px;
    border-radius: 1rem;
    padding: 2px;
    background: conic-gradient(
      from 0deg,
      transparent 0deg,
      transparent 60deg,
      hsl(0, 85%, 50%) 90deg,
      hsl(0, 90%, 60%) 120deg,
      transparent 150deg,
      transparent 360deg
    );
    -webkit-mask: 
      linear-gradient(#fff 0 0) content-box, 
      linear-gradient(#fff 0 0);
    mask: 
      linear-gradient(#fff 0 0) content-box, 
      linear-gradient(#fff 0 0);
    -webkit-mask-composite: xor;
    mask-composite: exclude;
    animation: spin 4s linear infinite;
    z-index: 1;
    pointer-events: none;
  }

  @keyframes spin {
    to {
      transform: rotate(360deg);
    }
  }

  & > * {
    position: relative;
    z-index: 2;
  }

  .card_title__container {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
  }

  .card_title__container .card_title {
    font-size: 1.125rem;
    font-weight: 700;
    color: hsl(0, 85%, 65%);
  }

  .card_title__container .card_paragraph {
    font-size: 0.8rem;
    color: var(--paragraph);
    margin: 0;
  }

  .line {
    width: 100%;
    height: 1px;
    background-color: var(--line);
    border: none;
    margin: 0.25rem 0;
  }

  .card__list {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    list-style: none;
    padding: 0;
    margin: 0;
  }

  .card__list .card__list_item {
    display: flex;
    align-items: flex-start;
    gap: 0.5rem;
  }

  .card__list .card__list_item .check {
    display: flex;
    justify-content: center;
    align-items: center;
    width: 1rem;
    height: 1rem;
    flex-shrink: 0;
    margin-top: 0.125rem;
    color: hsl(0, 85%, 55%);
  }

  .card__list .card__list_item .check .check_icon {
    width: 0.75rem;
    height: 0.75rem;
  }

  .card__list .card__list_item .list_text {
    font-size: 0.8rem;
    color: var(--paragraph);
    line-height: 1.4;
  }
`;

const AICard = styled.div`
  --white: hsl(0, 0%, 100%);
  --black: hsl(240, 15%, 9%);
  --paragraph: hsl(0, 0%, 83%);
  --line: hsl(240, 9%, 17%);
  --primary: hsl(189, 92%, 58%);

  position: relative;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  padding: 1.25rem;
  width: 100%;
  max-width: 22rem;
  min-height: 320px;
  background-color: hsla(240, 15%, 9%, 1);
  background-image: radial-gradient(
      at 88% 40%,
      hsla(240, 15%, 9%, 1) 0px,
      transparent 85%
    ),
    radial-gradient(at 49% 30%, hsla(240, 15%, 9%, 1) 0px, transparent 85%),
    radial-gradient(at 14% 26%, hsla(240, 15%, 9%, 1) 0px, transparent 85%),
    radial-gradient(at 0% 64%, hsl(189, 99%, 55%) 0px, transparent 70%),
    radial-gradient(at 41% 94%, hsl(189, 97%, 60%) 0px, transparent 70%),
    radial-gradient(at 100% 99%, hsl(188, 94%, 45%) 0px, transparent 70%);
  border-radius: 1rem;
  box-shadow: 0px -16px 24px 0px rgba(255, 255, 255, 0.25) inset;

  &::before {
    content: "";
    position: absolute;
    inset: -2px;
    border-radius: 1rem;
    padding: 2px;
    background: conic-gradient(
      from 0deg,
      transparent 0deg,
      transparent 60deg,
      hsl(189, 100%, 50%) 90deg,
      hsl(189, 100%, 60%) 120deg,
      transparent 150deg,
      transparent 360deg
    );
    -webkit-mask: 
      linear-gradient(#fff 0 0) content-box, 
      linear-gradient(#fff 0 0);
    mask: 
      linear-gradient(#fff 0 0) content-box, 
      linear-gradient(#fff 0 0);
    -webkit-mask-composite: xor;
    mask-composite: exclude;
    animation: spin-ai 4s linear infinite;
    z-index: 1;
    pointer-events: none;
  }

  @keyframes spin-ai {
    to {
      transform: rotate(360deg);
    }
  }

  & > * {
    position: relative;
    z-index: 2;
  }

  .card_title__container {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
  }

  .card_title__container .card_title {
    font-size: 1.125rem;
    font-weight: 700;
    color: hsl(189, 92%, 65%);
  }

  .card_title__container .card_paragraph {
    font-size: 0.8rem;
    color: var(--paragraph);
    margin: 0;
  }

  .line {
    width: 100%;
    height: 1px;
    background-color: var(--line);
    border: none;
    margin: 0.25rem 0;
  }

  .card__list {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    list-style: none;
    padding: 0;
    margin: 0;
  }

  .card__list .card__list_item {
    display: flex;
    align-items: flex-start;
    gap: 0.5rem;
  }

  .card__list .card__list_item .check {
    display: flex;
    justify-content: center;
    align-items: center;
    width: 1rem;
    height: 1rem;
    flex-shrink: 0;
    margin-top: 0.125rem;
    color: hsl(189, 92%, 58%);
  }

  .card__list .card__list_item .check .check_icon {
    width: 0.75rem;
    height: 0.75rem;
  }

  .card__list .card__list_item .list_text {
    font-size: 0.8rem;
    color: var(--paragraph);
    line-height: 1.4;
  }
`;
