import { spawn } from 'node:child_process'
import { access } from 'node:fs/promises'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'

if (process.env.AI_PROVIDER?.trim() === 'ollama') {
  const ready = async () => {
    try {
      return (await fetch('http://127.0.0.1:11434/api/version', { signal: AbortSignal.timeout(1000) })).ok
    } catch {
      return false
    }
  }
  if (!await ready()) {
    let executable = process.env.OLLAMA_EXECUTABLE?.trim() || 'ollama'
    if (!process.env.OLLAMA_EXECUTABLE && process.env.LOCALAPPDATA) {
      const portable = join(process.env.LOCALAPPDATA, 'Milo', 'Ollama', 'ollama.exe')
      try { await access(portable); executable = portable } catch {}
    }
    const child = spawn(executable, ['serve'], {
      detached: true, windowsHide: true, stdio: 'ignore',
      env: {
        ...process.env, OLLAMA_HOST: '127.0.0.1:11434', OLLAMA_NO_CLOUD: '1', OLLAMA_MAX_LOADED_MODELS: '1',
        OLLAMA_NUM_PARALLEL: '1', OLLAMA_FLASH_ATTENTION: '1', OLLAMA_KV_CACHE_TYPE: 'q8_0',
      },
    })
    let launchError
    child.on('error', error => { launchError = error })
    child.unref()
    let connected = false
    for (let attempt = 0; attempt < 30 && !launchError; attempt++) {
      if (await ready()) { connected = true; break }
      await delay(500)
    }
    if (!connected) console.warn('Ollama could not start. Start Ollama and use Check connection in Milo settings.')
  }
}

await import('./server.js')
