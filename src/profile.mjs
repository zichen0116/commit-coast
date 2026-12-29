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
    const repository = await fetch(api, options)
    if (repository.status === 404) return { ...links, status: 'missing', url: createUrl }
    if (!repository.ok) return links
    const branch = branchPath((await repository.json())?.default_branch)
    if (!branch) return links
    links.workflowUrl = repo + '/new/' + branch

    // HEAD doesn't include the path. Keep the actual case reported by GitHub
    // and ignore all URLs and the encoded file content in the JSON response.
    const readme = await fetch(api + '/readme', options)
    const empty = { ...links, status: 'empty', url: links.workflowUrl + '?filename=README.md' }
    if (readme.status === 404) return empty
    if (!readme.ok) return links
    const file = await readme.json()
    if (file?.type !== 'file' || typeof file.path !== 'string' || !file.path) return links
    if (!/^readme\.md$/i.test(file.path)) return empty
    return { ...links, status: 'ready', url: repo + '/edit/' + branch + '/' + file.path }
  } catch {
    signal?.throwIfAborted()
    return links
  }
}
