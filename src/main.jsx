import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowDown, ArrowRight, ArrowUpRight, Check, ChevronDown, Heart, Instagram, Menu, Minus, Plus, ShieldCheck, ShoppingBag, Sparkles, Truck, X } from 'lucide-react';
import { formatKES, nextOrderStatuses, orderFulfillmentSummary, calculateDeliveryCharge } from './lib/domain.js';
import './styles.css';

const WA = '254724631605';
const CONTACT = 'https://wa.me/254724631605';
const csrfHeaders = () => { const item = document.cookie.split('; ').find(value => value.startsWith('winnie_csrf=')); return item ? { 'x-csrf-token': decodeURIComponent(item.slice('winnie_csrf='.length)) } : {}; };

function Brand({ light = false }) {
  return <a className={`brand ${light ? 'brand-light' : ''}`} href="#home" aria-label="Winnie's Store home"><span className="brand-mark"><span>W</span></span><span className="brand-name">winnie's <i>store</i><small>FROM MWEA WITH LOVE</small></span></a>;
}

function App() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [cart, setCart] = useState([]);
  const [products, setProducts] = useState([]);
  const [storeSettings, setStoreSettings] = useState({ delivery_enabled:false, collection_enabled:true, delivery_areas:'', delivery_note:'', collection_instructions:'', business_hours:'' });
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [orderForm, setOrderForm] = useState({ name: '', phone: '', email: '', delivery: 'collection', address: '', notes: '' });
  const [submitting, setSubmitting] = useState(false);
  const [orderResult, setOrderResult] = useState(null);
  const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = cart.reduce((sum, item) => sum + item.price_minor * item.quantity, 0);
  const deliveryEstimate = orderForm.delivery === 'delivery' ? calculateDeliveryCharge(storeSettings, subtotal) : { allowed:true, feeMinor:0 };

  useEffect(() => {
    fetch('/api/products').then(r => r.ok ? r.json() : Promise.reject()).then(data => setProducts(data.products || [])).catch(() => setProducts([])).finally(() => setLoading(false));
    fetch('/api/storefront/settings').then(r => r.ok ? r.json() : Promise.reject()).then(data => { if(data.settings) setStoreSettings(data.settings); }).catch(() => {});
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 2800);
    return () => clearTimeout(timer);
  }, [notice]);

  const addToCart = (product) => {
    setCart(current => {
      const found = current.find(item => item.variant_id === product.variant_id);
      if (found) return current.map(item => item.variant_id === product.variant_id ? { ...item, quantity: Math.min(item.quantity + 1, 99) } : item);
      return [...current, { ...product, quantity: 1 }];
    });
    setNotice(`${product.name} added to your bag`);
  };
  const changeQty = (id, delta) => setCart(current => current.map(item => item.variant_id === id ? { ...item, quantity: item.quantity + delta } : item).filter(item => item.quantity > 0));
  const whatsappOrder = () => {
    const lines = cart.map(item => `${item.name} (${item.pack_label}) × ${item.quantity}`).join('\n');
    const message = `Hello Winnie! I'd love to order from Winnie's Store.\n${lines}\nPlease confirm availability and delivery details.\nName: ${orderForm.name || 'Not provided'}`;
    window.open(`https://wa.me/${WA}?text=${encodeURIComponent(message)}`, '_blank', 'noopener,noreferrer');
  };
  const submitOrder = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    try {
      const response = await fetch('/api/orders', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ customer: orderForm, items: cart.map(i => ({ variant_id: i.variant_id, quantity: i.quantity })) }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'We could not place your order.');
      setOrderResult(data);
      setCart([]);
    } catch (error) {
      setNotice(error.message || 'Online checkout is not ready yet. Please order on WhatsApp.');
    } finally { setSubmitting(false); }
  };

  return <div className="site-shell">
    <div className="announcement"><span>GROWN IN MWEA. SHARED WITH LOVE.</span><span className="announcement-right">A little more care in every order <Heart size={12} fill="currentColor" /></span></div>
    <header className="header"><Brand /><nav className={menuOpen ? 'nav nav-open' : 'nav'}><a href="#story" onClick={() => setMenuOpen(false)}>Our story</a><a href="#shop" onClick={() => setMenuOpen(false)}>Shop rice</a><a href="#promise" onClick={() => setMenuOpen(false)}>Our promise</a><a href="#contact" onClick={() => setMenuOpen(false)}>Contact</a></nav><div className="header-actions"><a className="header-whatsapp" href={CONTACT} target="_blank" rel="noreferrer">Chat with Winnie <ArrowUpRight size={15}/></a><button className="icon-button cart-trigger" aria-label={`Open shopping bag, ${totalItems} items`} onClick={() => setCartOpen(true)}><ShoppingBag size={19}/><span className="cart-count">{totalItems}</span></button><button className="icon-button mobile-menu" aria-label="Toggle menu" onClick={() => setMenuOpen(v => !v)}>{menuOpen ? <X/> : <Menu/>}</button></div></header>

    <main>
      <section className="hero" id="home"><div className="hero-copy"><div className="eyebrow"><span className="eyebrow-line"/> THE HEART OF MWEA, DELIVERED</div><h1>Good rice.<br/><em>Good people.</em><br/>Good living.</h1><p className="hero-description">A little taste of home, grown in the rich fields of Mwea and brought to your table with care.</p><div className="hero-actions"><a href="#shop" className="button button-dark">Explore our rice <ArrowRight size={17}/></a><a href="#story" className="text-link">Get to know us <ArrowDown size={15}/></a></div><div className="hero-proof"><div className="proof-avatars"><span>W</span><span>M</span><span>♥</span></div><p><strong>More than a purchase.</strong><br/>A relationship built on trust.</p></div></div><div className="hero-visual"><div className="hero-image" role="img" aria-label="Warm natural textures and a bowl of rice"><div className="hero-image-grain"/><div className="hero-stamp"><span>100%</span><small>MWEA<br/>HEART</small></div><div className="hero-image-caption"><span>FROM OUR HOME</span><span>TO YOURS.</span></div></div><div className="hero-side-note">QUALITY THAT FEELS LIKE FAMILY <span>✳</span></div></div><div className="hero-bottom-note">KIRINYAGA COUNTY, KENYA <span>—</span> MADE WITH HEART</div></section>

      <section className="marquee-band"><div className="marquee-track"><span>QUALITY RICE</span><b>✳</b><span>HONEST PRICES</span><b>✳</b><span>FAMILY ALWAYS</span><b>✳</b><span>FROM MWEA WITH LOVE</span><b>✳</b><span>QUALITY RICE</span><b>✳</b><span>HONEST PRICES</span><b>✳</b></div></section>

      <section className="intro section-wrap" id="story"><div className="section-kicker">01 / A NOTE FROM WINNIE</div><div className="intro-content"><div><h2>Rice is more than<br/>what's <em>on the table.</em></h2><div className="intro-signature">It's how we come together.</div></div><div className="intro-text"><p>At Winnie's Store, we believe the best business begins with a simple thing: treating people like family.</p><p>We're a Mwea rice business built around good quality, fair deals and the kind of customer care that makes you feel at home. Every order is a chance to earn your trust — and keep it.</p><a href={CONTACT} className="underlined-link" target="_blank" rel="noreferrer">Say hello to Winnie <ArrowUpRight size={15}/></a></div></div><div className="intro-bottom"><span>ROOTED IN MWEA</span><span>BUILT ON RELATIONSHIPS</span><span>ALWAYS HERE FOR YOU</span></div></section>

      <section className="shop-section" id="shop"><div className="section-wrap shop-inner"><div className="shop-heading"><div><div className="section-kicker">02 / THE GOOD STUFF</div><h2>Find your kind<br/>of <em>everyday.</em></h2></div><p>Good food starts with good ingredients. Explore our rice selection and find the right fit for your home.</p></div><div className="shop-toolbar"><span>THE RICE COLLECTION <small>{loading ? 'LOADING' : `${products.length} ${products.length === 1 ? 'PRODUCT' : 'PRODUCTS'}`}</small></span><a href={CONTACT} target="_blank" rel="noreferrer">Need a hand choosing? <ArrowUpRight size={14}/></a></div>
      {loading ? <div className="catalog-state"><div className="loader-dot"/><p>Preparing something good...</p></div> : products.length ? <div className="product-grid">{products.map(product => <article className="product-card" key={product.variant_id}><div className="product-image" style={product.image_url ? { backgroundImage: `url(${product.image_url})` } : {}}><span className="product-label">FROM MWEA</span></div><div className="product-meta"><div><h3>{product.name}</h3><p>{product.description || 'Carefully selected for your table.'}</p></div><span className="product-weight">{product.pack_label}</span></div><div className="product-buy"><strong>{formatKES(product.price_minor)}</strong><button className="add-button" onClick={() => addToCart(product)} aria-label={`Add ${product.name} to bag`}><Plus size={17}/> Add to bag</button></div></article>)}</div> : <div className="catalog-empty"><div className="empty-rice-mark">✳</div><div><span className="section-kicker">A FRESH START</span><h3>Our rice collection is<br/><em>being prepared.</em></h3><p>We're getting the details just right. In the meantime, Winnie is happy to help you with today's availability and pack sizes.</p><a className="button button-dark" href={CONTACT} target="_blank" rel="noreferrer">Ask Winnie on WhatsApp <ArrowUpRight size={16}/></a></div><div className="empty-side-note">GOOD THINGS<br/>TAKE CARE.</div></div>}
      </div></section>

      <section className="promise section-wrap" id="promise"><div className="section-kicker">03 / THE WINNIE'S WAY</div><div className="promise-heading"><h2>Small things.<br/><em>Big difference.</em></h2><p>We want every experience with us to feel as good as the rice itself.</p></div><div className="promise-grid"><article><span className="promise-number">01</span><div className="promise-icon"><Sparkles/></div><h3>Quality comes first.</h3><p>We care about what reaches your kitchen. Your satisfaction is always part of the conversation.</p></article><article><span className="promise-number">02</span><div className="promise-icon"><Heart/></div><h3>People over transactions.</h3><p>You're not just an order number. We build lasting relationships, one thoughtful interaction at a time.</p></article><article><span className="promise-number">03</span><div className="promise-icon"><ShieldCheck/></div><h3>Honest, always.</h3><p>Clear information, fair deals and no surprises. If you need to ask, we're here to answer.</p></article><article><span className="promise-number">04</span><div className="promise-icon"><Truck/></div><h3>Here to make it easy.</h3><p>Talk to us about collection or delivery options. We'll help you find what works.</p></article></div></section>

      <section className="quote-section"><div className="quote-mark">“</div><blockquote>From Mwea with love —<br/>because <em>good food</em> brings us<br/>closer.</blockquote><div className="quote-attribution"><span/> WINNIE'S STORE · MWEA, KENYA</div><div className="quote-decoration">W</div></section>

      <section className="contact-section section-wrap" id="contact"><div className="contact-card"><div className="contact-left"><div className="section-kicker">04 / LET'S TALK</div><h2>There's always<br/>room at <em>our table.</em></h2><p>Questions about rice, pack sizes or getting your order to you? Winnie would love to hear from you.</p><a className="button button-cream" href={CONTACT} target="_blank" rel="noreferrer">Start a WhatsApp chat <ArrowUpRight size={16}/></a></div><div className="contact-right"><div className="contact-detail"><span>CALL OR WHATSAPP</span><a href="tel:+254724631605">+254 724 631 605</a></div><div className="contact-detail"><span>EMAIL</span><a href="mailto:kathuriwinfred1984@gmail.com">kathuriwinfred1984@gmail.com</a></div><div className="contact-detail"><span>FIND OUR ROOTS</span><p>Mwea, Kirinyaga County<br/>Kenya</p></div><div className="social-links"><a href="https://www.instagram.com/winnybaibe_?hvrq=a29tMnU4bmd2NGdk" target="_blank" rel="noreferrer" aria-label="Instagram"><Instagram size={18}/></a><a href="https://www.facebook.com/share/1MkHbvqkex/" target="_blank" rel="noreferrer" aria-label="Facebook">f</a></div></div><div className="contact-orbit">✳</div></div></section>
    </main>

    <footer className="footer"><div className="footer-top"><Brand light/><p>Quality Rice, Honest Prices,<br/>Family Always.</p><a href="#home" className="back-top">BACK TO TOP <ArrowUpRight size={15}/></a></div><div className="footer-bottom"><span>© {new Date().getFullYear()} WINNIE'S STORE. MADE WITH LOVE IN MWEA.</span><span>QUALITY RICE · HONEST PRICES · FAMILY ALWAYS</span><a href="/admin">STORE ADMIN</a></div></footer>

    {notice && <div className="toast"><Check size={16}/>{notice}</div>}
    {cartOpen && <div className="overlay" onMouseDown={e => e.target === e.currentTarget && setCartOpen(false)}><aside className="cart-drawer"><div className="drawer-heading"><div><span className="section-kicker">YOUR LITTLE COLLECTION</span><h2>Your bag <em>({totalItems})</em></h2></div><button className="icon-button" onClick={() => setCartOpen(false)} aria-label="Close bag"><X/></button></div>{cart.length ? <><div className="cart-lines">{cart.map(item => <div className="cart-line" key={item.variant_id}><div className="cart-thumb"/><div className="cart-line-info"><strong>{item.name}</strong><span>{item.pack_label} · {formatKES(item.price_minor)}</span><div className="quantity-control"><button onClick={() => changeQty(item.variant_id, -1)} aria-label="Decrease quantity"><Minus size={13}/></button><span>{item.quantity}</span><button onClick={() => changeQty(item.variant_id, 1)} aria-label="Increase quantity"><Plus size={13}/></button></div></div><strong>{formatKES(item.price_minor * item.quantity)}</strong></div>)}</div><div className="cart-summary"><div><span>Subtotal</span><strong>{formatKES(subtotal)}</strong></div><p>Delivery or collection details will be confirmed with Winnie.</p><button className="button button-dark full-button" onClick={() => { setCartOpen(false); setCheckoutOpen(true); }}>Continue to checkout <ArrowRight size={16}/></button><button className="whatsapp-cart" onClick={whatsappOrder}>Prefer WhatsApp? Send your list <ArrowUpRight size={14}/></button></div></> : <div className="cart-empty"><ShoppingBag size={30}/><h3>Your bag is taking a breather.</h3><p>When something catches your eye, it'll be right here.</p><button className="button button-dark" onClick={() => { setCartOpen(false); document.querySelector('#shop')?.scrollIntoView({ behavior: 'smooth' }); }}>Explore the collection <ArrowRight size={16}/></button></div>}</aside></div>}

    {checkoutOpen && <div className="overlay" onMouseDown={e => e.target === e.currentTarget && setCheckoutOpen(false)}><div className="checkout-modal"><div className="drawer-heading"><div><span className="section-kicker">ALMOST AT YOUR TABLE</span><h2>Let's make it <em>yours.</em></h2></div><button className="icon-button" onClick={() => setCheckoutOpen(false)} aria-label="Close checkout"><X/></button></div>{orderResult ? <div className="order-success"><div className="success-icon"><Check/></div><h3>We've got your order.</h3><p>Your reference is <strong>{orderResult.order_number}</strong>. Winnie will be in touch to confirm the details.</p><button className="button button-dark" onClick={() => { setOrderResult(null); setCheckoutOpen(false); setCartOpen(false); }}>Lovely, thank you</button></div> : <form onSubmit={submitOrder} className="checkout-form"><label>Your name<input required minLength="2" value={orderForm.name} onChange={e => setOrderForm({ ...orderForm, name: e.target.value })} placeholder="How should we address you?"/></label><label>Phone number<input required value={orderForm.phone} onChange={e => setOrderForm({ ...orderForm, phone: e.target.value })} placeholder="07XX XXX XXX" inputMode="tel"/></label><label>Email <small>(optional)</small><input type="email" value={orderForm.email} onChange={e => setOrderForm({ ...orderForm, email: e.target.value })} placeholder="you@example.com"/></label><label>How would you like your rice?<select value={orderForm.delivery} onChange={e => setOrderForm({ ...orderForm, delivery: e.target.value })}><option value="collection" disabled={!storeSettings.collection_enabled}>I'll arrange collection</option><option value="delivery" disabled={!storeSettings.delivery_enabled}>I'd like delivery</option></select></label>{orderForm.delivery === 'delivery' && <><label>Delivery location<input required value={orderForm.address} onChange={e => setOrderForm({ ...orderForm, address: e.target.value })} placeholder="Town / area and directions"/></label>{storeSettings.delivery_areas && <p className="checkout-note">Delivery areas: {storeSettings.delivery_areas}</p>}{storeSettings.delivery_note && <p className="checkout-note">{storeSettings.delivery_note}</p>}</>}{orderForm.delivery === 'collection' && storeSettings.collection_instructions && <p className="checkout-note">{storeSettings.collection_instructions}</p>}<label>Anything else? <small>(optional)</small><textarea rows="2" value={orderForm.notes} onChange={e => setOrderForm({ ...orderForm, notes: e.target.value })} placeholder="Any helpful details for Winnie"/></label><div className="checkout-total"><span>Order subtotal</span><strong>{formatKES(subtotal)}</strong></div>{orderForm.delivery === 'delivery' && <div className="checkout-total"><span>Delivery fee estimate</span><strong>{deliveryEstimate.allowed ? formatKES(deliveryEstimate.feeMinor) : 'To be confirmed'}</strong></div>}<p className="checkout-note">No payment is collected at this stage. Winnie will confirm stock, delivery arrangements and the final amount with you.</p><button className="button button-dark full-button" type="submit" disabled={submitting || (orderForm.delivery === 'delivery' && !deliveryEstimate.allowed) || (orderForm.delivery === 'collection' && !storeSettings.collection_enabled)}>{submitting ? 'Sending your order...' : 'Place order request'} <ArrowRight size={16}/></button></form>}</div></div>}
  </div>;
}

function AdminSetup() {
  const [setupToken,setSetupToken]=useState('');
  const [email,setEmail]=useState('kathuriwinfred1984@gmail.com');
  const [password,setPassword]=useState('');
  const [confirm,setConfirm]=useState('');
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  useEffect(()=>{const token=new URLSearchParams(window.location.hash.slice(1)).get('setup');setSetupToken(token||'');window.history.replaceState(null,'',window.location.pathname);},[]);
  const submit=async e=>{e.preventDefault();setMessage('');if(!setupToken){setMessage('This secure setup link is missing its one-time token. Ask the store administrator for a fresh link.');return;}if(password!==confirm){setMessage('The passwords do not match.');return;}setBusy(true);try{const r=await fetch('/api/auth/setup',{method:'POST',headers:{'Content-Type':'application/json','X-Setup-Token':setupToken},body:JSON.stringify({email,password})});const d=await r.json();if(!r.ok)throw new Error(d.error||'Could not create the owner account.');setMessage('Owner account created. You can now sign in.');setTimeout(()=>window.location.assign('/admin'),900);}catch(err){setMessage(err.message);}finally{setBusy(false);}};
  return <div className="admin-login"><a href="/" className="admin-back">← Back to store</a><div className="admin-login-card"><Brand/><div className="section-kicker">ONE-TIME OWNER SETUP</div><h1>Welcome, <em>Winnie.</em></h1><p>Create the first private administrator account. Use a unique password of at least 14 characters.</p><form onSubmit={submit}><label>Owner email<input required type="email" value={email} onChange={e=>setEmail(e.target.value)}/></label><label>Create password<input required type="password" minLength="14" maxLength="128" autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 14 characters"/></label><label>Confirm password<input required type="password" minLength="14" maxLength="128" autoComplete="new-password" value={confirm} onChange={e=>setConfirm(e.target.value)}/></label>{message&&<div className="form-error">{message}</div>}<button className="button button-dark full-button" disabled={busy}>{busy?'Creating secure account…':'Create owner account'} <ArrowRight size={16}/></button></form><small>This invitation works once only. Do not forward the setup link to anyone else.</small></div></div>;
}

function Admin() {
  const [status, setStatus] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [user, setUser] = useState(null);
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [tab, setTab] = useState('overview');
  const [productForm, setProductForm] = useState({ name: '', description: '', pack_label: '', price: '', stock: '' });
  const [imageFile, setImageFile] = useState(null);
  const load = async () => { const r = await fetch('/api/admin/overview'); if (r.ok) { const d = await r.json(); setUser(d.user); setProducts(d.products || []); setOrders(d.orders || []); } else setUser(null); };
  useEffect(() => { load(); }, []);
  const login = async e => { e.preventDefault(); setBusy(true); setStatus(''); try { const r = await fetch('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) }); const d = await r.json(); if (!r.ok) throw new Error(d.error || 'Unable to sign in'); await load(); } catch (err) { setStatus(err.message); } finally { setBusy(false); } };
  const createProduct = async e => { e.preventDefault(); setBusy(true); setStatus(''); try { let image_key; if (imageFile) { const form = new FormData(); form.append('image', imageFile); const upload = await fetch('/api/admin/uploads', { method: 'POST', headers: csrfHeaders(), body: form }); const uploaded = await upload.json(); if (!upload.ok) throw new Error(uploaded.error || 'Image upload failed'); image_key = uploaded.image_key; } const r = await fetch('/api/admin/products', { method: 'POST', headers: { 'Content-Type': 'application/json', ...csrfHeaders() }, body: JSON.stringify({ ...productForm, price_minor: Math.round(Number(productForm.price) * 100), stock: Number(productForm.stock), image_key }) }); const d = await r.json(); if (!r.ok) throw new Error(d.error || 'Could not save product'); setProductForm({ name: '', description: '', pack_label: '', price: '', stock: '' }); setImageFile(null); await load(); setStatus('Product saved.'); } catch (err) { setStatus(err.message); } finally { setBusy(false); } };
  if (!user) return <div className="admin-login"><a href="/" className="admin-back">← Back to store</a><div className="admin-login-card"><Brand/><div className="section-kicker">STORE MANAGEMENT</div><h1>Welcome <em>back.</em></h1><p>Sign in to manage your rice collection and orders.</p><form onSubmit={login}><label>Email address<input required type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="Store admin email"/></label><label>Password<input required type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Your password"/></label>{status && <div className="form-error">{status}</div>}<button className="button button-dark full-button" disabled={busy}>{busy ? 'Signing in...' : 'Sign in securely'} <ArrowRight size={16}/></button></form><small>Admin access is invitation-only. If this is your first setup, use the secure provisioning instructions in the project README.</small></div></div>;
  return <div className="admin-layout"><aside className="admin-sidebar"><Brand light/><div className="admin-label">WORKSPACE</div>{['overview', 'products', 'orders', 'settings'].map(t => <button className={tab === t ? 'admin-nav active' : 'admin-nav'} onClick={() => setTab(t)} key={t}>{t[0].toUpperCase() + t.slice(1)}</button>)}<a className="admin-store-link" href="/">← View storefront</a></aside><main className="admin-main"><div className="admin-top"><div><span className="section-kicker">WINNIE'S STORE / ADMIN</span><h1>{tab === 'overview' ? 'A good day to grow.' : tab === 'products' ? 'Your rice collection.' : tab === 'orders' ? 'Orders & customers.' : 'Store policies & delivery.'}</h1></div><button className="button button-outline" onClick={async () => { await fetch('/api/auth/logout', { method: 'POST', headers: csrfHeaders() }); setUser(null); }}>Sign out</button></div>{status && <p className="admin-status">{status}</p>}{tab === 'overview' && <><div className="admin-stats"><div><span>LIVE PRODUCTS</span><strong>{products.length}</strong></div><div><span>ORDERS TO REVIEW</span><strong>{orders.filter(o => o.status === 'pending_confirmation').length}</strong></div><div><span>ORDER HISTORY</span><strong>{orders.length}</strong></div></div><div className="admin-panel"><div className="admin-panel-heading"><div><span className="section-kicker">THE LATEST</span><h2>Recent orders</h2></div><button onClick={() => setTab('orders')}>View all <ArrowRight size={14}/></button></div>{orders.length ? <AdminOrders orders={orders.slice(0, 5)}/> : <p className="admin-empty">No orders just yet. Your first customer is on the way.</p>}</div><div className="admin-panel"><div className="admin-panel-heading"><div><span className="section-kicker">READY FOR THE SHELF</span><h2>Products</h2></div><button onClick={() => setTab('products')}>Manage products <ArrowRight size={14}/></button></div>{products.length ? <p className="admin-empty">{products.length} product variants are in your catalogue.</p> : <p className="admin-empty">Add your first rice product and its pack sizes to open the shop.</p>}</div></>}{tab === 'products' && <div className="admin-columns"><div className="admin-panel"><div className="section-kicker">ADD TO YOUR CATALOGUE</div><h2>New product variant</h2><form className="admin-product-form" onSubmit={createProduct}><label>Product name<input required value={productForm.name} onChange={e => setProductForm({ ...productForm, name: e.target.value })} placeholder="e.g. Premium Pishori"/></label><label>Pack size / label<input required value={productForm.pack_label} onChange={e => setProductForm({ ...productForm, pack_label: e.target.value })} placeholder="e.g. 5 kg"/></label><label>Description<textarea value={productForm.description} onChange={e => setProductForm({ ...productForm, description: e.target.value })} rows="3"/></label><label>Product photo <small>(JPEG, PNG, WebP or AVIF · max 5 MB)</small><input type="file" accept="image/jpeg,image/png,image/webp,image/avif" onChange={e => setImageFile(e.target.files?.[0] || null)}/></label><div className="admin-form-row"><label>Price (KSh)<input required type="number" min="0.01" step="0.01" value={productForm.price} onChange={e => setProductForm({ ...productForm, price: e.target.value })}/></label><label>Stock units<input required type="number" min="0" step="1" value={productForm.stock} onChange={e => setProductForm({ ...productForm, stock: e.target.value })}/></label></div><button className="button button-dark" disabled={busy}>Save product <ArrowRight size={16}/></button></form></div><div className="admin-panel"><div className="section-kicker">CURRENT LISTING</div><h2>Published products</h2>{products.length ? products.map(p => <AdminVariantEditor key={p.variant_id} product={p} onSaved={load} />) : <p className="admin-empty">Nothing here yet.</p>}</div></div>}{tab === 'orders' && <div className="admin-panel"><div className="section-kicker">CUSTOMER REQUESTS</div><h2>All orders</h2>{orders.length ? <AdminOrders orders={orders}/> : <p className="admin-empty">No customer orders yet.</p>}</div>}{tab === 'settings' && <AdminSettings/>}</main></div>;
}
function AdminSettings() {
  const [settings, setSettings] = useState({ delivery_enabled:false, collection_enabled:true, delivery_fee_kes:'', free_delivery_threshold_kes:'', delivery_areas:'', delivery_note:'', collection_instructions:'', business_hours:'', returns_policy:'', privacy_policy:'', terms:'' });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  useEffect(() => { fetch('/api/admin/settings').then(r => r.json()).then(d => { if (d.settings) setSettings(d.settings); }).catch(() => setMessage('Could not load store settings.')); }, []);
  const set = (key,value) => setSettings(current => ({...current,[key]:value}));
  const save = async e => { e.preventDefault(); setBusy(true); setMessage(''); try { const r=await fetch('/api/admin/settings',{method:'PUT',headers:{'Content-Type':'application/json',...csrfHeaders()},body:JSON.stringify(settings)}); const d=await r.json(); if(!r.ok) throw new Error(d.error||'Could not save settings.'); setSettings(d.settings); setMessage('Store settings saved.'); } catch(err) { setMessage(err.message); } finally { setBusy(false); } };
  return <div className="admin-panel"><div className="section-kicker">BUSINESS CONFIGURATION</div><h2>Delivery, collection & policies</h2><p className="admin-empty">Only enter confirmed business information. Delivery stays disabled until you set a real fee. Nothing is pre-filled with invented prices, locations or policy claims.</p><form className="admin-product-form" onSubmit={save}>
    <div className="admin-form-row"><label className="admin-check"><input type="checkbox" checked={settings.collection_enabled} onChange={e=>set('collection_enabled',e.target.checked)}/> Enable customer collection</label><label className="admin-check"><input type="checkbox" checked={settings.delivery_enabled} onChange={e=>set('delivery_enabled',e.target.checked)}/> Enable delivery</label></div>
    <div className="admin-form-row"><label>Delivery fee (KSh, whole number)<input type="number" min="0" step="1" value={settings.delivery_fee_kes} onChange={e=>set('delivery_fee_kes',e.target.value)} placeholder="Enter confirmed fee"/></label><label>Free delivery from (KSh, optional)<input type="number" min="0" step="1" value={settings.free_delivery_threshold_kes} onChange={e=>set('free_delivery_threshold_kes',e.target.value)} placeholder="Optional threshold"/></label></div>
    <label>Delivery areas / towns<textarea rows="3" value={settings.delivery_areas} onChange={e=>set('delivery_areas',e.target.value)} placeholder="List the areas Winnie actually serves"/></label>
    <label>Delivery arrangements<textarea rows="3" value={settings.delivery_note} onChange={e=>set('delivery_note',e.target.value)} placeholder="Delivery timelines, handover and coordination details"/></label>
    <label>Collection instructions<textarea rows="3" value={settings.collection_instructions} onChange={e=>set('collection_instructions',e.target.value)} placeholder="Confirmed collection point and arrangements"/></label>
    <label>Business hours<textarea rows="2" value={settings.business_hours} onChange={e=>set('business_hours',e.target.value)} placeholder="Actual days and hours"/></label>
    <label>Returns & refunds policy<textarea rows="4" value={settings.returns_policy} onChange={e=>set('returns_policy',e.target.value)} placeholder="Enter the business-approved policy"/></label>
    <label>Privacy policy<textarea rows="4" value={settings.privacy_policy} onChange={e=>set('privacy_policy',e.target.value)} placeholder="Explain how customer details are used and protected"/></label>
    <label>Terms of sale<textarea rows="4" value={settings.terms} onChange={e=>set('terms',e.target.value)} placeholder="Enter the business-approved terms"/></label>
    {message && <p className="admin-status">{message}</p>}<button className="button button-dark" disabled={busy}>{busy?'Saving…':'Save store settings'} <ArrowRight size={16}/></button>
  </form></div>;
}

function AdminVariantEditor({ product, onSaved }) {
  const [editing,setEditing]=useState(false);
  const [busy,setBusy]=useState(false);
  const [name,setName]=useState(product.name);
  const [description,setDescription]=useState(product.description||'');
  const [pack,setPack]=useState(product.pack_label);
  const [price,setPrice]=useState(String(product.price_minor/100));
  const [stock,setStock]=useState(String(product.stock));
  const [active,setActive]=useState(true);
  const [error,setError]=useState('');
  const save=async e=>{e.preventDefault();setBusy(true);setError('');try{const r=await fetch('/api/admin/variants/'+product.variant_id,{method:'PUT',headers:{'Content-Type':'application/json',...csrfHeaders()},body:JSON.stringify({name,description,pack_label:pack,price_minor:Math.round(Number(price)*100),stock:Number(stock),is_active:active})});const d=await r.json();if(!r.ok)throw new Error(d.error||'Could not update product pack.');setEditing(false);await onSaved();}catch(err){setError(err.message);}finally{setBusy(false);}};
  return <div className="admin-product-row admin-variant-editor"><div><strong>{product.name} · {product.pack_label}</strong><small>{product.stock} in stock · {formatKES(product.price_minor)}</small>{product.image_url&&<small>Product photograph uploaded</small>}</div><button className="button button-outline" type="button" onClick={()=>setEditing(!editing)}>{editing?'Close':'Edit pack'}</button>{editing&&<form className="admin-product-form admin-variant-form" onSubmit={save}><label>Product name<input value={name} onChange={e=>setName(e.target.value)} required/></label><label>Description<textarea rows="2" value={description} onChange={e=>setDescription(e.target.value)}/></label><div className="admin-form-row"><label>Pack size<input value={pack} onChange={e=>setPack(e.target.value)} required/></label><label>Price (KSh)<input type="number" min="0.01" step="0.01" value={price} onChange={e=>setPrice(e.target.value)} required/></label><label>Stock<input type="number" min="0" step="1" value={stock} onChange={e=>setStock(e.target.value)} required/></label></div><label className="admin-check"><input type="checkbox" checked={active} onChange={e=>setActive(e.target.checked)}/> Pack is active</label>{error&&<p className="form-error">{error}</p>}<button className="button button-dark" disabled={busy}>{busy?'Saving…':'Save changes'}</button></form>}</div>;
}

function AdminOrders({ orders }) {
  const [rows, setRows] = useState(orders);
  const [error, setError] = useState('');
  useEffect(() => setRows(orders), [orders]);
  const changeStatus = async (id, status) => {
    setError('');
    try {
      const response = await fetch(`/api/admin/orders/${id}/status`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...csrfHeaders() }, body: JSON.stringify({ status }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not update order.');
      setRows(current => current.map(row => row.id === id ? { ...row, status } : row));
    } catch (err) { setError(err.message); }
  };
  return <><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>REFERENCE</th><th>CUSTOMER</th><th>FULFILMENT</th><th>DATE</th><th>STATUS / UPDATE</th><th>TOTAL</th></tr></thead><tbody>{rows.map(o => <tr key={o.id}><td>{o.order_number}</td><td><strong>{o.customer_name}</strong><br/><a href={"tel:" + o.customer_phone}>{o.customer_phone}</a>{o.customer_email && <><br/><a href={"mailto:" + o.customer_email}>{o.customer_email}</a></>}</td><td>{(() => { const fulfillment = orderFulfillmentSummary(o); return <><strong>{fulfillment.method}</strong><br/><span>{fulfillment.address}</span>{o.customer_notes && <><br/><small>Note: {o.customer_notes}</small></>}</>; })()}</td><td>{new Date(o.created_at).toLocaleDateString('en-KE')}</td><td><select className="order-status-select" value={o.status} onChange={e => changeStatus(o.id, e.target.value)} disabled={!nextOrderStatuses(o.status).length}><option value={o.status}>{o.status.replaceAll('_', ' ')}</option>{nextOrderStatuses(o.status).map(status => <option value={status} key={status}>{status.replaceAll('_', ' ')}</option>)}</select></td><td>{formatKES(o.total_minor)}</td></tr>)}</tbody></table></div>{error && <p className="admin-status">{error}</p>}</>;
}

if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));

const isSetup = window.location.pathname === '/admin/setup';
const isAdmin = window.location.pathname.startsWith('/admin');
createRoot(document.getElementById('root')).render(isSetup ? <AdminSetup/> : isAdmin ? <Admin/> : <App/>);
