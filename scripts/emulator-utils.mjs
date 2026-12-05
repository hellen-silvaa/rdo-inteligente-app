// Utilitários exclusivos dos emuladores locais (nunca falam com o Firebase real).
export const PROJECT_ID = 'demo-rdo';
export const API_KEY = 'demo-api-key';
export const DEMO_PASSWORD = 'Demo#Local2026'; // senha de teste, só vale no emulador

const AUTH = 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1';
const STORE = `http://127.0.0.1:8080/v1/projects/${PROJECT_ID}/databases/(default)/documents`;

async function call(url, method, body) {
  const response = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer owner' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error?.message ?? response.statusText);
  return data;
}

export async function createVerifiedUser(email, password = DEMO_PASSWORD) {
  const { localId } = await call(`${AUTH}/accounts:signUp?key=${API_KEY}`, 'POST', { email, password });
  await verifyEmail(localId);
  return localId;
}

export function verifyEmail(localId) {
  return call(`${AUTH}/projects/${PROJECT_ID}/accounts:update`, 'POST', { localId, emailVerified: true });
}

const encode = (value) => {
  if (value === null) return { nullValue: null };
  if (Array.isArray(value)) return { arrayValue: { values: value.map(encode) } };
  if (typeof value === 'number') return { integerValue: String(value) };
  return { stringValue: String(value) };
};

/** Escrita administrativa (ignora as regras), como o console do Firebase faria. */
export function adminSet(path, data) {
  const fields = Object.fromEntries(Object.entries(data).map(([key, value]) => [key, encode(value)]));
  return call(`${STORE}/${path}`, 'PATCH', { fields });
}
