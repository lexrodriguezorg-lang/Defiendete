export async function stream(response, onEvent) {
  if (!response.body || !response.headers.get('content-type')?.includes('application/x-ndjson'))
    throw Error('El servidor no devolvió el flujo de Lina.')
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
  let buffer = ''
  try {
    while (true) {
      const { value, done } = await reader.read()
      buffer += value || ''
      const lines = buffer.split('\n')
      buffer = lines.pop()
      if (done && buffer.trim()) lines.push(buffer)
      for (const line of lines) {
        if (!line.trim()) continue
        const event = JSON.parse(line)
        if (event.error) throw Error(event.error)
        onEvent(event)
        if (event.done) return
      }
      if (done) throw Error('La respuesta se interrumpió. Comprueba el historial.')
    }
  } finally { await reader.cancel().catch(() => {}) }
}
