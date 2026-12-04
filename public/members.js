export function renderCommunity(content, root = document) {
  const byKey = new Map(content.map(item => [item.key, item]));
  for (const role of ['founders', 'staff', 'admins']) {
    const list = root.querySelector('#crew-' + role + ' .crew-names');
    const names = (byKey.get(role)?.body || '').split('\n').filter(Boolean);
    list.replaceChildren(...names.map(name => {
      const item = document.createElement('li');
      item.textContent = name;
      return item;
    }));
    list.hidden = !names.length;
  }
  const article = root.querySelector('#editor-note');
  const notice = byKey.get('notice');
  article.querySelector('h3').textContent = notice?.title || '';
  article.querySelector('.notice-body').textContent = notice?.body || '';
  article.hidden = !notice?.title;
}
