import { useEffect, useState } from 'react'
import { Smartphone } from 'lucide-react'
import { packaged } from './native'
import { desktop } from './desktop'

interface InstallPrompt extends Event {
  prompt: () => Promise<unknown>
}

let available: InstallPrompt | undefined
window.addEventListener('beforeinstallprompt', (event) => {
  available = event as InstallPrompt
})
window.addEventListener('appinstalled', () => {
  available = undefined
})

export function InstallTaska() {
  const [prompt, setPrompt] = useState(available)
  const [installed, setInstalled] = useState(
    () =>
      matchMedia('(display-mode: standalone)').matches ||
      !!(navigator as Navigator & { standalone?: boolean }).standalone,
  )
  useEffect(() => {
    const ready = (event: Event) => setPrompt(event as InstallPrompt)
    const done = () => setInstalled(true)
    window.addEventListener('beforeinstallprompt', ready)
    window.addEventListener('appinstalled', done)
    return () => {
      window.removeEventListener('beforeinstallprompt', ready)
      window.removeEventListener('appinstalled', done)
    }
  }, [])
  if (packaged || desktop || installed || !window.isSecureContext || location.protocol === 'file:')
    return null
  async function install() {
    if (!prompt) return
    available = undefined
    setPrompt(undefined)
    try {
      await prompt.prompt()
    } catch {
      // The browser can revoke a prompt. Leave the manual steps available.
    }
  }
  return (
    <section className="install-guide">
      <strong className="inline">
        <Smartphone size={18} />
        Taska on your home screen
      </strong>
      {prompt && (
        <button type="button" className="primary" onClick={install}>
          Install Taska
        </button>
      )}
      <p>
        <b>Android</b> · Open the Chrome menu, choose Install and create shortcut, then Install.
      </p>
      <p>
        <b>iPhone</b> · In Safari, tap Share and Add to Home Screen. Turn on Open as Web App if shown,
        then tap Add.
      </p>
      <p>Open the new icon before adding data. Each device keeps its own records.</p>
    </section>
  )
}
