export async function stream(response, onEvent) {
  if (!response.body || !response.headers.get('content-type')?.includes('application/x-ndjson'))
    throw Error('El servicio de orientación no está disponible. Comprueba la conexión.')
  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  try {
    while (true) {
      const { value, done } = await reader.read()
      buffer += decoder.decode(value, {stream: !done})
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
