import styled from 'styled-components';
import { Loader2 } from 'lucide-react';

interface GlowingPricingCardProps {
  title: string;
  subtitle: string;
  price: string;
  buttonText: string;
  features: string[];
  isCurrentPlan?: boolean;
  isSubscribed?: boolean;
  isLoading?: boolean;
  disabled?: boolean;
  onSubscribe: () => void;
  onManageBilling: () => void;
  testId?: string;
}

const CheckIcon = () => (
  <svg className="check_svg" fill="currentColor" viewBox="0 0 16 16" xmlns="http://www.w3.org/2000/svg">
    <path clipRule="evenodd" d="M12.416 3.376a.75.75 0 0 1 .208 1.04l-5 7.5a.75.75 0 0 1-1.154.114l-3-3a.75.75 0 0 1 1.06-1.06l2.353 2.353 4.493-6.74a.75.75 0 0 1 1.04-.207Z" fillRule="evenodd" />
  </svg>
);

export function GlowingPricingCard({
  title,
  subtitle,
  price,
  buttonText,
  features,
  isCurrentPlan = false,
  isSubscribed = false,
  isLoading = false,
  disabled = false,
  onSubscribe,
  onManageBilling,
  testId,
}: GlowingPricingCardProps) {
  return (
    <StyledWrapper $isCurrentPlan={isCurrentPlan}>
      <div className="card">
        <div className="card__border" />
        <div className="card_title__container">
          <div className="title_row">
            <span className="card_title">{title}</span>
            {isCurrentPlan && <span className="current_badge">Current</span>}
          </div>
          <p className="card_paragraph">{subtitle}</p>
        </div>
        <div className="price_container">
          <span className="price">{price}</span>
        </div>
        <hr className="line" />
        <ul className="card__list">
          {features.map((feature, index) => (
            <li key={index} className="card__list_item">
              <span className="check">
                <CheckIcon />
              </span>
              <span className="list_text">{feature}</span>
            </li>
          ))}
        </ul>
        <button 
          className={`button ${isSubscribed ? 'button--outline' : ''}`}
          onClick={isSubscribed ? onManageBilling : onSubscribe}
          disabled={isLoading || disabled}
          data-testid={testId}
        >
          {isLoading && <Loader2 className="button_loader" />}
          {isSubscribed ? 'Manage Billing' : buttonText}
        </button>
      </div>
    </StyledWrapper>
  );
}

const StyledWrapper = styled.div<{ $isCurrentPlan?: boolean }>`
  height: 100%;
  
  .card {
    height: 100%;
    --white: hsl(0, 0%, 100%);
    --black: hsl(240, 15%, 9%);
    --paragraph: hsl(0, 0%, 83%);
    --line: hsl(240, 9%, 17%);
    --primary: hsl(189, 92%, 58%);

    position: relative;
    display: flex;
    flex-direction: column;
    gap: 1.25rem;
    padding: 1.5rem;
    width: 100%;
    background-color: hsla(240, 15%, 9%, 1);
    background-image: radial-gradient(
        at 88% 40%,
        hsla(240, 15%, 9%, 1) 0px,
        transparent 85%
      ),
      radial-gradient(at 49% 30%, hsla(240, 15%, 9%, 1) 0px, transparent 85%),
      radial-gradient(at 14% 26%, hsla(240, 15%, 9%, 1) 0px, transparent 85%),
      radial-gradient(at 0% 64%, hsl(189, 99%, 26%) 0px, transparent 85%),
      radial-gradient(at 41% 94%, hsl(189, 97%, 36%) 0px, transparent 85%),
      radial-gradient(at 100% 99%, hsl(188, 94%, 13%) 0px, transparent 85%);
    border-radius: 1rem;
    box-shadow: 0px -16px 24px 0px rgba(255, 255, 255, 0.25) inset;
  }

  .card .card__border {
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

  .card .card__border::before {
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
    animation: rotate 8s linear infinite;
  }

  @keyframes rotate {
    to {
      transform: translate(-50%, -50%) rotate(360deg);
    }
  }

  .card .card_title__container {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }

  .card .card_title__container .title_row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
  }

  .card .card_title__container .card_title {
    font-size: 1.25rem;
    font-weight: 600;
    color: var(--white);
  }

  .card .card_title__container .current_badge {
    font-size: 0.7rem;
    font-weight: 600;
    color: var(--black);
    background: var(--primary);
    padding: 0.25rem 0.6rem;
    border-radius: 9999px;
    text-transform: uppercase;
    letter-spacing: 0.025em;
  }

  .card .card_title__container .card_paragraph {
    font-size: 0.875rem;
    color: var(--paragraph);
    line-height: 1.4;
  }

  .card .price_container {
    display: flex;
    align-items: baseline;
    gap: 0.25rem;
  }

  .card .price_container .price {
    font-size: 1.75rem;
    font-weight: 700;
    color: var(--white);
  }

  .card .line {
    width: 100%;
    height: 1px;
    background-color: var(--line);
    border: none;
    margin: 0;
  }

  .card .card__list {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    flex: 1;
  }

  .card .card__list .card__list_item {
    display: flex;
    align-items: center;
    gap: 0.75rem;
  }

  .card .card__list .card__list_item .check {
    display: flex;
    justify-content: center;
    align-items: center;
    width: 1.25rem;
    height: 1.25rem;
    min-width: 1.25rem;
    background-color: var(--primary);
    border-radius: 50%;
  }

  .card .card__list .card__list_item .check .check_svg {
    width: 0.875rem;
    height: 0.875rem;
    fill: var(--black);
  }

  .card .card__list .card__list_item .list_text {
    font-size: 0.9rem;
    color: var(--white);
  }

  .card .button {
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
    padding: 0.875rem 1.5rem;
    width: 100%;
    background-image: linear-gradient(
      0deg,
      hsl(189, 92%, 58%),
      hsl(189, 99%, 26%) 100%
    );
    font-size: 0.95rem;
    font-weight: 600;
    color: var(--white);
    border: 0;
    border-radius: 9999px;
    box-shadow: inset 0 -2px 25px -4px var(--white);
    transition: transform 0.15s ease, box-shadow 0.15s ease;
    margin-top: auto;
  }

  .card .button:hover:not(:disabled) {
    transform: translateY(-1px);
    box-shadow: inset 0 -2px 25px -4px var(--white), 0 4px 20px rgba(6, 182, 212, 0.3);
  }

  .card .button:active:not(:disabled) {
    transform: translateY(0);
  }

  .card .button:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }

  .card .button--outline {
    background: transparent;
    border: 1px solid var(--primary);
    box-shadow: none;
  }

  .card .button--outline:hover:not(:disabled) {
    background: rgba(6, 182, 212, 0.1);
    box-shadow: 0 0 20px rgba(6, 182, 212, 0.2);
  }

  .card .button .button_loader {
    width: 1rem;
    height: 1rem;
    animation: spin 1s linear infinite;
  }

  @keyframes spin {
    to {
      transform: rotate(360deg);
    }
  }
`;

export default GlowingPricingCard;
