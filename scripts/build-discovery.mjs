// Build crawlable indexes and plain-text companions from canonical HTML.
// No network calls. Run on every deployment so discovery files cannot drift.
import fs from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import TurndownService from 'turndown';
import { resumeMetadata } from '../lib/resume-page.js';
import { origin, essaySource, mediaFor } from './discovery-html.mjs';
const personId=origin+'/#person';
const siteId=origin+'/#website';
const td=new TurndownService({headingStyle:'atx',bulletListMarker:'-'});
const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
// Deployments may have no Git history or only a shallow checkout. Retain the
// committed dates in that case instead of silently reverting to publication dates.
const prior = await fs.readFile('sitemap.xml','utf8').catch(()=> '');
const saved = new Map([...prior.matchAll(/<url>\s*<loc>([^<]+)<\/loc>\s*<lastmod>([^<]+)<\/lastmod>/g)].map(m=>[m[1],m[2]]));
let fullHistory=false;
try { fullHistory=execFileSync('git',['rev-parse','--is-shallow-repository'],{encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim()==='false'; } catch {}
function modified(file){
 if (!fullHistory) return null;
 // Real Git timestamps; never advance a date merely because the feed was fetched.
 try{return execFileSync('git',['log','-1','--format=%cI','--',file],{encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim()||null;}catch{return null;}
}
const homepage=await fs.readFile('index.html','utf8');
const posts=[];
for(const slug of await fs.readdir('writing')){
 const file=`writing/${slug}/index.html`;
 let html;try{html=await fs.readFile(file,'utf8');}catch{continue;}
 if(/name="robots"[^>]*content="[^"]*noindex/i.test(html))continue;
 const article=JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
 if(article['@type']!=='BlogPosting')continue;
 const url=origin+'/writing/'+slug;
 const body=essaySource(html);
 const bodyAbsolute=body.replace(/(href|src)="(\/[^\"]*)"/g,(_,attr,value)=>`${attr}="${origin}${value}"`);
 const markdown=td.turndown(bodyAbsolute);
 const mod=modified(file)||saved.get(url)||article.dateModified;
 const wordCount=markdown.replace(/\[[^\]]*\]\([^)]*\)/g,m=>m.slice(1,m.indexOf(']'))).split(/\s+/).filter(Boolean).length;
 posts.push({slug,file,url,title:article.headline,description:article.description,published:article.datePublished,modified:mod,wordCount,markdown});
 const text=`# ${article.headline}\n\nBy David Gabeau\n\nPublished: ${article.datePublished}\nCanonical URL: ${url}\nAuthor: ${origin}/\n\n${markdown}\n`;
 await fs.writeFile(`writing/${slug}.md`,text);
}
const homeRank=p=>{const i=homepage.indexOf(`href="/writing/${p.slug}"`);return i<0?Number.MAX_SAFE_INTEGER:i;};
posts.sort((a,b)=>b.published.localeCompare(a.published)||homeRank(a)-homeRank(b)||a.title.localeCompare(b.title));
const latest=posts.map(p=>p.modified).sort().at(-1);
const indexDescription='Essays by David Gabeau on consumer AI, social networks, open infrastructure, crypto, and building products.';
const indexSchema={'@context':'https://schema.org','@graph':[
 {'@type':'CollectionPage','@id':origin+'/writing#webpage',url:origin+'/writing',name:'Writing by David Gabeau',description:indexDescription,isPartOf:{'@id':siteId},author:{'@id':personId},mainEntity:{'@id':origin+'/writing#articles'}},
 {'@type':'ItemList','@id':origin+'/writing#articles',itemListElement:posts.map((p,i)=>({'@type':'ListItem',position:i+1,item:{'@type':'BlogPosting','@id':p.url+'#article',url:p.url,headline:p.title,datePublished:p.published,author:{'@id':personId}}}))}
]};
const readerNav=homepage.match(/<header class="site-header">[\s\S]*?<\/header>/)[0]
  .replace('class="site-header"','class="reader-nav"').replaceAll('href="#','href="/#')
  .replace('href="/#writing"','href="/writing" aria-current="page"');
const readerFooter=homepage.match(/<footer class="site-footer">[\s\S]*?<\/footer>/)[0].replace('class="site-footer"','class="reader-end"');
await fs.writeFile('writing/index.html',`<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Writing | David Gabeau | Consumer AI, Social Networks &amp; Technology</title>
<meta name="description" content="${escape(indexDescription)}"><meta name="robots" content="index, follow, max-image-preview:large"><link rel="canonical" href="${origin}/writing">
<meta property="og:type" content="website"><meta property="og:site_name" content="David Gabeau"><meta property="og:title" content="Writing by David Gabeau"><meta property="og:description" content="${escape(indexDescription)}"><meta property="og:url" content="${origin}/writing"><meta property="og:image" content="${origin}/images/social/david-gabeau-sf.png"><meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.svg"><link rel="apple-touch-icon" href="/apple-touch-icon.png"><link rel="alternate" type="application/atom+xml" title="David Gabeau | Essays" href="/feed.xml"><link rel="alternate" type="text/plain" title="Site guide" href="/llms.txt"><link rel="stylesheet" href="/style.css?v=20261009-paper"><link rel="stylesheet" href="/typography.css"><link rel="stylesheet" href="/discovery.css"><meta name="color-scheme" content="light"><link rel="stylesheet" href="/reading.css?v=20261215"><link rel="stylesheet" href="/links.css?v=20261216">
<script type="application/ld+json">${JSON.stringify(indexSchema,null,2)}</script></head>
<body class="writing-post">${readerNav}
<main class="container writing-index"><h1>Writing</h1><p class="index-intro">${indexDescription} <a href="mailto:davidgabeau92@gmail.com">Email David<svg class="direction right" width="18" height="18" aria-hidden="true" focusable="false"><use href="/zumi/icons.svg#arrow-right"></use></svg></a></p>
<ol class="essay-index">${posts.map(p=>`<li><time datetime="${p.published}">${p.published.slice(0,10)}</time><h2><a href="/writing/${p.slug}">${escape(p.title)}</a></h2><p>${escape(p.description)}</p></li>`).join('\n')}</ol>
<p class="index-links"><a href="/feed.xml">Subscribe via RSS / Atom</a> · <a href="mailto:davidgabeau92@gmail.com">Say hi</a></p></main>
${readerFooter}</body></html>\n`);
const feedUpdated=latest||posts[0].published;
const atomDate=s=>s.includes('T')?s:s+'T00:00:00Z';
await fs.writeFile('feed.xml',`<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns="http://www.w3.org/2005/Atom"><id>${origin}/</id><title>David Gabeau | Essays</title><subtitle>${escape(indexDescription)}</subtitle><link href="${origin}/feed.xml" rel="self" type="application/atom+xml"/><link href="${origin}/writing"/><updated>${atomDate(feedUpdated)}</updated><author><name>David Gabeau</name><uri>${origin}/</uri></author>
${posts.map(p=>`<entry><id>${p.url}</id><title>${escape(p.title)}</title><link href="${p.url}"/><published>${atomDate(p.published)}</published><updated>${atomDate(p.modified)}</updated><summary>${escape(p.description)}</summary></entry>`).join('\n')}</feed>\n`);
const profile=JSON.parse(homepage.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'].find(node=>node['@type']==='ProfilePage');
const homeModified=modified('index.html')||saved.get(origin+'/')||profile.dateModified;
const resumeModified=['lib/resume-data.json','resumes/manifest.json'].map(modified).filter(Boolean).sort().at(-1)||saved.get(resumeMetadata.url)||resumeMetadata.modified;
const filmModified=modified('ai-atlas-nyc/index.html')||saved.get(origin+'/ai-atlas-nyc')||'2026-12-15';
const urls=[{url:origin+'/',modified:homeModified},{url:origin+'/sse',modified:modified('sse/index.html')||saved.get(origin+'/sse')||'2026-12-15'},{url:origin+'/primitives',modified:modified('primitives/index.html')||saved.get(origin+'/primitives')||'2026-12-15'},{url:origin+'/zumi',modified:modified('zumi/index.html')||saved.get(origin+'/zumi')||'2026-12-15'},...['voice','memory','continuity'].map(slug=>({url:origin+'/zumi/'+slug,modified:modified('zumi/'+slug+'/index.html')||saved.get(origin+'/zumi/'+slug)||'2026-12-15'})),{url:origin+'/ai-atlas-nyc',modified:filmModified},{url:resumeMetadata.url,modified:resumeModified},{url:origin+'/writing',modified:latest},...posts];
const entries = [];
for (const {url,modified} of urls) {
 const tags = [`<loc>${escape(url)}</loc>`,`<lastmod>${escape(modified)}</lastmod>`];
 if (url !== resumeMetadata.url) {
   const route = new URL(url).pathname.slice(1);
   const html = route ? await fs.readFile(route+'/index.html','utf8') : homepage;
   const {images,video} = mediaFor(html,url);
   for (const src of images) tags.push(`<image:image><image:loc>${escape(src)}</image:loc></image:image>`);
   if (video) {
     const fields = {thumbnail_loc:video.thumbnailUrl,title:video.name,description:video.description,content_loc:video.contentUrl};
     tags.push('<video:video>'+Object.entries(fields).map(([k,v])=>`<video:${k}>${escape(v)}</video:${k}>`).join('')+'</video:video>');
   }
 }
 entries.push('  <url>'+tags.join('\n    ')+'</url>');
}
const sitemap=`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"
        xmlns:video="http://www.google.com/schemas/sitemap-video/1.1">
${entries.join('\n')}
</urlset>\n`;
await fs.writeFile('sitemap.xml',sitemap);
// Preserve the legacy API route, serving the exact same generated sitemap.
await fs.writeFile('api/sitemap.js',`// Generated by scripts/build-discovery.mjs; dates derive from Git history.\nexport const config = { runtime: 'edge' };\nconst sitemap = ${JSON.stringify(sitemap)};\nexport default function handler() { return new Response(sitemap, { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=60' } }); }\n`);
const intro=`# David Gabeau\n\n> David Gabeau designs and builds AI products in San Francisco. He founded Tapestry and previously invested at Union Square Ventures. He leads Cosign on the a16z New Media team as Product Lead, Cosign (Contract). Previously founder and CEO of Tapestry, analyst at Union Square Ventures, and quality engineer at Snap and Lyft.\n\nThis guide summarizes the public website. Canonical HTML pages are the primary sources; Markdown companions contain the same essays in a simpler reading format.\n\n## Profile and contact\n\n- [Resume](${origin}/resume): AI product and strategy, technology company building, and venture investment experience. Combined, Product, and Investor views with targeted two-page PDF downloads.\n- [About David Gabeau](${origin}/): Current work, career timeline, projects, and contact links.\n- [Email](mailto:davidgabeau92@gmail.com): Contact David directly.\n- [LinkedIn](https://www.linkedin.com/in/dgabeau/)\n- [GitHub](https://github.com/davidjgabeau)\n- [X](https://x.com/dgabeau)\n\n## Current work\n\n- [Cosign](https://cosign.co): Building a network for technology builders and investors with the a16z New Media team.\n- [a16z](https://a16z.com): Special Projects, 2026–present.\n\n## Previous company and products\n\n- [Tapestry](https://usetapestry.dev): David raised $12.5M and led a team of 12 building open social graph infrastructure and Zumi. As usage grew, the team could no longer afford to run Zumi and shut it down in 2026.\n- [Zumi](${origin}/zumi): David Gabeau on building a multiplayer AI pet for 160,000 people and keeping teenagers’ conversations private when their pets met.\n- [Zumi voice comparison](${origin}/zumi/voice): Hear the difference 400 milliseconds made in an AI voice call.\n- [Zumi memory](${origin}/zumi/memory): Compare semantic search with retrieval filtered by whose memory it is.\n- [Zumi character consistency](${origin}/zumi/continuity): Step through an original generated video to see where a pet changes color.\n- [Primitives](${origin}/primitives): How artists found their first collectors on Primitives, why a $2 sale could feel worse than giving a piece away, and what David learned from over 500,000 free-to-mint NFTs.\n- [Solana Social Explorer (SSE)](${origin}/sse): The $SSE token reached a $50 million market cap in four hours. People traded around $10 million through the explorer in its first two months.\n\n## Side projects\n\n- [Bramble](https://trybramble.ai): David designed and built this Mac app to turn Claude Code and Codex sessions into searchable notes and project updates. [Watch the 20-second demo](https://trybramble.ai/film).\n- [AI Atlas NYC](https://aiatlas.nyc): A market map of New York’s early-stage AI ecosystem, rebuilt nightly. [Watch the 22-second demo](${origin}/ai-atlas-nyc).\n\n## Writing\n\n- [All essays](${origin}/writing)\n- [RSS / Atom feed](${origin}/feed.xml)\n`;
const writing=posts.map(p=>`- [${p.title}](${p.url}) | ${p.description} [Markdown](${origin}/writing/${p.slug}.md)`).join('\n');
const extras=`\n\n## Selected external writing\n\n- [Tokenized Natural Assets](https://www.usv.com/writing/2021/04/tokenized-natural-assets/) | Union Square Ventures, 2021.\n- [Augmented Reality NFTs](https://www.usv.com/writing/2020/06/augmented-reality-nfts/) | Union Square Ventures, 2020.\n- [Synchronous Entertainment](https://www.usv.com/writing/2020/03/sychronous-entertainment/) | Union Square Ventures, 2020.\n\n## Other formats\n\n- [Full essays in one text file](${origin}/llms-full.txt)\n- [XML sitemap](${origin}/sitemap.xml)\n`;
await fs.writeFile('llms.txt',intro+writing+extras);
await fs.writeFile('llms-full.txt',intro+writing+'\n\n'+posts.map(p=>`---\n\n# ${p.title}\n\nAuthor: David Gabeau\nCanonical URL: ${p.url}\nPublished: ${p.published}\n\n${p.markdown}`).join('\n\n'));
console.log(`Generated writing index, Atom feed, sitemap, llms files, and ${posts.length} Markdown essays.`);
