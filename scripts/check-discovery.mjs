// Regression checks for metadata, crawl paths, and generated reading formats.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { essaySource } from './discovery-html.mjs';
import TurndownService from 'turndown';
const origin='https://davidgabeau.com';
const td=new TurndownService({headingStyle:'atx',bulletListMarker:'-'});
const read=p=>fs.readFile(p,'utf8');
const jsonld=s=>[...s.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m=>JSON.parse(m[1]));
const meta=(s,key)=>s.match(new RegExp(`<meta (?:name|property)="${key}" content="([^"]+)"`))?.[1];
const canonical=s=>s.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
const home=await read('index.html');
const nodes=jsonld(home)[0]['@graph'];
const person=nodes.find(n=>n['@id']===origin+'/#person');
assert.equal(person.name,'David Gabeau');assert(!person.founder);
assert.equal(person.worksFor['@id'],origin+'/#a16z');
assert.equal(nodes.find(n=>n['@type']==='ProfilePage').mainEntity['@id'],person['@id']);
assert(person.sameAs.includes('https://github.com/davidjgabeau'));
assert.equal(canonical(home),origin+'/');
const sitemap=await read('sitemap.xml');
const feed=await read('feed.xml');
const guide=await read('llms.txt');
const index=await read('writing/index.html');
let count=0;
for(const slug of await fs.readdir('writing')){
 const file=`writing/${slug}/index.html`;
 let s;try{s=await read(file);}catch{continue;}
 if((meta(s,'robots')||'').includes('noindex')){assert(!sitemap.includes(origin+'/writing/'+slug));continue;}
 const [a,breadcrumb]=jsonld(s);if(a['@type']!=='BlogPosting')continue;
 const url=origin+'/writing/'+slug;
 assert.equal(canonical(s),url);assert.equal(meta(s,'og:url'),url);
 assert.equal(a.author['@id'],person['@id']);assert.equal(a.author.url,origin+'/');
 assert.equal(a['@id'],url+'#article');assert.equal(breadcrumb['@type'],'BreadcrumbList');
 assert.equal((s.match(/<h1\b/g)||[]).length,1);
 assert(s.includes('rel="author"'));assert(s.includes('<time datetime="'+a.datePublished+'">'));
 assert(s.includes('href="/writing"'));assert(s.includes('href="/feed.xml"'));
 assert(Date.parse(a.datePublished)<=Date.parse(a.dateModified));
 assert(sitemap.includes('<loc>'+url+'</loc>'));assert(feed.includes('<id>'+url+'</id>'));
 assert(index.includes(`href="/writing/${slug}"`));assert(guide.includes(url));
 const body=essaySource(s);
 const expected=td.turndown(body.replace(/(href|src)="(\/[^\"]*)"/g,(_,attr,value)=>`${attr}="${origin}${value}"`));
 const md=await read(`writing/${slug}.md`);
 assert(md.includes('Canonical URL: '+url));assert(md.endsWith(expected+'\n'));
 // All local assets and reading links must resolve on disk before deployment.
 for(const [,value] of s.matchAll(/(?:href|src)="(\/[^\"#?]*)(?:[?#][^\"]*)?"/g)){
  if(value.startsWith('/api/'))continue;
  const clean=value.slice(1);let exists=false;
  for(const p of [clean||'index.html',path.join(clean,'index.html')]){try{await fs.access(p);exists=true;break;}catch{}}
  assert(exists,`Broken local reference in ${file}: ${value}`);
 }
 count++;
}
assert(count>=5);assert.equal((sitemap.match(/<url>/g)||[]).length,count+9);
// Cover visible text, share metadata, escaped characters and interactive labels.
const emDash = /\u2014|&(?:mdash|#0*8212|#x0*2014);?|\\u(?:2014|\{2014\})/i;
for(const file of ['primitives/index.html','primitives/study.js','primitives/study.css','zumi/index.html','zumi/voice/index.html','zumi/memory/index.html','zumi/continuity/index.html',
 'zumi/story.js','zumi/labs.js','zumi/story.css','zumi/labs.css',
 'writing/zumi-learnings/index.html','writing/why-expressive-voice-models-laugh-at-nothing/index.html']){
 assert.doesNotMatch(await read(file),emDash,'Em dash in '+file);
}
for(const file of ['index.html','zumi/index.html','zumi/memory/index.html','zumi/voice/index.html','zumi/continuity/index.html','llms.txt','sitemap.xml']){
 const value=await read(file);
 assert(!value.includes('/zumi/video-costs') && !/generation costs by|lower generation costs|90% lower AI/i.test(value), 'Retired public cost demo in '+file);
}
for (const slug of ['primitives','sse']) {
 const page=await read(slug+'/index.html');
 assert.equal(canonical(page),origin+'/'+slug);
 assert.equal(jsonld(page)[0].author['@id'],origin+'/#person');
 assert(home.includes('href="/'+slug+'"') && sitemap.includes('<loc>'+canonical(page)+'</loc>') && guide.includes(canonical(page)));
 await fs.access('.'+new URL(meta(page,'og:image')).pathname);
 for(const [,asset] of page.matchAll(/(?:src|poster|href)="(\/[^"#?]+)"/g)){
  if(path.extname(asset)) await fs.access('.'+asset);
 }
}
assert.match(home, /id="career-title"[^>]*><span[^>]*>Timeline<svg/);
for (const link of ['https://www.tiktok.com/tag/zumichat','https://www.producthunt.com/products/zumigames','https://blog.usetapestry.dev/p/introducing-zumi-20']) assert(home.includes('href="'+link+'"'));
const study=await read('zumi/index.html');
assert.equal(canonical(study),origin+'/zumi');
for(const slug of ['voice','memory','continuity']){
 const route='/zumi/'+slug, demo=await read(route.slice(1)+'/index.html');
 assert.equal(canonical(demo),origin+route);
 assert.equal(meta(demo,'og:url'),canonical(demo));
 assert.equal(jsonld(demo)[0].author['@id'],person['@id']);
 assert(study.includes('href="'+route+'"'));
 assert(sitemap.includes('<loc>'+canonical(demo)+'</loc>') && guide.includes(canonical(demo)));
 await fs.access('.'+new URL(meta(demo,'og:image')).pathname);
}
assert.equal(meta(study,'og:url'),canonical(study));
assert.equal(jsonld(study)[0].author['@id'],person['@id']);
assert(home.includes('href="/zumi"') && sitemap.includes('<loc>'+canonical(study)+'</loc>') && guide.includes(canonical(study)));
await fs.access('.'+new URL(meta(study,'og:image')).pathname);
for(const [,asset] of study.matchAll(/(?:src|poster|href)="(\/[^"#?]+)"/g)){
 if(path.extname(asset)) await fs.access('.'+asset);
}
// The public film and its text alternative must remain reachable from the profile.
const filmUrl=origin+'/ai-atlas-nyc';
const filmPage=await read('ai-atlas-nyc/index.html');
const filmNodes=jsonld(filmPage)[0]['@graph'];
const film=filmNodes.find(n=>n['@type']==='VideoObject');
assert.equal(filmNodes.find(n=>n['@type']==='WebPage').mainEntity['@id'],film['@id']);
assert.deepEqual(film,nodes.find(n=>n['@type']==='VideoObject'));
assert.equal(film.creator['@id'],person['@id']);
assert.equal(film.duration,'PT22S');
assert.equal(canonical(filmPage),filmUrl);
assert.equal(meta(filmPage,'og:url'),filmUrl);
assert(home.includes('href="/ai-atlas-nyc"') && sitemap.includes('<loc>'+filmUrl+'</loc>') && guide.includes(filmUrl));
for (const source of [home,filmPage]) {
  assert(source.includes('id="atlas-description"'));
  assert(source.includes('playsinline preload="none"'));
  assert(source.includes('src="/films/ai-atlas-nyc-mobile.mp4" media="(max-width: 760px)"'));
  await fs.access('films/ai-atlas-nyc-mobile.mp4');
  for (const [attr,link] of [['src',film.contentUrl],['poster',film.thumbnailUrl]]) {
    const {origin:base,pathname}=new URL(link);
    assert.equal(base,origin);
    assert(source.includes(attr+'="'+pathname+'"'));
    await fs.access('.'+pathname);
  }
  await fs.access('.'+new URL(meta(source,'og:image')).pathname);
}
await fs.access('.'+new URL(person.image).pathname);
for (const page of [home,sitemap,guide,await read('llms-full.txt')]) assert(!page.includes('/resume'), 'Keep résumé links out of public discovery');
assert(!sitemap.includes('/anthropic')&&!sitemap.includes('/portfolio')&&!sitemap.includes('/sample'));
assert(feed.includes('xmlns="http://www.w3.org/2005/Atom"'));
const api=await read('api/sitemap.js');assert.equal(JSON.parse(api.match(/const sitemap = (.*);/)[1]),sitemap);
const robots=await read('robots.txt');assert(robots.includes('User-agent: OAI-SearchBot\nAllow: /'));
const config=JSON.parse(await read('vercel.json'));assert(!config.rewrites.some(r=>r.source==='/sitemap.xml'));
assert(config.headers.some(r=>r.source==='/writing/:slug.md'&&r.headers.some(h=>h.key==='X-Robots-Tag'&&h.value==='noindex')));
console.log(`Discovery checks passed: homepage, ${count} published essays, canonical links, author graph, sitemap/API parity, feed, Markdown fidelity, and local assets.`);
