import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE = (__ENV.BASE || '').replace(/\/+$/, '');
if (!BASE) throw new Error('BASE is required');

const API_KEY = __ENV.API_KEY;
if (!API_KEY) throw new Error('API_KEY is required');

const PASSWORD = __ENV.PASSWORD;
if (!PASSWORD) throw new Error('PASSWORD is required');

const USERS = parseInt(__ENV.USERS || '20', 10);
if (!Number.isInteger(USERS) || USERS < 1) throw new Error('USERS must be a positive integer');

const EMAIL_PREFIX = __ENV.EMAIL_PREFIX || 'k6user';

const SCENARIO = __ENV.SCENARIO || 'mixed';
if (SCENARIO !== 'me' && SCENARIO !== 'mixed') {
  throw new Error('SCENARIO must be "me" or "mixed"');
}

const VUS = parseInt(__ENV.VUS || '20', 10);
if (!Number.isInteger(VUS) || VUS < 1) throw new Error('VUS must be a positive integer');

const DURATION = __ENV.DURATION || '60s';

let vuCartToken = '';

function checkStatus(res, expected, routeName) {
  return check(res, {
    [`${routeName} status is ${expected}`]: (r) => r.status === expected,
  });
}

function headerValue(res, name) {
  const wanted = name.toLowerCase();
  for (const [key, value] of Object.entries(res.headers || {})) {
    if (key.toLowerCase() === wanted) {
      if (Array.isArray(value)) return value[0] || '';
      return value || '';
    }
  }
  return '';
}

function isSimpleInStockProduct(product) {
  if (!product || !product.id) return false;

  const type = product.type || product.product_type;
  if (type !== 'simple') return false;

  if (product.is_purchasable === false || product.purchasable === false) return false;

  const boolInStock = typeof product.is_in_stock === 'boolean' ? product.is_in_stock : null;
  const statusInStock =
    typeof product.stock_status === 'string'
      ? product.stock_status === 'instock' || product.stock_status === 'in_stock'
      : null;

  if (boolInStock === false || statusInStock === false) return false;
  return boolInStock === true || statusInStock === true;
}

export const options = {
  scenarios: {
    [SCENARIO]: {
      executor: 'constant-vus',
      vus: VUS,
      duration: DURATION,
      exec: SCENARIO,
    },
  },
  thresholds: {
    http_req_failed: ['rate<0.01'],
    'http_req_duration{name:"setup login"}': ['p(95)<60000'],
    'http_req_duration{name:"GET /api/auth/me"}': ['p(95)<60000'],
    'http_req_duration{name:"GET /api/products"}': ['p(95)<60000'],
    'http_req_duration{name:"GET /api/products/{slug}"}': ['p(95)<60000'],
    'http_req_duration{name:"GET /api/categories"}': ['p(95)<60000'],
    'http_req_duration{name:"GET /api/cart"}': ['p(95)<60000'],
    'http_req_duration{name:"POST /api/cart/add-item"}': ['p(95)<60000'],
    'http_req_duration{name:"GET /api/account/orders"}': ['p(95)<60000'],
  },
  summaryTrendStats: ['avg', 'med', 'p(95)', 'p(99)', 'max', 'count'],
};

export function setup() {
  const tokens = [];

  for (let n = 1; n <= USERS; n++) {
    const email = `${EMAIL_PREFIX}${n}@example.com`;
    const res = http.post(
      `${BASE}/api/auth/login`,
      JSON.stringify({ email, password: PASSWORD }),
      {
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${API_KEY}`,
        },
        tags: { name: 'setup login' },
      }
    );

    const ok = checkStatus(res, 200, 'setup login');
    if (!ok) {
      throw new Error(`login failed for ${email}: status ${res && res.status}`);
    }

    let body;
    try {
      body = res.json();
    } catch (e) {
      throw new Error(`login response was not JSON for ${email}`);
    }

    if (!body || typeof body.token !== 'string' || body.token.length === 0) {
      throw new Error(`login token missing for ${email}`);
    }

    tokens.push(body.token);
  }

  return tokens;
}

function sessionToken(sessionTokens) {
  return sessionTokens[(__VU - 1) % sessionTokens.length];
}

export function me(sessionTokens) {
  const token = sessionToken(sessionTokens);

  const res = http.get(`${BASE}/api/auth/me`, {
    headers: {
      'Session-Token': token,
      Authorization: `Bearer ${API_KEY}`,
    },
    tags: { name: 'GET /api/auth/me' },
  });
  checkStatus(res, 200, 'GET /api/auth/me');

  sleep(0.2);
}

export function mixed(sessionTokens) {
  const token = sessionToken(sessionTokens);
  const authHeaders = {
    'Session-Token': token,
    Authorization: `Bearer ${API_KEY}`,
  };

  const meRes = http.get(`${BASE}/api/auth/me`, {
    headers: authHeaders,
    tags: { name: 'GET /api/auth/me' },
  });
  checkStatus(meRes, 200, 'GET /api/auth/me');

  const productsRes = http.get(
    `${BASE}/api/products?page=1&per_page=12&orderby=menu_order&order=asc`,
    {
      headers: { Authorization: `Bearer ${API_KEY}` },
      tags: { name: 'GET /api/products' },
    }
  );
  const productsOk = checkStatus(productsRes, 200, 'GET /api/products');

  let products = [];
  if (productsOk) {
    try {
      const body = productsRes.json();
      if (body && Array.isArray(body.items)) products = body.items;
    } catch (e) {
      products = [];
    }
  }

  if (products.length > 0) {
    const product = products[Math.floor(Math.random() * products.length)];
    if (product && product.slug) {
      const slug = encodeURIComponent(product.slug);
      const productRes = http.get(`${BASE}/api/products/${slug}`, {
        headers: { Authorization: `Bearer ${API_KEY}` },
        tags: { name: 'GET /api/products/{slug}' },
      });
      checkStatus(productRes, 200, 'GET /api/products/{slug}');
    }
  }

  const categoriesRes = http.get(`${BASE}/api/categories`, {
    headers: { Authorization: `Bearer ${API_KEY}` },
    tags: { name: 'GET /api/categories' },
  });
  checkStatus(categoriesRes, 200, 'GET /api/categories');

  if (Math.random() < 0.3) {
    const cartHeaders = { Authorization: `Bearer ${API_KEY}` };
    if (vuCartToken) cartHeaders['Cart-Token'] = vuCartToken;

    const cartRes = http.get(`${BASE}/api/cart`, {
      headers: cartHeaders,
      tags: { name: 'GET /api/cart' },
    });
    checkStatus(cartRes, 200, 'GET /api/cart');

    const cartToken = headerValue(cartRes, 'Cart-Token');
    if (cartToken) vuCartToken = cartToken;

    const addableProducts = products.filter(isSimpleInStockProduct);
    if (addableProducts.length > 0) {
      const product =
        addableProducts[Math.floor(Math.random() * addableProducts.length)];

      const addHeaders = {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${API_KEY}`,
      };
      if (vuCartToken) addHeaders['Cart-Token'] = vuCartToken;

      const addRes = http.post(
        `${BASE}/api/cart/add-item`,
        JSON.stringify({ id: product.id, quantity: 1 }),
        {
          headers: addHeaders,
          tags: { name: 'POST /api/cart/add-item' },
        }
      );
      checkStatus(addRes, 200, 'POST /api/cart/add-item');

      const addToken = headerValue(addRes, 'Cart-Token');
      if (addToken) vuCartToken = addToken;
    }
  }

  if (Math.random() < 0.2) {
    const ordersRes = http.get(`${BASE}/api/account/orders`, {
      headers: authHeaders,
      tags: { name: 'GET /api/account/orders' },
    });
    checkStatus(ordersRes, 200, 'GET /api/account/orders');
  }

  sleep(1 + Math.random() * 2);
}
