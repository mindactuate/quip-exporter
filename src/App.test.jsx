import React from 'react';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import { it } from 'vitest';
import App from './App';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

it('renders without crashing', () => {
  const div = document.createElement('div');
  const root = createRoot(div);
  act(() => root.render(<App />));
  act(() => root.unmount());
});
