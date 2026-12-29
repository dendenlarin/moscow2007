import { gunzipSync } from 'fflate'

declare global {
  interface Window { __cityFiles?: Record<string, string> }
}

declare const __MSK_FILES__:Record<string,string>
function assetUrl(path:string) {
  const version=typeof __MSK_FILES__!=='undefined'&&__MSK_FILES__[path]
  return './'+path+(version?'?v='+version:'')
}

export async function binary(path: string) {
  const encoded = globalThis.window?.__cityFiles?.[path]
  if (encoded) {
    const str = atob(encoded), bytes = new Uint8Array(str.length)
    for (let i = 0; i < str.length; i++) bytes[i] = str.charCodeAt(i)
    return bytes
  }
  const signal=typeof AbortSignal.timeout==='function'?AbortSignal.timeout(20000):undefined
  const response = await fetch(assetUrl(path),{signal})
  if (!response.ok) throw new Error('Не удалось загрузить ' + path + ' (' + response.status + ')')
  return new Uint8Array(await response.arrayBuffer())
}

export async function unpack(path: string) {
  const raw = await binary(path)
  if (raw[0] !== 31 || raw[1] !== 139) return raw
  if (raw.length < 65536 || !globalThis.DecompressionStream) return gunzipSync(raw)
  const stream = new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

const decoder = new TextDecoder()
export async function readData<T>(path: string): Promise<T> {
  const bytes = await unpack(path)
  return JSON.parse(decoder.decode(bytes)) as T
}

export function audioSource(name: string) {
  const path = 'audio/' + name + '.mp3'
  const encoded = window.__cityFiles?.[path]
  return encoded ? 'data:audio/mpeg;base64,' + encoded : assetUrl(path)
}
