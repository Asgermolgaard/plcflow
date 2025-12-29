import { useRef, useEffect, useState, ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";

interface FadeInProps {
  children: ReactNode;
  direction?: "left" | "right" | "none";
  delay?: number;
  className?: string;
  style?: React.CSSProperties;
}

export function FadeIn({ 
  children, 
  direction = "none", 
  delay = 0,
  className = "",
  style
}: FadeInProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [isVisible, setIsVisible] = useState(false);
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          observer.unobserve(element);
        }
      },
      { threshold: 0.1, rootMargin: "0px 0px -50px 0px" }
    );

    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  if (prefersReducedMotion) {
    return <div className={className} style={style}>{children}</div>;
  }

  const getInitialX = () => {
    if (direction === "left") return -12;
    if (direction === "right") return 12;
    return 0;
  };

  return (
    <motion.div
      ref={ref}
      className={className}
      style={style}
      initial={{ opacity: 0, x: getInitialX() }}
      animate={isVisible ? { opacity: 1, x: 0 } : { opacity: 0, x: getInitialX() }}
      transition={{
        duration: 0.5,
        delay,
        ease: "easeOut",
      }}
    >
      {children}
    </motion.div>
  );
}
