const url = new URL(location.href)
const chinese = url.searchParams.has('lang') ? url.searchParams.get('lang') === 'zh' : navigator.language.startsWith('zh')
const button = document.getElementById('locale')
button.hidden = false
if (chinese) {
  document.documentElement.lang = 'zh-CN'
  document.title = '同一年的贡献，三种天色 · Commit Coast'
  button.textContent = 'English'
  for (const el of document.querySelectorAll('[data-zh]')) el.textContent = el.dataset.zh
}
for (const link of document.querySelectorAll('a[href="../"], a[href^="../?theme="]')) {
  const target = new URL(link.href)
  target.searchParams.set('lang', chinese ? 'zh' : 'en')
  link.href = target.href
}
button.onclick = () => {
  url.searchParams.set('lang', chinese ? 'en' : 'zh')
  location.replace(url)
}
