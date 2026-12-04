// Static site generator for heyaipeople.site (low poly asset store). Usage: node build.js
const fs = require("fs"), path = require("path");
const S = __dirname, D = path.join(S, "dist");
const cfg = JSON.parse(fs.readFileSync(path.join(S, "packs.json"), "utf8"));
const site = cfg.site, U = site.url, V = "1";
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const data = slug => JSON.parse(fs.readFileSync(path.join(S, "data", slug + ".json"), "utf8"));
const packs = cfg.packs.map(p => ({ ...p, d: data(p.slug) }));
const free = { ...cfg.free, d: data(cfg.free.slug) };
const tris = d => d.items.reduce((a, i) => a + i.tris, 0);
const kb = b => (b / 1024 / 1024).toFixed(1) + " MB";
const wa = t => `https://wa.me/${site.whatsapp}?text=${encodeURIComponent(t)}`;

const CSS = `:root{--bg:#0f0f0f;--s1:#171717;--s2:#1f1f1f;--ink:#fafafa;--mut:#a3a3a3;--mut2:#737373;--line:rgba(255,255,255,.12);--acc:#ff8a3d;--acc-ink:#1a0d03;--r1:6px;--r2:10px;--r3:16px;font-family:'Plus Jakarta Sans',system-ui,-apple-system,sans-serif;color-scheme:dark}
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}body{margin:0;background:var(--bg);color:var(--ink);font-size:16px;line-height:1.55}
::selection{background:var(--acc);color:var(--acc-ink)}a{color:inherit}img{max-width:100%;height:auto;display:block}
.w{max-width:1180px;margin:0 auto;padding:0 20px}
header{border-bottom:1px solid var(--line)}header .w{display:flex;align-items:center;justify-content:space-between;height:64px;gap:16px}
.logo{font-weight:800;text-decoration:none;letter-spacing:-.02em;font-size:18px}.logo b{color:var(--acc)}
nav{display:flex;gap:18px;font-size:14px}nav a{text-decoration:none;color:var(--mut)}nav a:hover,nav a[aria-current]{color:var(--ink)}
h1,h2,h3{letter-spacing:-.02em;line-height:1.12;text-wrap:balance;margin:0}
h1{font-size:clamp(32px,5vw,52px);font-weight:800}h2{font-size:clamp(22px,3vw,30px);font-weight:700}h3{font-size:18px;font-weight:700}
p{text-wrap:pretty;margin:0}.mut{color:var(--mut)}.small{font-size:14px}
.btn{display:inline-flex;align-items:center;gap:8px;min-height:46px;padding:0 20px;border-radius:var(--r2);font-weight:700;text-decoration:none;border:1px solid var(--line);background:var(--s2);color:var(--ink);transition:transform .14s cubic-bezier(.23,1,.32,1),background .14s;cursor:pointer;font:inherit;font-weight:700}
.btn:active{transform:scale(.97)}.btn.p{background:var(--acc);color:var(--acc-ink);border-color:var(--acc)}
.btn[aria-disabled=true]{opacity:.55;cursor:not-allowed}
@media (hover:hover) and (pointer:fine){.btn:hover{transform:translateY(-1px)}.btn.p:hover{background:#ff9b57}}
:focus-visible{outline:2px solid var(--acc);outline-offset:2px}
.hero{display:grid;grid-template-columns:1fr 1.05fr;gap:40px;align-items:center;padding:48px 0 40px}
.hero p.lead{font-size:18px;color:var(--mut);margin:16px 0 24px;max-width:52ch}.row{display:flex;gap:12px;flex-wrap:wrap}
.hero figure{margin:0;border-radius:var(--r3);overflow:hidden;border:1px solid var(--line);box-shadow:0 1px 2px rgba(0,0,0,.4),0 24px 60px -24px rgba(0,0,0,.7)}
.ai{display:inline-block;font-size:13px;color:var(--mut);border:1px solid var(--line);border-radius:var(--r1);padding:4px 10px;margin-bottom:14px}
.ai b{color:var(--acc);font-weight:700}
.sec{padding:28px 0}.sec-h{display:flex;justify-content:space-between;align-items:baseline;gap:12px;margin-bottom:16px}
.cards{display:grid;grid-template-columns:repeat(3,1fr);gap:18px}
.card{display:block;text-decoration:none;background:var(--s1);border:1px solid var(--line);border-radius:var(--r3);overflow:hidden;transition:transform .16s cubic-bezier(.23,1,.32,1)}
.card .im{overflow:hidden;aspect-ratio:4/3}.card img{width:100%;height:100%;object-fit:cover;transition:transform .3s cubic-bezier(.23,1,.32,1)}
.card .b{padding:14px 16px 16px}.card .m{display:flex;justify-content:space-between;align-items:center;margin-top:8px;font-size:14px;color:var(--mut)}
.price{font-weight:800;color:var(--ink);font-variant-numeric:tabular-nums}
@media (hover:hover) and (pointer:fine){.card:hover{transform:translateY(-2px)}.card:hover img{transform:scale(1.03)}}
.free{display:grid;grid-template-columns:200px 1fr auto;gap:22px;align-items:center;background:var(--s1);border:1px solid var(--line);border-radius:var(--r3);padding:18px;margin:12px 0 36px}
.free img{border-radius:var(--r2)}
footer{border-top:1px solid var(--line);padding:24px 0 40px;font-size:14px;color:var(--mut)}footer .w{display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap}footer a{color:var(--mut)}
.crumb{font-size:14px;color:var(--mut);padding:18px 0 6px}.crumb a{color:var(--mut)}
.pp{display:grid;grid-template-columns:1.25fr 1fr;gap:36px;padding:10px 0 40px;align-items:start}
.main{border-radius:var(--r3);overflow:hidden;border:1px solid var(--line);background:var(--s1);aspect-ratio:4/3;display:flex;align-items:center;justify-content:center}
.main img{width:100%;height:100%;object-fit:contain}
.thumbs{display:grid;grid-template-columns:repeat(8,1fr);gap:8px;margin-top:10px}
.thumbs button{padding:0;border:1px solid var(--line);border-radius:var(--r1);overflow:hidden;background:var(--s1);cursor:pointer;aspect-ratio:1}
.thumbs button[aria-current=true]{border-color:var(--acc)}.thumbs img{width:100%;height:100%;object-fit:cover}
.info h1{font-size:clamp(28px,3.4vw,40px)}.info .short{color:var(--mut);margin:12px 0 18px}
.buy{display:grid;gap:10px;margin:18px 0}.buy .big{font-size:28px;font-weight:800;font-variant-numeric:tabular-nums}
.spec{display:grid;grid-template-columns:auto 1fr;gap:6px 16px;font-size:14px;margin:18px 0;padding:14px 16px;border:1px solid var(--line);border-radius:var(--r2)}
.spec dt{color:var(--mut)}.spec dd{margin:0}
details{border-top:1px solid var(--line);padding:12px 0}summary{cursor:pointer;font-weight:700;list-style:none}summary::-webkit-details-marker{display:none}summary::after{content:" +";color:var(--acc)}details[open] summary::after{content:" \\2212"}
details p,details table{margin-top:10px}table{width:100%;border-collapse:collapse;font-size:14px;font-variant-numeric:tabular-nums}td,th{text-align:left;padding:6px 4px;border-bottom:1px solid var(--line)}th{color:var(--mut);font-weight:600}
.note{font-size:13px;color:var(--mut2)}.lic{max-width:70ch;padding:10px 0 40px}.lic pre{white-space:pre-wrap;font-family:inherit;color:var(--mut)}
@media (max-width:860px){.hero figure{display:none}.hero,.pp{grid-template-columns:1fr}.hero{padding-top:28px}.cards{grid-template-columns:1fr 1fr}.free{grid-template-columns:1fr}.thumbs{grid-template-columns:repeat(4,1fr)}}
@media (max-width:560px){.cards{grid-template-columns:1fr}nav{gap:12px}nav .hide-s{display:none}}
@media (prefers-reduced-motion:reduce){*{transition-duration:.01ms!important}}`;

const FONT = `<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;700;800&display=swap" media="print" onload="this.media='all'"><noscript><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;700;800&display=swap"></noscript>`;

function layout({ title, desc, pathUrl, img, body, ld, active }) {
  const url = U + pathUrl;
  const nav = [["/#packs", "Packs", "packs"], ["/free-pack/", "Free pack", "free"], ["/license/", "License", "license"]];
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><link rel="canonical" href="${url}">
<meta property="og:type" content="website"><meta property="og:site_name" content="${site.name}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${url}"><meta property="og:image" content="${U}${img}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image"><meta name="theme-color" content="#0f0f0f"><link rel="icon" href="/favicon.svg" type="image/svg+xml">
${FONT}<link rel="stylesheet" href="/style.css?v=${V}">${ld ? `<script type="application/ld+json">${JSON.stringify(ld)}</script>` : ""}</head><body>
<header><div class="w"><a class="logo" href="/">Hey AI <b>People</b></a><nav aria-label="Main">${nav.map(([h, t, k]) => `<a href="${h}"${k === active ? ' aria-current="page"' : ""}>${t}</a>`).join("")}</nav></div></header>
<main class="w">${body}</main>
<footer><div class="w"><span>© ${new Date().getFullYear()} ${site.name}. Low poly game assets, AI-assisted and cleaned in Blender.</span><span><a href="mailto:${site.email}">${site.email}</a> · <a href="/license/">License</a></span></div></footer>
</body></html>`;
}

function buyBlock(p) {
  const btns = [];
  if (p.itch) btns.push(`<a class="btn p" href="${esc(p.itch)}" rel="noopener">Buy on itch.io · $${p.price}</a>`);
  if (p.gumroad) btns.push(`<a class="btn${btns.length ? "" : " p"}" href="${esc(p.gumroad)}" rel="noopener">Buy on Gumroad · $${p.price}</a>`);
  if (!btns.length) btns.push(`<span class="btn p" aria-disabled="true">Coming soon on itch.io</span><a class="btn" href="/free-pack/">Get the free pack while you wait</a>`);
  return `<div class="buy"><div class="big">$${p.price} <span class="small mut">USD</span></div>${btns.join("")}
<p class="note">Paying from Indonesia? <a href="${wa(`Halo Hey AI People, saya mau beli ${p.title} ($${p.price}) pakai QRIS.`)}" rel="noopener">Pay with QRIS via WhatsApp</a>.</p></div>`;
}

function contentsTable(d) {
  return `<table><thead><tr><th>Model</th><th>Tris</th><th>Size (m)</th></tr></thead><tbody>${d.items.map(i => `<tr><td>${esc(i.name)}</td><td>${i.tris}</td><td>${i.size_m.join(" × ")}</td></tr>`).join("")}</tbody></table>`;
}

function gallery(p) {
  const imgs = p.d.images, base = `/img/${p.slug}/`;
  const alt = (f, k) => k === 0 ? `${p.title} overview render` : f.startsWith("pin") ? `${p.title} vertical preview` : `${f.replace(/^\d+-|\.webp$/g, "").replace(/([a-z])([A-Z])/g, "$1 $2")} low poly model render`;
  const th = f => f.startsWith("pin") ? base + f : base + f.replace(".webp", "-t.webp");
  return `<div><div class="main"><img id="mainImg" src="${base + imgs[0]}" alt="${esc(alt(imgs[0], 0))}" width="1200" height="900" fetchpriority="high"></div>
<div class="thumbs">${imgs.map((f, k) => `<button type="button" data-src="${base + f}" data-alt="${esc(alt(f, k))}" aria-label="Show image ${k + 1}"${k ? "" : ' aria-current="true"'}><img src="${th(f)}" alt="" loading="lazy" width="160" height="120"></button>`).join("")}</div></div>
<script>document.querySelectorAll('.thumbs button').forEach(b=>b.onclick=()=>{const m=document.getElementById('mainImg');m.src=b.dataset.src;m.alt=b.dataset.alt;document.querySelectorAll('.thumbs button').forEach(x=>x.removeAttribute('aria-current'));b.setAttribute('aria-current','true')})</script>`;
}

function packPage(p) {
  const d = p.d, img = `/img/${p.slug}/og.jpg`;
  const ld = { "@context": "https://schema.org", "@type": "Product", name: p.title, description: p.desc, image: [U + `/img/${p.slug}/${d.images[0]}`, U + img], brand: { "@type": "Brand", name: site.name }, category: "3D game assets" };
  const buyUrl = p.itch || p.gumroad;
  if (buyUrl) ld.offers = { "@type": "Offer", price: String(p.price), priceCurrency: "USD", availability: "https://schema.org/InStock", url: buyUrl };
  const body = `<div class="crumb"><a href="/">Home</a> / <a href="/#packs">Packs</a> / ${esc(p.title)}</div>
<div class="pp">${gallery(p)}<div class="info"><span class="ai"><b>AI-assisted</b>, cleaned in Blender</span><h1>${esc(p.title)}</h1><p class="short">${esc(p.short)}</p>
${buyBlock(p)}
<dl class="spec"><dt>Models</dt><dd>${d.items.length}</dd><dt>Triangles</dt><dd>${tris(d).toLocaleString("en-US")} total</dd><dt>Formats</dt><dd>FBX, GLB (glTF 2.0), .blend</dd><dt>Scale</dt><dd>1 unit = 1 meter, pivot at bottom center</dd><dt>Materials</dt><dd>Flat colors, no texture maps</dd><dt>Engines</dt><dd>Any engine that imports FBX or glTF, such as Unity, Godot, Unreal and Roblox Studio</dd><dt>Download</dt><dd>${kb(d.zipBytes)} ZIP</dd><dt>License</dt><dd><a href="/license/">Royalty-free for games and apps</a></dd></dl>
<details><summary>Read the full description</summary><p class="mut">${esc(p.desc)}</p><p class="mut">How it was made: the models were generated with AI-assisted procedural scripts, then checked and cleaned in Blender (scale, pivots, flat shading, export settings). The renders on this page are of the exact files you download.</p></details>
<details><summary>What's inside (${d.items.length} models)</summary>${contentsTable(d)}</details></div></div>`;
  return layout({ title: `${p.seoTitle} | ${site.name}`, desc: `${p.short} FBX, GLB and Blend files, meter scale, flat colors. $${p.price}. AI-assisted, cleaned in Blender.`, pathUrl: `/packs/${p.slug}/`, img, body, ld, active: "packs" });
}

function home() {
  const f = packs[0];
  const body = `<section class="hero"><div><span class="ai"><b>AI-assisted</b>, cleaned in Blender</span><h1>Low poly game assets for indie devs</h1>
<p class="lead">Stylized props and environment kits in FBX, GLB and Blend. Meter scale, clean pivots, flat colors. Ready for your next game jam.</p>
<div class="row"><a class="btn p" href="#packs">Browse packs</a><a class="btn" href="/free-pack/">Get the free pack</a></div></div>
<figure><img src="/img/${f.slug}/${f.d.images[0]}" alt="${esc(f.title)} overview render" width="1200" height="900" fetchpriority="high"></figure></section>
<section class="sec" id="packs"><div class="sec-h"><h2>Asset packs</h2><span class="small mut">Prices in USD</span></div><div class="cards">
${packs.map(p => `<a class="card" href="/packs/${p.slug}/"><div class="im"><img src="/img/${p.slug}/${p.d.images[0]}" alt="${esc(p.title)}" loading="lazy" width="1200" height="900"></div><div class="b"><h3>${esc(p.title)}</h3><div class="m"><span>${p.d.items.length} models · FBX, GLB, Blend</span><span class="price">$${p.price}</span></div></div></a>`).join("")}
</div></section>
<section class="free"><img src="/img/${free.slug}/${free.d.images[0].replace(".webp", "-t.webp")}" alt="${esc(free.title)} preview" width="320" height="240" loading="lazy"><div><h2>Free starter pack</h2><p class="mut">${esc(free.short)}</p></div><a class="btn p" href="/free-pack/">Get it free</a></section>`;
  return layout({ title: `Low Poly Game Assets for Unity, Godot & Unreal | ${site.name}`, desc: "Stylized low poly 3D asset packs for indie games: medieval props, autumn forest and dungeon kits in FBX, GLB and Blend. Free starter pack available.", pathUrl: "/", img: `/img/${f.slug}/og.jpg`, body, ld: { "@context": "https://schema.org", "@type": "Organization", name: site.name, url: U + "/", email: site.email }, active: "" });
}

function freePage() {
  const d = free.d, zip = "/downloads/heyaipeople-free-low-poly-starter-pack.zip";
  const list = site.freeListUrl ? `<a class="btn" href="${esc(site.freeListUrl)}" rel="noopener">Join the email list for new packs</a>` : "";
  const body = `<div class="crumb"><a href="/">Home</a> / Free pack</div>
<div class="pp"><div><div class="main"><img src="/img/${free.slug}/${d.images[0]}" alt="${esc(free.title)} overview render" width="1200" height="900" fetchpriority="high"></div></div>
<div class="info"><span class="ai"><b>AI-assisted</b>, cleaned in Blender</span><h1>${esc(free.title)}</h1><p class="short">${esc(free.desc)}</p>
<div class="buy"><a class="btn p" href="${zip}" download>Download free (${kb(d.zipBytes)})</a>${list}</div>
<dl class="spec"><dt>Models</dt><dd>${d.items.length}</dd><dt>Formats</dt><dd>FBX, GLB (glTF 2.0), .blend</dd><dt>License</dt><dd><a href="/license/">Same as paid packs</a></dd></dl>
<details><summary>What's inside</summary>${contentsTable(d)}</details></div></div>`;
  return layout({ title: `${free.seoTitle} | ${site.name}`, desc: `${free.short} FBX, GLB and Blend files. AI-assisted, cleaned in Blender.`, pathUrl: "/free-pack/", img: `/img/${free.slug}/og.jpg`, body, active: "free" });
}

function licensePage() {
  const t = fs.readFileSync(path.join(S, "LICENSE.txt"), "utf8");
  return layout({ title: `License | ${site.name}`, desc: "License for Hey AI People low poly game assets: royalty-free use in commercial and personal games, no redistribution of the files.", pathUrl: "/license/", img: `/img/${packs[0].slug}/og.jpg`, body: `<div class="crumb"><a href="/">Home</a> / License</div><div class="lic"><h1>Asset license</h1><pre>${esc(t)}</pre></div>`, active: "license" });
}

function write(rel, s) { const f = path.join(D, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, s); }
fs.rmSync(D, { recursive: true, force: true });
fs.cpSync(path.join(S, "static"), D, { recursive: true });
write("style.css", CSS);
write("favicon.svg", `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#0f0f0f"/><path d="M14 44 32 14l18 30z" fill="#ff8a3d"/><path d="M32 14v30H14z" fill="#c4621f"/></svg>`);
write("index.html", home());
packs.forEach(p => write(`packs/${p.slug}/index.html`, packPage(p)));
write("free-pack/index.html", freePage());
write("license/index.html", licensePage());
const urls = ["/", ...packs.map(p => `/packs/${p.slug}/`), "/free-pack/", "/license/"];
const today = new Date().toISOString().slice(0, 10);
write("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${urls.map(u => { const p = packs.find(x => u.includes(x.slug)); return `<url><loc>${U}${u}</loc><lastmod>${today}</lastmod>${p ? p.d.images.map(i => `<image:image><image:loc>${U}/img/${p.slug}/${i}</image:loc></image:image>`).join("") : ""}</url>`; }).join("\n")}\n</urlset>\n`);
write("robots.txt", `User-agent: *\nAllow: /\nSitemap: ${U}/sitemap.xml\n`);
console.log("built", urls.length, "pages");
