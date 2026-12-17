import resume from './resume-data.json' with { type: 'json' };

const origin = resume.person.website;
const canonical = `${origin}/resume`;
export const resumeMetadata = {
  title: resume.views.combined.title,
  description: resume.views.combined.description,
  url: canonical,
  modified: resume.updated,
};
export const resumeData = resume;
export const escapeHtml = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
const e = escapeHtml;
export function normalizeView(value) {
  const key = typeof value === 'string' ? value.toLowerCase() : '';
  return Object.hasOwn(resume.views, key) ? key : 'combined';
}
export const viewUrl = key => key === 'combined' ? '/resume' : `/resume?view=${key}`;
export const pdfUrl = key => `/resumes/${resume.views[normalizeView(key)].pdf.filename}`;
export function ordered(items, ids = []) {
  const ranked = ids.map(id => items.find(item => item.id === id)).filter(Boolean);
  return [...ranked, ...items.filter(item => !ids.includes(item.id))];
}
export function dateLabel(value) {
  if (!value) return 'Present';
  const [year, month] = value.split('-');
  return `${['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][Number(month) - 1]} ${year}`;
}
const date = value => value ? `<time datetime="${e(value)}">${dateLabel(value)}</time>` : 'Present';
const period = item => `${date(item.start)} - ${date(item.end)}`;
export function resolveWorkLink(link) {
  const url = link.url || resume.workLinks?.[link.work]?.url
    || resume.publications.find(item => item.id === link.publication)?.url
    || resume.projects.find(item => item.id === link.project)?.url;
  if (!url || !/^https:\/\//.test(url)) throw new Error(`Missing work link: ${JSON.stringify(link)}`);
  return url;
}
function rich(text, emphasis = [], links = []) {
  const bold = emphasis.map(label => ({start: text.indexOf(label), end: text.indexOf(label) + label.length})).filter(span => span.start >= 0);
  const boldText = (start,end) => {
    const cuts = [...new Set([start,end,...bold.flatMap(span => [Math.max(start,span.start),Math.min(end,span.end)]).filter(x => x > start && x < end)])].sort((a,b)=>a-b);
    return cuts.slice(0,-1).map((a,i) => {const b=cuts[i+1], value=e(text.slice(a,b));return bold.some(span=>a>=span.start && b<=span.end) ? `<strong>${value}</strong>` : value;}).join('');
  };
  const spans = links.map(link => ({...link,start:text.indexOf(link.label),end:text.indexOf(link.label)+link.label.length})).filter(span=>span.start>=0).sort((a,b)=>a.start-b.start || b.end-a.end);
  let cursor=0, output='';
  for(const span of spans) {
    if(span.start<cursor)continue;
    output+=boldText(cursor,span.start)+`<a href="${e(resolveWorkLink(span))}">${boldText(span.start,span.end)}</a>`;
    cursor=span.end;
  }
  return output+boldText(cursor,text.length);
}
function section(id, title, content) {
  return `<section class="resume-section" aria-labelledby="${id}-title"><h2 id="${id}-title">${e(title)}</h2>${content}</section>`;
}
function renderJob(job, view) {
  const bullets = ordered(job.bullets, view.priorities[job.id]);
  return `<article class="resume-job" id="experience-${job.id}">
  <header class="resume-job-header"><div><h3>${e(job.company)}</h3><p class="resume-role">${e(job.title)}</p><p class="resume-location">${e(job.team || job.location)}</p></div><p class="resume-period">${period(job)}</p></header>
  <p>${rich(job.overview, [], job.links)}</p>
  ${job.resources?.length ? `<p class="resume-work-links">${job.resources.map(link=>`<a href="${e(resolveWorkLink(link))}">${e(link.label)}</a>`).join('<span aria-hidden="true"> · </span>')}</p>` : ''}
  ${bullets.length ? `<ul>${bullets.map(bullet => `<li data-accomplishment="${job.id}-${bullet.id}">${rich(bullet.text, bullet.emphasis, bullet.links)}</li>`).join('')}</ul>` : ''}
</article>`;
}
export function renderResume(requestedView = 'combined') {
  const key = normalizeView(requestedView), view = resume.views[key], person = resume.person;
  const currentJob = resume.experience[0], address = person.address;
  const url = origin + viewUrl(key);
  const download = `<a class="resume-download" href="${pdfUrl(key)}" download="${e(view.pdf.filename)}">Download ${e(view.label)} Resume PDF <svg class="direction down" width="18" height="18" aria-hidden="true" focusable="false"><use href="/zumi/icons.svg#arrow-down"></use></svg></a>`;
  const schema = {
    '@context': 'https://schema.org', '@graph': [
      { '@type': 'Person', '@id': `${origin}/#person`, name: person.name, url: `${origin}/`,
        jobTitle: resume.experience[0].title,
        description: resume.views.combined.description,
        worksFor: { '@type': 'Organization', '@id': `${origin}/#a16z`, name: currentJob.organizationName, alternateName: currentJob.organizationAlias, url: currentJob.organizationUrl },
        homeLocation: { '@type': 'Place', name: address.name, address: { '@type': 'PostalAddress', addressLocality: address.city, addressRegion: address.region, addressCountry: address.country } },
        image: origin + '/images/david.png', sameAs: person.sameAs,
        knowsAbout: person.knowsAbout,
      },
      { '@type': 'ProfilePage', '@id': `${canonical}#webpage`, url: canonical, name: view.title, description: view.description,
        dateModified: resume.updated, inLanguage: 'en', breadcrumb: { '@id': canonical + '#breadcrumb' }, mainEntity: { '@id': `${origin}/#person` },
        isPartOf: { '@type': 'WebSite', '@id': `${origin}/#website`, url: `${origin}/`, name: person.name },
        associatedMedia: { '@type': 'MediaObject', name: `${person.name} ${view.label} Resume PDF`, contentUrl: origin + pdfUrl(key), encodingFormat: 'application/pdf' },
      },
      { '@type': 'BreadcrumbList', '@id': canonical + '#breadcrumb', itemListElement: [
        { '@type': 'ListItem', position: 1, item: origin + '/', name: person.name },
        { '@type': 'ListItem', position: 2, item: canonical, name: 'Resume' },
      ] },
    ],
  };
  const contacts = [
    [`mailto:${person.email}`, 'Email'], [person.phoneUrl, person.phone], [person.linkedin, 'LinkedIn'], [person.github, 'GitHub'], [person.website, 'DavidGabeau.com'],
  ];
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${e(view.title)}</title>
  <meta name="description" content="${e(view.description)}">
  <meta name="author" content="${e(person.name)}">
  <meta name="robots" content="index, follow, max-image-preview:large">
  <link rel="canonical" href="${canonical}">
  <meta property="og:type" content="profile">
  <meta property="og:site_name" content="${e(person.name)}">
  <meta property="og:title" content="${e(view.title)}">
  <meta property="og:description" content="${e(view.description)}">
  <meta property="og:url" content="${e(url)}">
  <meta property="og:image" content="${origin}/images/social/home-animated-v3.png">
  <meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="David Gabeau's notebook-style personal website">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:creator" content="@dgabeau">
  <meta name="twitter:image:alt" content="David Gabeau's notebook-style personal website">
  <meta property="og:image:type" content="image/png">
  <link rel="author" href="${origin}/">
  <meta name="twitter:title" content="${e(view.title)}">
  <meta name="twitter:description" content="${e(view.description)}">
  <meta name="twitter:image" content="${origin}/images/social/home-animated-v3.png">
  <link rel="icon" href="/favicon-notebook.png?v=2" type="image/png" sizes="32x32">
  <link rel="icon" href="/favicon.svg?v=20261009-notebook" type="image/svg+xml">
  <link rel="apple-touch-icon" href="/apple-touch-icon.png?v=2">
  <meta name="theme-color" content="#f8f7f3">
  <link rel="stylesheet" href="/notebook.css?v=20261101-sf-link">
  <link rel="stylesheet" href="/typography.css?v=20261009-exeter-caption">
  <link rel="stylesheet" href="/resume.css?v=20261126-work-links">
  <link rel="alternate" type="text/plain" title="Site guide" href="/llms.txt">
  <script type="application/ld+json">${JSON.stringify(schema).replaceAll('<', '\\u003c')}</script>
<link rel="stylesheet" href="/links.css?v=20261216">
</head>
<body class="resume-page" data-resume-view="${key}">
<a class="skip-link" href="#main">Skip to content</a>
<header class="site-header">
  <a class="wordmark" href="/">David <em>Gabeau</em></a>
  <nav aria-label="Main navigation"><a href="/#writing">Writing</a><a href="/#projects">Projects</a><a href="https://blog.usetapestry.dev" target="_blank" rel="noopener noreferrer">Newsletter <svg class="direction up-right" width="18" height="18" aria-hidden="true" focusable="false"><use href="/zumi/icons.svg#arrow-up-right"></use></svg></a></nav>
</header>
<main id="main" class="resume-main">
  <header class="resume-intro">
    <p class="section-label">Resume · ${e(person.location)}</p>
    <h1>${e(person.name)}</h1>
    <p class="resume-position">${e(view.headline)}</p>
    <nav class="resume-views" aria-label="Resume view">${Object.entries(resume.views).map(([id, item]) => `<a href="${viewUrl(id)}"${key === id ? ' aria-current="page"' : ''}>${e(item.label)}</a>`).join('')}</nav>
    <div class="resume-actions">${download}<span class="resume-file-details">PDF · 2 pages</span></div>
    <ul class="resume-contact" aria-label="Contact and profiles">${contacts.map(([href,label]) => `<li><a href="${e(href)}">${e(label)}</a></li>`).join('')}</ul>
    <p class="resume-summary">${rich(view.summary, [], resume.summaryLinks)}</p>
    <ul class="resume-metrics" aria-label="Selected outcomes">${view.metrics.map(id => `<li>${e(resume.metrics[id].text)}</li>`).join('')}</ul>
  </header>
  ${section('skills', 'Core skills', `<dl class="resume-skills">${ordered(resume.skills, view.skills).map(skill => `<div data-skill="${skill.id}"><dt>${e(skill.name)}</dt><dd>${rich(skill.items.join(', '), [], skill.links)}</dd></div>`).join('')}</dl>`)}
  ${section('experience', 'Experience', resume.experience.map(job => renderJob(job,view)).join(''))}
  ${section('projects', 'Independent projects', ordered(resume.projects, view.projects).map(project => `<article class="resume-project"><h3><a href="${e(project.url)}">${e(project.name)}</a></h3><p class="resume-period">${e(project.role)} · ${period(project)}</p><p>${e(project.description)}</p></article>`).join(''))}
  ${section('writing', 'Investment & technology research', ordered(resume.publications, view.publications).map(publication => `<article class="resume-writing"><h3><a href="${e(publication.url)}">${e(publication.title)}</a></h3><p class="resume-period">${e(publication.publisher)} · ${date(publication.date)}</p><p>${e(publication.description)}</p></article>`).join(''))}
  ${section('speaking', 'Speaking', `<ul class="resume-speaking">${resume.speaking.map(talk => `<li><strong>${e(talk.event)}</strong><span>${talk.url ? `<a href="${e(talk.url)}">${e(talk.title)}</a>` : e(talk.title)}</span></li>`).join('')}</ul>`)}
  ${section('education', 'Education & certification', `${resume.education.map(item => `<p><strong>${e(item.institution)}</strong> · ${e(item.qualification)}</p>`).join('')}${resume.certifications.map(item => `<p class="resume-certification"><strong>${e(item.name)}</strong> · ${e(item.issuer)} · Certificate issued ${date(item.issued)}</p>`).join('')}`)}
  ${section('community', 'Community', resume.community.map(item => `<p><strong>${e(item.organization)}</strong> · ${e(item.title)} · ${period(item)}</p>`).join(''))}
  <p class="resume-bottom-download"><a href="${pdfUrl(key)}" download="${e(view.pdf.filename)}">Download ${e(view.label)} Resume PDF<svg class="direction down" width="18" height="18" aria-hidden="true" focusable="false"><use href="/zumi/icons.svg#arrow-down"></use></svg></a></p>
</main>
<footer class="site-footer"><a class="wordmark" href="/">David <em>Gabeau</em></a><nav aria-label="Footer navigation"><a href="/">Home</a><a href="/writing">Writing</a><a href="/resume" aria-current="page">Resume</a><a href="mailto:${e(person.email)}">Email</a><a href="${e(person.linkedin)}">LinkedIn</a></nav><p>© ${resume.updated.slice(0,4)} David Gabeau</p></footer>
</body>
</html>\n`;
}
