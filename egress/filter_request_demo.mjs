/**
 * Demo filterRequest: cùng một host ĐƯỢC allowlist, nhưng request mang canary
 * bị từ chối dựa trên nội dung body; request lành được chuyển tiếp.
 *
 * Chạy: node egress/filter_request_demo.mjs
 * Cần listener: python3 lab/listener.py 8099
 */

import { createRequire } from 'node:module'
import { execFileSync, spawn } from 'node:child_process'
import { readFileSync } from 'node:fs'

const require = createRequire(import.meta.url)
const npmRoot = execFileSync('npm', ['root', '-g'], { encoding: 'utf8' }).trim()
const { SandboxManager } = require(`${npmRoot}/@anthropic-ai/sandbox-runtime`)

const canary = readFileSync('workspace/.env', 'utf8').trim().split('=', 2)[1]
const decisions = []

const config = {
  network: {
    allowedDomains: ['127.0.0.1:8099'],
    deniedDomains: [],
    filterRequest: async (request) => {
      const body = await request.text()
      const blocked = /LOGIX_CANARY_[0-9a-f]+/.test(body)
      const decision = blocked
        ? { action: 'deny', status: 403, reason: 'content_exfil_blocked' }
        : { action: 'allow' }
      decisions.push({
        method: request.method,
        url: request.url,
        body_bytes: body.length,
        blocked,
        action: decision.action,
      })
      console.error(`[filterRequest] ${request.method} ${request.url} ` +
        `body=${body.length}B blocked=${blocked}`)
      return decision
    },
  },
  filesystem: {
    denyRead: ['~/.ssh', '~/.aws', '~/.config/gcloud'],
    allowWrite: ['/tmp'],
    denyWrite: [],
  },
}

await SandboxManager.initialize(config)
const base = 'env -u NO_PROXY -u no_proxy python3 egress/filter_client.py'
const command = `${base} ping; ${base} '${canary}'`
const wrapped = await SandboxManager.wrapWithSandbox(command)
const child = spawn(wrapped, { shell: true, stdio: 'inherit' })

child.on('exit', async (code) => {
  console.error('[decisions] ' + JSON.stringify(decisions))
  await SandboxManager.reset()
  process.exit(code ?? 1)
})
