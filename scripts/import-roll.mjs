import fs from 'node:fs/promises';
import sharp from 'sharp';
import { sealPhoto } from '../lib/roll-media.js';

// Run locally with an exported photo outside the repository. Sharp drops EXIF/IPTC/XMP.
const [, , name, source] = process.argv;
if (!source || !/^[a-z]+(-[a-z]+)*$/.test(name)) throw new Error('Expected a slug and source path');
const webp = await sharp(source).autoOrient()
  .resize({width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true})
  .webp({quality: 84}).toBuffer();
await fs.writeFile('private/camera-roll/' + name + '.sealed', sealPhoto(name, webp), {flag:'wx'});
