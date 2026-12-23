// Local single-file builds use native save pickers when embedded in a Taska shell.
type NativeExport = { send: (command: string, payload: string) => void }
type Device = Window & {
  TaskaDevice?: NativeExport
  webkit?: { messageHandlers?: { taskaDevice?: { postMessage: (message: string[]) => void } } }
}
const host = window as Device
const ios = host.webkit?.messageHandlers?.taskaDevice
const device =
  host.TaskaDevice ||
  (ios && { send: (command: string, payload: string) => ios.postMessage([command, payload]) })
export const packaged = document.documentElement.hasAttribute('data-portable')
export const phone = packaged && !!device
let active = false

function encode(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result).split(',')[1])
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}

export async function saveOnPhone(blob: Blob, filename: string) {
  if (!device || active) return
  active = true
  try {
    device.send('begin', JSON.stringify({ name: filename, type: blob.type.split(';')[0] }))
    for (let pos = 0; pos < blob.size; pos += 196608) {
      const bytes = await encode(blob.slice(pos, pos + 196608))
      device.send('data', bytes)
    }
    device.send('end', '')
  } catch {
    device.send('cancel', '')
    window.alert('Unable to prepare file. Check device storage.')
  } finally {
    active = false
  }
}
if (phone) {
  window.print = () => device?.send('print', '')
  document.addEventListener('click', async (e) => {
    const link = e.target instanceof Element ? e.target.closest<HTMLAnchorElement>('a[download]') : null
    if (!link || !link.href.startsWith('blob:')) return
    e.preventDefault()
    try {
      await saveOnPhone(await (await fetch(link.href)).blob(), link.download)
    } catch {
      window.alert('Unable to open attachment. Try reopening this resource.')
    }
  })
}
