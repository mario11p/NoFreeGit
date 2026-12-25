import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {AdminApp} from './admin/AdminApp.tsx';
import {applyDesign, type SiteContent} from './site.ts';
import './index.css';

async function loadContent(): Promise<SiteContent> {
  if (window.__TRISTOR_CONTENT__?.hero) return window.__TRISTOR_CONTENT__;
  const response = await fetch('/api/content');
  if (!response.ok) throw new Error('Site content is unavailable.');
  return response.json();
}

const root = createRoot(document.getElementById('root')!);
const isAdmin = window.location.pathname === '/admin' || window.location.pathname.startsWith('/admin/');

if (isAdmin) {
  root.render(
    <StrictMode>
      <AdminApp />
    </StrictMode>,
  );
} else {
  loadContent()
    .then((content) => {
      applyDesign(content);
      root.render(
        <StrictMode>
          <App content={content} />
        </StrictMode>,
      );
    })
    .catch(() => {
      root.render(<p style={{ padding: 24 }}>The site could not be loaded.</p>);
    });
}
