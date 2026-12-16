// Read real HTML elements, including nested divs and figures. Never reserialize the published body.
import { parse, serialize } from 'parse5';
import TurndownService from 'turndown';

export const origin = 'https://davidgabeau.com';
export const attr = (node, name) => node.attrs?.find(a => a.name === name)?.value;
export const hasClass = (node, name) => attr(node,'class')?.split(/\s+/).includes(name);
export function all(node, tag) {
  const children = node.childNodes ?? [];
  return children.flatMap(n => [...(n.tagName === tag ? [n] : []), ...all(n, tag)]);
}
export const text = n => n.nodeName === '#text' ? n.value :
  n.tagName === 'br' ? ' ' : (n.childNodes ?? []).map(text).join('');
export function parsePage(html) {
  const doc = parse(html);
  const meta = Object.fromEntries(all(doc,'meta').map(n => [attr(n,'property') || attr(n,'name'), attr(n,'content')]));
  const schemas = all(doc,'script').filter(n => attr(n,'type') === 'application/ld+json').map(n => JSON.parse(text(n)));
  return {doc,meta,schemas};
}
export function articleBody(doc) {
  const body = all(doc,'div').find(n => hasClass(n,'article-body'));
  if (!body) throw Error('Missing article body');
  return body;
}
export function markdown(nodes,url) {
  const td = new TurndownService({headingStyle:'atx',bulletListMarker:'-'});
  td.remove(['script','style','button','svg','dialog','input','select','textarea','canvas','audio','video']);
  td.addRule('labels',{filter:['summary','figcaption'],replacement:s=>'\n\n'+s+'\n\n'});
  td.addRule('small',{filter:'small',replacement:s=>' ('+s.trim()+') '});
  td.addRule('projectLinks',{filter:n=>n.nodeName==='A' && n.querySelector('small'),
    replacement:(s,n)=>'\n\n- ['+s.replace(/\s+/g,' ').trim()+']('+n.getAttribute('href')+')\n'});
  td.addRule('spacer',{filter:'br',replacement:()=>' '});
  function clean(node) {
    if (!node.childNodes) return;
    node.childNodes = node.childNodes.filter(n => attr(n,'hidden') === undefined &&
      attr(n,'aria-hidden') !== 'true' && !hasClass(n,'sr-only') && !hasClass(n,'sr') &&
      !(n.tagName === 'img' && !attr(n,'alt')) && !(n.tagName === 'nav' && !hasClass(n,'experiments')));
    const cleaned = [];
    for (const [i,child] of node.childNodes.entries()) {
      for (const a of child.attrs ?? []) {
        if (['src','href'].includes(a.name)) a.value = new URL(a.value,url).href;
      }
      clean(child);
      cleaned.push(child);
      if (child.tagName==='a' || child.tagName==='strong' || child.tagName==='span' || child.tagName==='img') {
        const next=node.childNodes[i+1];
        if(next && (['strong','span','a'].includes(next.tagName) || (['strong','img'].includes(child.tagName) && /^\w/.test(next.value||'')))) {
          cleaned.push({nodeName:'#text',value:' ',parentNode:node});
        }
      }
    }
    node.childNodes=cleaned;
  }
  return td.turndown(nodes.map(n=>{clean(n);return serialize(n)}).join('\n')).replace(/[ \t]+$/gm,'').replace(/\n{3,}/g,'\n\n');
}

// Include editorial images only. Never enumerate the filesystem or private gallery.
export function mediaFor(html, url) {
  const {doc,schemas} = parsePage(html);
  const main = all(doc,'main')[0];
  const scope = url.startsWith(origin+'/writing/') ? articleBody(doc) : main;
  const images = new Set();
  for (const img of all(scope,'img')) {
    const src = attr(img,'src');
    if (!src || !attr(img,'alt') || !/^\/(images\/notebook|primitives\/media|sse\/media|writing\/[^/]+\/images|zumi\/media)\//.test(src)) continue;
    if (!/\.(webp|jpe?g|png)$/i.test(src) || src.endsWith('/primitives.png') || attr(img,'data-src')) continue;
    images.add(new URL(src,url).href);
  }
  const video = schemas.flatMap(s=>s['@graph'] || [s]).find(n=>n['@type']==='VideoObject' && n.url===url);
  return {images:[...images],video};
}

export function essaySource(html) {
  const body = articleBody(parse(html, {sourceCodeLocationInfo:true}));
  const {startTag,endTag} = body.sourceCodeLocation;
  return html.slice(startTag.endOffset, endTag.startOffset);
}
