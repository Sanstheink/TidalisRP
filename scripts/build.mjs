import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { titles, publicPage, memberPage } from '../public/pages.js';
import { pageHeader } from '../public/ui.js';
import { groupFooter } from '../public/group-footer.js';

await rm('dist', { recursive: true, force: true });
await cp('public', 'dist', { recursive: true });
const template = await readFile('public/portal.html', 'utf8');
for (const [path, title] of Object.entries(titles)) {
  const html = template.replace(/<title>.*?<\/title>/, () => '<title>' + (memberPage(path) ? 'เข้าสู่ระบบ' : title) + ' · Tidalis Group</title>')
    .replace('<header id="top">', () => '<header id="top">' + pageHeader(path))
    .replace('<main id="main" tabindex="-1">', () => '<main id="main" tabindex="-1">' + publicPage(path))
    .replace('<footer id="bottom" class="tidalis-foot">', () => '<footer id="bottom" class="tidalis-foot">' + groupFooter());
  const file = join('dist', path + '.html');
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, html);
}
await rm('dist/portal.html');
