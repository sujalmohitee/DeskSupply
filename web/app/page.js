"use client";
import { useEffect, useRef, useState } from "react";

async function api(path, options = {}, token) {
  const res = await fetch("/api/" + path, { ...options, headers: {
    "Content-Type": "application/json", ...options.headers,
    ...(token && { Authorization: `Bearer ${token}` }) } });
  if (!res.ok) throw new Error(res.status);
  return res.json();
}

export default function Shop() {
  const [q, setQ] = useState("");
  const [list, setList] = useState([]);
  const [recs, setRecs] = useState([]);
  const [cart, setCart] = useState({});
  const [token, setToken] = useState("");
  const [login, setLogin] = useState({ email: "", password: "" });
  const [order, setOrder] = useState(null);
  const [note, setNote] = useState("");
  const requestKey = useRef(null);

  useEffect(() => {
    let stale = false;
    api("catalog/search?q=" + encodeURIComponent(q))
      .then((r) => !stale && setList(r))
      .catch(() => !stale && setNote("Search is unavailable. Try again shortly."));
    return () => { stale = true; };
  }, [q]);

  const add = (p) => {
    requestKey.current = null; // changed cart means a new order
    setCart((c) => ({ ...c, [p._id]: { ...p, qty: (c[p._id]?.qty ?? 0) + 1 } }));
    api("catalog/recommendations/" + p._id).then(setRecs).catch(() => setRecs([]));
  };
  const auth = (mode) => api("store/auth/" + mode, { method: "POST", body: JSON.stringify(login) })
    .then((r) => { setToken(r.token); setNote("Signed in."); })
    .catch(() => setNote("Could not sign in. Check your email and use 8+ characters."));

  async function placeOrder() {
    requestKey.current ??= crypto.randomUUID();
    try {
      const lines = Object.values(cart).map((i) => ({ productId: i._id, qty: i.qty }));
      setOrder(await api("store/orders", { method: "POST", body: JSON.stringify(lines),
        headers: { "Idempotency-Key": requestKey.current } }, token));
      setCart({}); setNote("Order placed. Pay to finish.");
    } catch (e) {
      if (e.message === "409") requestKey.current = null;
      setNote(e.message === "409" ? "Not enough stock. Reduce the quantity." : "Order failed. Try again.");
    }
  }
  const pay = () => api(`store/orders/${order.id}/pay`, { method: "POST" }, token)
    .then((o) => { setOrder(o); setNote("Payment received."); })
    .catch(() => setNote("Payment failed. Try again."));

  const card = (p) => (
    <li key={p._id}>
      <b>{p.name}</b><span>₹{p.price}</span>
      <button onClick={() => add(p)}>Add to cart</button>
    </li>
  );
  const items = Object.values(cart);

  return (
    <main>
      <section>
        <h1>Desk Supply</h1>
        <input aria-label="Search products" placeholder="Search keyboards, audio…" value={q} onChange={(e) => setQ(e.target.value)} />
        <ul>{list.map(card)}</ul>
        {recs.length > 0 && <><h2>Goes well with that</h2><ul>{recs.map(card)}</ul></>}
      </section>
      <aside>
        <h2>Your cart</h2>
        {items.map((i) => <p key={i._id}>{i.qty} × {i.name}</p>)}
        <p><b>Total ₹{items.reduce((s, i) => s + i.qty * i.price, 0)}</b></p>
        {!token ? <>
          <input type="email" placeholder="Email" onChange={(e) => setLogin({ ...login, email: e.target.value })} />
          <input type="password" placeholder="Password" onChange={(e) => setLogin({ ...login, password: e.target.value })} />
          <button onClick={() => auth("login")}>Sign in</button>
          <button onClick={() => auth("register")}>Create account</button>
        </> : <button disabled={!items.length} onClick={placeOrder}>Place order</button>}
        {order?.status === "CREATED" && <button onClick={pay}>Pay ₹{order.total}</button>}
        <p role="status">{note}</p>
      </aside>
    </main>
  );
}
