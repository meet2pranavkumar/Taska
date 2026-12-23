type Bridge = { postMessage: (message: string) => void }
export const desktop =
  location.hostname === 'taska.invalid'
    ? (window as Window & { chrome?: { webview?: Bridge } }).chrome?.webview
    : undefined
