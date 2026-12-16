import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App.tsx'
import { createApiClient, defaultConfig } from './api/client.ts'

const root = document.getElementById('root')
if (root === null) throw new Error('Élément #root absent.')

createRoot(root).render(
  <StrictMode>
    <App client={createApiClient(defaultConfig())} />
  </StrictMode>,
)
