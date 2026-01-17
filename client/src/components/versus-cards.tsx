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
          <div className="card__border" />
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
          <div className="card__border" />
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

  .card__border {
    overflow: hidden;
    pointer-events: none;
    position: absolute;
    z-index: -10;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    width: calc(100% + 2px);
    height: calc(100% + 2px);
    background-image: linear-gradient(
      0deg,
      hsl(0, 0%, 100%) -50%,
      hsl(0, 0%, 40%) 100%
    );
    border-radius: 1rem;
  }

  .card__border::before {
    content: "";
    pointer-events: none;
    position: fixed;
    z-index: 200;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%) rotate(0deg);
    transform-origin: left;
    width: 200%;
    height: 10rem;
    background-image: linear-gradient(
      0deg,
      hsla(0, 0%, 100%, 0) 0%,
      hsl(0, 85%, 50%) 40%,
      hsl(0, 85%, 50%) 60%,
      hsla(0, 0%, 40%, 0) 100%
    );
    animation: rotate 8s linear infinite;
  }

  @keyframes rotate {
    to {
      transform: translate(-50%, -50%) rotate(360deg);
    }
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

  .card__border {
    overflow: hidden;
    pointer-events: none;
    position: absolute;
    z-index: -10;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    width: calc(100% + 2px);
    height: calc(100% + 2px);
    background-image: linear-gradient(
      0deg,
      hsl(0, 0%, 100%) -50%,
      hsl(0, 0%, 40%) 100%
    );
    border-radius: 1rem;
  }

  .card__border::before {
    content: "";
    pointer-events: none;
    position: fixed;
    z-index: 200;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%) rotate(0deg);
    transform-origin: left;
    width: 200%;
    height: 10rem;
    background-image: linear-gradient(
      0deg,
      hsla(0, 0%, 100%, 0) 0%,
      hsl(189, 100%, 50%) 40%,
      hsl(189, 100%, 50%) 60%,
      hsla(0, 0%, 40%, 0) 100%
    );
    animation: rotate-ai 8s linear infinite;
  }

  @keyframes rotate-ai {
    to {
      transform: translate(-50%, -50%) rotate(360deg);
    }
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
