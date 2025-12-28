export function PLCLoader() {
  return (
    <div className="flex items-center justify-center">
      <div className="relative">
        <div className="flex items-center justify-center">
          {[0, 20, 40, 60, 80, 100, 120, 140, 160].map((rotation, i) => (
            <div
              key={`loader-${i}`}
              className="absolute w-[1.15em] h-[13em] rounded-[50px] bg-muted"
              style={{ transform: `rotate(${rotation}deg)` }}
            >
              <div 
                className="absolute left-0 top-0 w-[1.15em] h-[5em] bg-muted rounded-[50px] border border-border"
                style={{
                  boxShadow: 'inset 5px 5px 15px hsl(var(--muted-foreground) / 0.2), inset -5px -5px 15px hsl(var(--background) / 0.5)',
                  maskImage: 'linear-gradient(to bottom, black calc(100% - 48px), transparent 100%)'
                }}
              />
              <div 
                className="absolute bottom-0 right-0 w-[1.15em] h-[4.5em] bg-muted rounded-[50px] border border-border"
                style={{
                  boxShadow: 'inset 5px 5px 15px hsl(var(--muted-foreground) / 0.2), inset -5px -5px 15px hsl(var(--background) / 0.5)',
                  maskImage: 'linear-gradient(to top, black calc(100% - 48px), transparent 100%)'
                }}
              />
            </div>
          ))}
        </div>
        <div className="flex items-center justify-center">
          {[0, 20, 40, 60, 80, 100, 120, 140, 160].map((rotation, i) => (
            <div
              key={`ball-${i}`}
              className="absolute w-[1.15em] h-[13em] rounded-[50px] bg-transparent"
              style={{ transform: `rotate(${rotation}deg)` }}
            >
              <div 
                className="w-[1.15em] h-[1.15em] rounded-full bg-muted animate-plc-ball"
                style={{
                  animationDelay: `${i * 0.2}s`,
                  boxShadow: 'rgba(0, 0, 0, 0.17) 0px -10px 10px 0px inset, rgba(0, 0, 0, 0.15) 0px -15px 15px 0px inset, rgba(0, 0, 0, 0.1) 0px -40px 20px 0px inset, rgba(0, 0, 0, 0.06) 0px 2px 1px, rgba(0, 0, 0, 0.09) 0px 4px 2px, rgba(0, 0, 0, 0.09) 0px 8px 4px, rgba(0, 0, 0, 0.09) 0px 16px 8px, rgba(0, 0, 0, 0.09) 0px 32px 16px, 0px -1px 15px -8px rgba(0, 0, 0, 0.09)'
                }}
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
