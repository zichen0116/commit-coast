import { normalizeLogin } from './calendar.mjs'

// Keep branch separators, but never let a ref create a query, fragment or
// traversal in GitHub's web editor. Valid refs can contain Unicode, # and %.
function branchPath(ref) {
  if (typeof ref !== 'string' || !ref || ref === 'HEAD' || ref.startsWith('-') ||
      ref.includes('..') || ref.includes('@{') || ref.endsWith('.') ||
      /[\x00-\x20\x7f~^:?*\\[]/.test(ref)) return null
  const parts = ref.split('/')
  if (parts.some(part => !part || part.startsWith('.') || part.endsWith('.lock'))) return null
  return parts.map(encodeURIComponent).join('/')
}

/** Resolve links only. The owner reviews and commits all changes on GitHub.
 * Anonymous requests cannot distinguish private repositories from missing ones. */
export async function profileLinks(input, { signal } = {}) {
  const login = normalizeLogin(input)
  const profileUrl = 'https://github.com/' + login
  const repo = profileUrl + '/' + login
  const api = 'https://api.github.com/repos/' + login + '/' + login
  const createUrl = 'https://github.com/new?owner=%40me&name=' + login + '&visibility=public'
  const links = { status: 'unavailable', url: profileUrl, profileUrl, createUrl, workflowUrl: null }
  try {
    const timeout = AbortSignal.timeout(6000)
    const options = {
      credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer',
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout
    }
    // Most owners already have a README. Its canonical blob path includes the
    // branch, saving a second request against GitHub's anonymous API quota.
    const readme = await fetch(api + '/readme', options)
    if (!readme.ok && readme.status !== 404) return links
    const file = readme.ok ? await readme.json() : null
    const ready = file?.type === 'file' && typeof file.path === 'string' && /^readme\.md$/i.test(file.path)
    const prefix = repo.toLowerCase() + '/blob/'
    const href = file?.html_url
    let branch
    if (ready && typeof href === 'string' && href.toLowerCase().startsWith(prefix) && href.endsWith('/' + file.path)) {
      const ref = href.slice(prefix.length, -file.path.length - 1)
      if (!/[?#]/.test(ref)) branch = branchPath(decodeURIComponent(ref))
    }
    if (!branch) {
      const repository = await fetch(api, options)
      if (repository.status === 404) return { ...links, status: 'missing', url: createUrl }
      if (!repository.ok) return links
      branch = branchPath((await repository.json())?.default_branch)
    }
    if (!branch) return links
    links.workflowUrl = repo + '/new/' + branch
    const empty = { ...links, status: 'empty', url: links.workflowUrl + '?filename=README.md' }
    if (readme.status === 404) return empty
    if (file?.type !== 'file' || typeof file.path !== 'string' || !file.path) return links
    if (!ready) return empty
    return { ...links, status: 'ready', url: repo + '/edit/' + branch + '/' + file.path }
  } catch {
    signal?.throwIfAborted()
    return links
  }
}
