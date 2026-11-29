import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { loadSource } from './load-test-source.mjs';

test('new representative page loads and renders the create form without invalid hooks', async () => {
  const { default: NewParentPage } = loadSource(path.resolve('src/app/(dashboard)/parents/new/page.tsx'));
  const page = await NewParentPage({ searchParams: Promise.resolve({}) });
  const html = renderToStaticMarkup(page);
  assert.match(html, /Добавить представителей/);
  assert.match(html, /Полное имя/);
  assert.match(html, /WhatsApp/);
  assert.match(html, /Кем является в семье/);
});
