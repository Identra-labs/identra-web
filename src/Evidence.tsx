import { useState } from 'react'
import { hex, leaf } from './merkle'
import type { Presentation } from './schema'

export async function evidenceRoots(presentation: Presentation) {
  return Object.fromEntries(await Promise.all(Object.entries(presentation.revealed_claims).map(async ([key, value]) => {
    let current = await leaf({ key, value, salt: presentation.salts[key] })
    for (const { sibling, is_left } of presentation.proofs[key]) {
      const other = Uint8Array.from(sibling.match(/../g)!, byte => Number.parseInt(byte, 16))
      const input = new Uint8Array(65)
      input[0] = 1
      input.set(is_left ? other : current, 1)
      input.set(is_left ? current : other, 33)
      current = new Uint8Array(await crypto.subtle.digest('SHA-256', input))
    }
    return [key, hex(current)] as const
  })))
}

export function CopyButton({ value, children }: { value: string; children: string }) {
  const [feedback, setFeedback] = useState('')
  return <div className="copy">
    <button type="button" className="quiet" onClick={async () => {
      try {
        await navigator.clipboard.writeText(value)
        setFeedback('Copied.')
      } catch {
        setFeedback('Copy failed. Select the full value and copy it.')
      }
    }}>{children}</button>
    <span role="status">{feedback}</span>
  </div>
}

export function TechnicalValue({ label, value }: { label: string; value: string }) {
  return <div className="technical">
    <details>
      <summary aria-label={'View full ' + label}><code>{value.slice(0, 8)}…{value.slice(-6)}</code></summary>
      <code className="full-value">{value}</code>
    </details>
    <CopyButton key={value} value={value}>{'Copy ' + label}</CopyButton>
  </div>
}

type VerdictState = 'accepted' | 'rejected' | 'unknown'

export function VerdictIcon({ state }: { state: VerdictState }) {
  return <svg className="verdict-icon" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
    <circle cx="12" cy="12" r="9" />
    {state === 'accepted' && <path d="m7.5 12 3 3 6-6" />}
    {state === 'rejected' && <path d="m9 9 6 6m0-6-6 6" />}
    {state === 'unknown' && <path d="M10 9a2 2 0 1 1 3 1.7c-1 .6-1 1.3-1 2.3m0 2v1.2" />}
  </svg>
}
