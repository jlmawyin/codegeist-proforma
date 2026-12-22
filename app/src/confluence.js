// Confluence REST v2 calls (scopes: read:space:confluence, read:page:confluence, write:page:confluence).
import api, { route } from '@forge/api';

async function json(res, what) {
  if (!res.ok) {
    const body = await res.text();
    throw Object.assign(new Error(`${what} failed: ${res.status} ${body.slice(0, 300)}`), { status: res.status });
  }
  return res.json();
}

const pageUrl = (data, base) => (data?._links?.base || base || '') + (data?._links?.webui || '');

export async function findSpaceId(key) {
  const res = await api.asApp().requestConfluence(route`/wiki/api/v2/spaces?keys=${key}`, { headers: { Accept: 'application/json' } });
  const data = await json(res, 'Find space');
  return data.results?.[0]?.id || null;
}

export async function createPage({ spaceId, title, storage }) {
  const res = await api.asApp().requestConfluence(route`/wiki/api/v2/pages`, {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({ spaceId, status: 'current', title, body: { representation: 'storage', value: storage } })
  });
  const data = await json(res, 'Create page');
  return { id: data.id, version: data.version?.number, url: pageUrl(data) };
}

export async function updatePage({ id, title, storage }) {
  const cur = await json(await api.asApp().requestConfluence(route`/wiki/api/v2/pages/${id}`, { headers: { Accept: 'application/json' } }), 'Read page');
  const res = await api.asApp().requestConfluence(route`/wiki/api/v2/pages/${id}`, {
    method: 'PUT',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({ id, status: 'current', title, body: { representation: 'storage', value: storage }, version: { number: (cur.version?.number || 1) + 1, message: 'Updated by Quote Builder' } })
  });
  const data = await json(res, 'Update page');
  return { id: data.id, version: data.version?.number, url: pageUrl(data, cur?._links?.base) };
}
