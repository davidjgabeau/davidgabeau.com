// Enrich only the allowlisted public documents, leaving their authored HTML intact.
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import { origin, parsePage, all, attr, text, markdown } from './discovery-html.mjs';
import { renderResume } from '../lib/resume-page.js';

const person = {'@type':'Person','@id':origin+'/#person',name:'David Gabeau',url:origin+'/'};
const site = {'@type':'WebSite','@id':origin+'/#website',name:person.name,url:person.url};
const tapestry = {'@type':'Organization','@id':origin+'/#tapestry',name:'Tapestry'};
const ref = id => ({'@id':id});
const part = (url,name,type='WebPage') => ({'@type':type,'@id':url+(type==='Article'?'#article':'#webpage'),url,name});
const esc = s => String(s).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;');
const json = node => JSON.stringify(node).replaceAll('<','\\u003c');
const schema = node => '<script type="application/ld+json">'+json({'@context':'https://schema.org',...node})+'</script>';
const read = file => fs.readFile(file,'utf8');
const urlFor = route => origin+route;
const studies = ['/zumi','/primitives','/sse'];
const demos = ['/zumi/voice','/zumi/memory','/zumi/continuity'];

function breadcrumbs(url,name) {
  const trail = [[person.url,person.name]];
  if (demos.includes(new URL(url).pathname)) trail.push([origin+'/zumi','Zumi']);
  trail.push([url,name]);
  return {'@type':'BreadcrumbList','@id':url+'#breadcrumb',itemListElement:trail.map(([item,label],i)=>({
    '@type':'ListItem',position:i+1,name:label,item
  }))};
}

function addMetadata(page,pages) {
  const {route,url,meta,doc,schemas,modified} = page;
  const additions = [];
  const add = (key,value) => {
    if(value && !meta[key]) {
      meta[key]=value;
      additions.push(`<meta ${key.startsWith('og:')||key.startsWith('article:')?'property':'name'}="${key}" content="${esc(value)}">`);
    }
  };
  const name = meta['og:title'];
  const body = all(doc,'main')[0];
  const first = schemas[0];
  const graph = first['@graph'];
  const related = [...new Set(all(body,'a').map(n=>new URL(attr(n,'href')||'',url))
    .filter(u=>u.origin===origin && u.pathname!==route && pages.has(u.pathname))
    .map(u=>u.pathname))];
  add('author',person.name);
  add('robots','index, follow, max-image-preview:large, max-video-preview:-1');
  add('og:site_name',person.name);
  add('og:locale','en_US');
  add('og:image:type',({'jpg':'image/jpeg','png':'image/png','webp':'image/webp'})[meta['og:image'].split('.').at(-1)]);
  if(route==='/writing') {
    for (const key of ['og:image:width','og:image:height','og:image:alt']) add(key,pages.get('/').meta[key]);
  }
  add('twitter:creator','@dgabeau');
  for(const key of ['title','description','image','image:alt']) add('twitter:'+key,meta['og:'+key]);
  if(route!=='/') additions.push('<link rel="author" href="'+person.url+'">');
  if(!page.html.includes('href="/feed.xml"') && !page.html.includes('type="application/atom+xml"'))
    additions.push('<link rel="alternate" type="application/atom+xml" title="David Gabeau | Essays" href="/feed.xml">');
  if(!page.html.includes('href="/llms.txt"')) additions.push('<link rel="alternate" type="text/plain" title="Site guide" href="/llms.txt">');
  if(route!=='/' && !schemas.some(s=>s['@type']==='BreadcrumbList')) additions.push(schema(breadcrumbs(url,name)));
  if(route==='/') {
    const profile = graph.find(n=>n['@type']==='ProfilePage');
    profile.dateModified=modified;
    profile.hasPart = [...profile.hasPart,...studies.map(path=>part(urlFor(path),pages.get(path).schemas[0].headline,'Article')),
      part(origin+'/writing','Writing by David Gabeau','CollectionPage'),part(origin+'/resume','David Gabeau Resume','ProfilePage')];
    for (const path of studies) {
      const app = pages.get(path).schemas[0].about;
      profile.mentions.push({...app,'@id':urlFor(path)+'#product',creator:tapestry,subjectOf:ref(urlFor(path)+'#article')});
    }
  } else if(studies.includes(route)) {
    first['@id']=url+'#article';
    first.url=url;
    first.inLanguage='en';
    first.publisher=person;
    first.isPartOf=site;
    first.datePublished ??= '2026-12-15'; // Original Primitives publication.
    first.dateModified=modified;
    first.about={...first.about,'@id':url+'#product',creator:tapestry};
    first.mainEntityOfPage={'@type':'WebPage','@id':url+'#webpage',url,breadcrumb:ref(url+'#breadcrumb'),isPartOf:site};
    first.hasPart=all(body,'section').flatMap(section=>{
      const id=attr(section,'id'), heading=all(section,'h2')[0];
      if(!id || !heading)return [];
      return [{'@type':'WebPageElement','@id':url+'#'+id,url:url+'#'+id,name:text(heading).trim()}];
    });
    if(route==='/zumi') for(const path of demos) {
      assert(related.includes(path));
      first.hasPart.push(part(urlFor(path),pages.get(path).schemas[0].name));
    }
    add('article:author',person.url);
    add('article:published_time',first.datePublished);
    add('article:modified_time',modified);
  } else if(demos.includes(route)) {
    Object.assign(first,{'@id':url+'#webpage',inLanguage:'en',dateModified:modified,
      breadcrumb:ref(url+'#breadcrumb'),isPartOf:part(origin+'/zumi',pages.get('/zumi').schemas[0].headline,'Article'),
      about:{'@type':'SoftwareApplication','@id':origin+'/zumi#product',name:'Zumi',creator:tapestry}});
    first.relatedLink = related.filter(r=>demos.includes(r)).map(urlFor);
    if(!first.relatedLink.length)delete first.relatedLink;
  } else if(route==='/writing') {
    const collection=graph.find(n=>n['@type']==='CollectionPage');
    Object.assign(collection,{inLanguage:'en',dateModified:modified,author:person,isPartOf:site,breadcrumb:ref(url+'#breadcrumb')});
    const items=graph.find(n=>n['@type']==='ItemList').itemListElement;
    for(const {item} of items) {
      const post=pages.get(new URL(item.url).pathname).schemas[0];
      Object.assign(item,{author:person,image:post.image,dateModified:post.dateModified});
    }
    graph.push({'@type':'Blog','@id':url+'#blog',url,name:collection.name,author:person,isPartOf:site,
      mainEntityOfPage:ref(collection['@id']),blogPost:items.map(({item})=>ref(item['@id']))});
  } else if(route.startsWith('/writing/')) {
    const breadcrumb=schemas.find(n=>n['@type']==='BreadcrumbList');
    breadcrumb['@id']=url+'#breadcrumb';
    Object.assign(first.mainEntityOfPage,{url,breadcrumb:ref(breadcrumb['@id']),isPartOf:site});
    first.isPartOf.isPartOf=site;
    first.author.sameAs=pages.get('/').schemas[0]['@graph'].find(n=>n['@type']==='Person').sameAs;
    first.encoding={'@type':'MediaObject',contentUrl:url+'.md',encodingFormat:'text/markdown'};
  } else if(route==='/ai-atlas-nyc') {
    const film=graph.find(n=>n['@type']==='VideoObject');
    Object.assign(graph.find(n=>n['@type']==='WebPage'),{inLanguage:'en',description:meta.description,
      breadcrumb:ref(url+'#breadcrumb'),dateModified:modified,video:ref(film['@id'])});
    film.mainEntityOfPage=ref(url+'#webpage');
  }
  if(studies.includes(route)||demos.includes(route)) {
    additions.push(`<link rel="alternate" type="text/markdown" title="Read as Markdown" href="${route}.md">`);
    first.encoding={'@type':'MediaObject',contentUrl:url+'.md',encodingFormat:'text/markdown'};
  }
  let index=0;
  const enriched=page.html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g,
    ()=>schema(schemas[index++])).replace('</head>',()=>additions.join('\n')+'\n</head>');
  assert.equal(index,schemas.length);
  assert.equal(enriched.slice(enriched.indexOf('<body')),page.html.slice(page.html.indexOf('<body')));
  return enriched;
}

export async function publishDiscovery(output) {
  const sitemap=await read(output+'/sitemap.xml');
  const pages=new Map();
  for(const [,url,modified] of sitemap.matchAll(/<url>\s*<loc>([^<]+)<\/loc>\s*<lastmod>([^<]+)<\/lastmod>/g)) {
    const route=new URL(url).pathname;
    const file=output+(route==='/'?'':route)+'/index.html';
    const html=route==='/resume'? renderResume('combined'):await read(file);
    pages.set(route,{route,url,modified,file,html,...parsePage(html)});
  }
  assert.equal(pages.size,(sitemap.match(/<url>/g)||[]).length);
  const titles=new Set(), descriptions=new Set();
  const targets=new Set();
  for(const page of pages.values()) {
    const {route,html,url,file,doc}=page;
    const result=route==='/resume'?html:addMetadata(page,pages);
    if(route!=='/resume') await fs.writeFile(file,result);
    const parsed=parsePage(result);
    const {meta,schemas}=parsed;
    const title=text(all(doc,'title')[0]);
    assert(title && !titles.has(title) && meta.description && !descriptions.has(meta.description),url);
    titles.add(title);descriptions.add(meta.description);
    assert.equal(all(doc,'h1').length,1,url);
    assert.equal(attr(all(doc,'html')[0],'lang'),'en');
    assert.equal(meta['og:url'],url);
    assert(!/noindex|nosnippet|nofollow/i.test(meta.robots));
    assert.deepEqual(all(doc,'link').filter(n=>attr(n,'rel')==='canonical').map(n=>attr(n,'href')),[url]);
    assert(schemas.length && schemas.some(s=>JSON.stringify(s).includes(person['@id'])),url);
    await fs.access(output+new URL(meta['og:image']).pathname);
    for(const a of all(doc,'a')) {
      const link=new URL(attr(a,'href')||'',url);
      if(link.origin!==origin)continue;
      if(pages.has(link.pathname)){
        if(link.pathname!==route)targets.add(link.pathname);
        if(link.hash)assert(pages.get(link.pathname).html.includes('id="'+decodeURIComponent(link.hash.slice(1))+'"'),link.href);
      } else await fs.access(output+link.pathname);
    }
  }
  for(const route of pages.keys())assert(targets.has(route),'Orphan: '+route);
  const guides=[];
  for(const route of [...studies,...demos]) {
    const {doc,url,schemas}=pages.get(route);
    const nodes=all(doc,'main');
    if(route==='/zumi')nodes.push(...all(doc,'footer'));
    const content=markdown(nodes,url);
    assert(content.includes('# ') && !content.includes('/api/'),url);
    const body='By David Gabeau\n\nCanonical URL: '+url+'\n\n'+content+'\n';
    await fs.writeFile(output+route+'.md',body);
    guides.push(`- [${schemas[0].headline||schemas[0].name}](${url}.md) ([original](${url}))`);
  }
  for(const file of ['/llms.txt','/llms-full.txt'])await fs.appendFile(output+file,'\n## Case studies and demos in Markdown\n\n'+guides.join('\n')+'\n');
  console.log('Validated '+pages.size+' canonical pages, authors, internal links, fragments, social images and '+guides.length+' project reading copies.');
}
