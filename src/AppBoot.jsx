import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { KATA, adegan, samakan } from './pemuat.js';

const ISI = { __html: adegan };

export default function AppBoot({ stage = 'app' }) {
  const [slow, setSlow] = useState(false);
  const [online, setOnline] = useState(() => navigator.onLine);
  const scene = useRef(null);
  const kata = KATA[document.documentElement.dataset.bahasa === 'en' ? 'en' : 'id'];
  useLayoutEffect(() => samakan(scene.current), []);
  useEffect(() => {
    // Count from navigation, including time spent loading the application chunk.
    const timer = setTimeout(() => setSlow(true), Math.max(0, 8000 - performance.now()));
    const updateOnline = () => setOnline(navigator.onLine);
    window.addEventListener('online', updateOnline);
    window.addEventListener('offline', updateOnline);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('online', updateOnline);
      window.removeEventListener('offline', updateOnline);
    };
  }, []);
  return (
    <main className="app-boot" data-testid="app-boot" data-stage={stage}>
      <div className="adeganM" ref={scene} aria-hidden="true" dangerouslySetInnerHTML={ISI} />
      <h1>AturDuitku</h1>
      <p role="status">{online ? kata[stage] : kata.luring}</p>
      <div className="app-boot-help">
        {(slow || !online) && <>
          <p>{online ? kata.lama : kata.sambung}</p>
          <p>{kata.aman}</p>
          <button type="button" onClick={() => window.location.reload()}><RefreshCw size={17} aria-hidden="true" />{kata.ulang}</button>
        </>}
      </div>
    </main>
  );
}
