import { spawn } from 'node:child_process'

const theme = spawn('shopify theme dev --store nodhem.myshopify.com --path theme', {
  stdio: 'inherit',
  shell: true,
})

theme.on('exit', (code) => process.exit(code ?? 0))
