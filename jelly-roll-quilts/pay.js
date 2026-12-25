// Selling the sewing patterns through Polar (polar.sh), which takes the payment, handles sales tax and emails a license key.
// Leave link or org empty to turn payments off: then every sewing pattern is free.
// Setup in Polar: a product with a License Keys benefit, and a checkout link with the success URL https://elenaku.github.io/QuiltFlow/?paid=1
// To try it with test cards, use the link and org of a sandbox.polar.sh account and api: 'https://sandbox-api.polar.sh/v1'
const PAY = {
  link: '',      // checkout link, https://buy.polar.sh/...
  org: '',       // organization ID, from Settings in Polar
  price: '$9',   // text only, the real price is set in Polar
  api: 'https://api.polar.sh/v1',
};

// This keeps honest people honest. The site has no server and its code is public, so a determined person can get around it.
const till = (() => {
  const on = () => !!(PAY.link && PAY.org) && !window.claude, NAME = 'quiltflow-key';
  const read = () => { try { return localStorage.getItem(NAME); } catch { return null; } };
  const keep = v => { try { v ? localStorage.setItem(NAME, v) : localStorage.removeItem(NAME); } catch { /* storage is blocked */ } };
  let key = read();

  // true: valid, false: unknown, refunded or expired. Throws when Polar cannot be reached
  async function valid(k) {
    const r = await fetch(`${PAY.api}/customer-portal/license-keys/validate`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key: k, organization_id: PAY.org }) });
    if (r.ok) return true;
    if (r.status === 404 || r.status === 422) return false;
    throw Error(`Polar answered ${r.status}`);
  }
  async function unlock(k) {
    k = k.trim(); if (!k || !await valid(k)) return false;
    key = k; keep(k); return true;
  }
  // Right after a purchase Polar may add a short-lived token to the address. It lets the page fetch the new key, so nobody has to copy it
  async function claim(token, tries = 6, wait = 1500) {
    for (let i = 0; i < tries; i++) {
      if (i) await new Promise(r => setTimeout(r, wait));   // the key is made a moment after the payment
      try {
        const r = await fetch(`${PAY.api}/customer-portal/license-keys/`, { headers: { Authorization: `Bearer ${token}` } });
        if (r.status === 401) return false;
        for (const o of r.ok ? (await r.json()).items : []) if (o.status === 'granted' && await unlock(o.key)) return true;
      } catch { /* try again */ }
    }
    return false;
  }
  // A key stops working after a refund. Without a connection the saved key is trusted
  async function recheck() {
    if (!on() || !key) return;
    try { if (!await valid(key)) { key = null; keep(null); } } catch { /* offline */ }
  }
  return { on, key: () => key, forget() { key = null; keep(null); }, locked: () => on() && !key, unlock, claim, recheck };
})();
