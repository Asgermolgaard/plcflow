import { useState, useEffect, useRef, useCallback } from 'react';
import { motion } from 'framer-motion';

interface ScrambledTextProps {
  children: string;
  className?: string;
  scrambleSpeed?: number;
  scrambleChars?: string;
  hoverRadius?: number;
}

export function ScrambledText({
  children,
  className = '',
  scrambleSpeed = 50,
  scrambleChars = '.:!@#$%^&*()_+-=[]{}|;:,.<>?',
  hoverRadius = 100,
}: ScrambledTextProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [displayChars, setDisplayChars] = useState<string[]>([]);
  const originalChars = useRef<string[]>([]);
  const charRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const scrambleTimers = useRef<Map<number, NodeJS.Timeout>>(new Map());

  useEffect(() => {
    const chars = children.split('');
    originalChars.current = chars;
    setDisplayChars(chars);
    charRefs.current = new Array(chars.length).fill(null);
  }, [children]);

  const scrambleChar = useCallback((index: number) => {
    if (scrambleTimers.current.has(index)) {
      clearTimeout(scrambleTimers.current.get(index)!);
    }

    let iterations = 0;
    const maxIterations = 5 + Math.random() * 5;
    const originalChar = originalChars.current[index];

    if (originalChar === ' ') return;

    const animate = () => {
      if (iterations < maxIterations) {
        setDisplayChars(prev => {
          const newChars = [...prev];
          newChars[index] = scrambleChars[Math.floor(Math.random() * scrambleChars.length)];
          return newChars;
        });
        iterations++;
        const timer = setTimeout(animate, scrambleSpeed);
        scrambleTimers.current.set(index, timer);
      } else {
        setDisplayChars(prev => {
          const newChars = [...prev];
          newChars[index] = originalChar;
          return newChars;
        });
        scrambleTimers.current.delete(index);
      }
    };

    animate();
  }, [scrambleChars, scrambleSpeed]);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    charRefs.current.forEach((charEl, index) => {
      if (!charEl) return;

      const rect = charEl.getBoundingClientRect();
      const charCenterX = rect.left + rect.width / 2;
      const charCenterY = rect.top + rect.height / 2;

      const dx = e.clientX - charCenterX;
      const dy = e.clientY - charCenterY;
      const distance = Math.sqrt(dx * dx + dy * dy);

      if (distance < hoverRadius && !scrambleTimers.current.has(index)) {
        scrambleChar(index);
      }
    });
  }, [hoverRadius, scrambleChar]);

  useEffect(() => {
    return () => {
      scrambleTimers.current.forEach(timer => clearTimeout(timer));
      scrambleTimers.current.clear();
    };
  }, []);

  return (
    <motion.div
      ref={containerRef}
      className={className}
      onMouseMove={handleMouseMove}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.5 }}
    >
      {displayChars.map((char, index) => (
        <span
          key={index}
          ref={el => { charRefs.current[index] = el; }}
          className="inline-block"
          style={{ 
            fontFamily: 'inherit',
            whiteSpace: char === ' ' ? 'pre' : 'normal'
          }}
        >
          {char}
        </span>
      ))}
    </motion.div>
  );
}

export default ScrambledText;
