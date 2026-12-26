// El anfitrión de la partida es el mismo código que usa la página del tablero. Pregunta por el navegador antes de usarlo; aquí no hay.
declare const location: { protocol: string; host: string; hostname: string; port: string }
declare const document: { visibilityState: string; addEventListener(t: string, f: () => void): void; removeEventListener(t: string, f: () => void): void }
declare const window: { addEventListener(t: string, f: () => void): void; removeEventListener(t: string, f: () => void): void }
