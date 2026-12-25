import React from 'react';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import { afterEach, beforeEach, expect, it } from 'vitest';
import App from './App';
import globalStore from './globalStore';
import { pages } from './entry-server';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let div;
let root;
const progress = { phase: 'export', total: 1243, done: 5, exported: 5, unchanged: 0, failed: 0 };

beforeEach(() => {
  Object.assign(globalStore, {
    exportPaused: false, donated: false, finished: false, error: null, progress: null, failures: [],
  });
  div = document.createElement('div');
  root = createRoot(div);
});

afterEach(() => act(() => root.unmount()));

it('renders without crashing', () => {
  act(() => root.render(<App />));
  expect(div.querySelector('h1').textContent).toContain('Quip Export');
});

it('shows what was found when pausing, and continues after choosing an amount', () => {
  Object.assign(globalStore, { exportPaused: true, progress });
  act(() => root.render(<App />));
  const box = div.querySelector('#donate-pause');
  expect(box.hidden).toBe(false);
  expect(box.textContent).toContain((1243).toLocaleString() + ' documents found, the first 5 saved');
  const links = [...box.querySelectorAll('.donate a')];
  expect(links.map((a) => a.textContent)).toEqual(
    ['€10', '€20', '€50', '€100', '€200', '€500', 'Another amount']
  );
  expect(links[0].href).toBe('https://paypal.me/mindactuate/10EUR');
  links[0].addEventListener('click', (e) => e.preventDefault());
  act(() => links[0].click());
  expect(globalStore.exportPaused).toBe(false);
  expect(globalStore.donated).toBe(true);
});

it('asks at the end only if nobody chose a donation before', () => {
  Object.assign(globalStore, { finished: true, progress: { ...progress, exported: 1243 } });
  act(() => root.render(<App />));
  const box = () => div.querySelector('#donate-finished');
  expect(box().textContent).toContain('Was that worth a coffee?');
  act(() => { globalStore.donated = true; });
  expect(box().textContent).toContain('Thank you!');
  expect(box().querySelector('.donate')).toBe(null);
});

it('does not ask for money when the export failed', () => {
  Object.assign(globalStore, { finished: true, error: 'invalid token', progress });
  act(() => root.render(<App />));
  expect(div.querySelector('#donate-finished')).toBe(null);
});

it('prerenders every page with its own title and one main heading', () => {
  expect(new Set(pages.map((p) => p.title)).size).toBe(pages.length);
  for (const page of pages) {
    expect(page.html.match(/<h1/g)).toHaveLength(1);
  }
});
