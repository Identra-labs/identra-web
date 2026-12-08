import { useEffect, useRef, useState, type FormEvent } from 'react'
import demo from './demo.json'
import { buildPresentation } from './merkle'
import { maxInput, parseClaims, parsePresentation, validId, type Claim, type Presentation } from './schema'
import { verifyPresentation } from './verify'
import { CopyButton, evidenceRoots, TechnicalValue, VerdictIcon } from './Evidence'

const identityLimit = 'This check does not prove the presenter is the person the credential describes.'
const labels = { verify: 'Verify', build: 'Build presentation', how: 'How it works' }
type Page = keyof typeof labels

function currentPage(): Page {
  const target = location.hash.slice(1)
  if (target === 'build' || target === 'how') return target
  return 'verify'
}

function message(error: unknown) {
  return error instanceof Error ? error.message : 'Something went wrong.'
}

const expiryFormatter = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC',
})

function expiryLabel(seconds: bigint) {
  const date = new Date(Number(seconds) * 1000)
  return Number.isNaN(date.valueOf()) ? seconds.toString() + ' Unix seconds' : expiryFormatter.format(date) + ' UTC'
}

function claimMatchLabel(claims: { valid: boolean | null }[]) {
  if (claims.length === 0) return 'No claims shared'
  if (claims.some(claim => claim.valid === null)) return 'Could not check'
  return `${claims.filter(claim => claim.valid).length} of ${claims.length}`
}

function Verify() {
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<Awaited<ReturnType<typeof verifyPresentation>>>()
  const [evidence, setEvidence] = useState<{ presentation: Presentation; roots: Record<string, string> }>()
  const state = result?.accepted ? 'accepted' : result && result.status !== 'Unknown' ? 'rejected' : 'unknown'
  const verdict = result?.accepted ? 'Accepted' : state === 'rejected' ? 'Rejected' : result ? 'Unknown' : busy ? 'Checking' : 'Awaiting presentation'

  async function verify(json: string) {
    setBusy(true)
    setError('')
    setResult(undefined)
    setEvidence(undefined)
    try {
      const presentation = parsePresentation(json)
      const checked = await verifyPresentation(presentation)
      setResult(checked)
      const roots = await evidenceRoots(presentation).catch(() => ({}))
      setEvidence({ presentation, roots })
    } catch (cause) {
      setError(message(cause))
    } finally {
      setBusy(false)
    }
  }

  function loadDemo() {
    const json = JSON.stringify(demo, null, 2)
    setInput(json)
    void verify(json)
  }

  return <>
    <div className="intro">
      <h1>Check a credential</h1>
      <p>Check whether the claims match the credential and whether it is still valid on Stellar Testnet.</p>
    </div>
    <div className="verify-grid">
      <form onSubmit={event => { event.preventDefault(); void verify(input) }} aria-busy={busy}>
        <label htmlFor="presentation">Presentation JSON</label>
        <textarea ref={inputRef} id="presentation" spellCheck={false} autoComplete="off" value={input} rows={9} maxLength={maxInput} disabled={busy}
          onChange={event => { setInput(event.target.value); setResult(undefined); setError('') }} />
        <label htmlFor="upload">Choose a presentation file</label>
        <input id="upload" type="file" accept=".json,application/json" disabled={busy} onChange={async event => {
          const element = event.currentTarget
          const file = element.files?.[0]
          element.value = ''
          if (!file) return
          setBusy(true)
          setResult(undefined)
          setError('')
          try {
            if (file.size > maxInput) throw new Error('The file must be at most 256 KiB.')
            setInput(new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer()))
          } catch (cause) {
            setError(message(cause))
          } finally {
            setBusy(false)
          }
        }} />
        <div className="actions">
          <button disabled={busy || !input.trim()}>Check credential</button>
          <button type="button" className={input ? "secondary" : undefined} disabled={busy} onClick={loadDemo}>Try the demo</button>
          {input && <button type="button" className="quiet" disabled={busy} onClick={() => {
            setInput('')
            setResult(undefined)
            setError('')
            inputRef.current?.focus()
          }}>Clear presentation</button>}
        </div>
      </form>
      <section className="panel" aria-label="Verification results" aria-live="polite" aria-atomic="true">
        <div className={'decision ' + state + (result ? ' resolved' : '')}>
          <h2 className="results-heading">Verification results</h2>
          <div className="verdict-line"><VerdictIcon state={state} /><h3 className="verdict">{verdict}</h3></div>
          <p>{identityLimit}</p>
        </div>
        {busy && <p>Checking the presentation…</p>}
        {error && <div className="error"><p>{error}</p><p>Check the JSON or choose another presentation file.</p></div>}
        {!error && !busy && !result && <p>Paste or upload a presentation, or try the demo to see how the claims are checked.</p>}
        {result && <>
          <dl className="result-facts">
            <div>
              <dt>Claims match</dt>
              <dd>{claimMatchLabel(result.claims)}</dd>
            </div>
            <div><dt>Credential status</dt><dd>{result.status}</dd></div>
          </dl>
          {result.observation && <p className="note">
            Stellar ledger <strong>{result.observation.ledger}</strong>. Read at{' '}
            <time dateTime={result.observation.observedAt}>{expiryFormatter.format(new Date(result.observation.observedAt))} UTC</time>.
            The reported status can be stale.
          </p>}
          {result.detail && <div className="error"><p>{result.detail}</p><p>Check the presentation ID or try again.</p></div>}
          <p className="note">Anyone with a copy can replay it. Check the presenter’s identity separately.</p>
          <h3>Claims shown</h3>
          {result.claims.length === 0 && <p>No claims were shared. Ask for a presentation with at least one claim.</p>}
          <ul className="proof-list">{result.claims.map(claim => {
            const root = evidence?.roots[claim.key]
            const registered = result.credential?.root
            const declared = evidence?.presentation.claims_root
            return <li key={claim.key}>
              <strong>{claim.key}</strong>
              <span>{claim.value}</span>
              <span className={claim.valid === true ? 'proof-ok' : 'proof-other'}>
                {claim.valid === null ? 'Match unavailable' : claim.valid ? 'Claim matches' : 'Claim did not match'}
              </span>
              <ol className="evidence-chain">
                {evidence && <li>
                  <details className="proof-steps">
                    <summary>Proof steps ({evidence.presentation.proofs[claim.key].length})</summary>
                    <ol>
                      {evidence.presentation.proofs[claim.key].map(({ sibling, is_left }, index) => <li key={index}>
                        <span>Add hash on the {is_left ? 'left' : 'right'}</span>
                        <TechnicalValue label={'step ' + (index + 1) + ' hash'} value={sibling} />
                      </li>)}
                    </ol>
                  </details>
                </li>}
                <li><span>Computed root</span>{root ? <TechnicalValue label="computed root" value={root} /> : <span>Unavailable</span>}</li>
                <li className={registered && root ? root === registered ? 'match' : 'break' : undefined}>
                  <span>Registered root{registered && root ? root === registered ? ' — roots match' : ' — roots differ' : ''}</span>
                  {registered ? <TechnicalValue label="registered root" value={registered} /> : <span>Unavailable</span>}
                </li>
                {declared && registered && declared !== registered && <li className="break">
                  <span>Presentation root differs from Stellar</span>
                  <TechnicalValue label="presentation root" value={declared} />
                </li>}
              </ol>
            </li>
          })}</ul>
          {result.credential && <>
            <h3>Credential record</h3>
            <dl className="record">
              <dt>Issuer</dt><dd><TechnicalValue label="issuer address" value={result.credential.issuer} /></dd>
              <dt>Subject</dt><dd><TechnicalValue label="subject address" value={result.credential.subject} /></dd>
              <dt>Expiry</dt><dd>{expiryLabel(result.credential.expiry)}</dd>
            </dl>
          </>}
        </>}
      </section>
    </div>
  </>
}

function Build() {
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const [input, setInput] = useState('')
  const [id, setId] = useState('')
  const [claims, setClaims] = useState<Claim[]>([])
  const [selected, setSelected] = useState(new Set<string>())
  const [output, setOutput] = useState('')
  const [draft, setDraft] = useState('')
  useEffect(() => {
    let active = true
    const credentialId = Number(id)
    setDraft('')
    if (claims.length && selected.size && /^[1-9][0-9]*$/.test(id) && validId(credentialId)) {
      void buildPresentation(credentialId, claims, selected).then(presentation => {
        if (active) setDraft(JSON.stringify(presentation, null, 2))
      }).catch(() => undefined)
    }
    return () => { active = false }
  }, [claims, selected, id])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  function readClaims(event: FormEvent) {
    event.preventDefault()
    setError('')
    try {
      setClaims(parseClaims(input))
    } catch (cause) {
      setError(message(cause))
    }
  }

  async function generate() {
    setError('')
    setOutput('')
    const credentialId = Number(id)
    if (!/^[1-9][0-9]*$/.test(id) || !validId(credentialId)) {
      setError('Enter a positive credential ID up to 9007199254740991.')
      return
    }
    setBusy(true)
    try {
      const json = JSON.stringify(await buildPresentation(credentialId, claims, selected), null, 2)
      parsePresentation(json)
      setOutput(json)
    } catch (cause) {
      setError(message(cause))
    } finally {
      setBusy(false)
    }
  }

  return <>
    <div className="intro">
      <h1>Share selected claims</h1>
      <p>Paste the original claims, then choose what to share. Nothing leaves your browser while you build a presentation, and the app stores nothing.</p>
    </div>
    <div className="build-grid">
      <div>
        <form onSubmit={readClaims}>
          <label htmlFor="claims">Claims JSON</label>
          <p id="claim-format" className="help">Use the original JSON array with each claim’s key, value and salt. Keep the salt exactly as issued.</p>
          <textarea ref={inputRef} id="claims" spellCheck={false} autoComplete="off" aria-describedby="claim-format" rows={9} maxLength={maxInput} value={input} disabled={busy}
            onChange={event => {
              setInput(event.target.value)
              setClaims([])
              setSelected(new Set())
              setOutput('')
              setError('')
            }} />
          <div className="actions">
            <button disabled={busy || !input.trim()}>Read claims</button>
            {input && <button type="button" className="quiet" disabled={busy} onClick={() => {
              setInput('')
              setId('')
              setClaims([])
              setSelected(new Set())
              setOutput('')
              setError('')
              inputRef.current?.focus()
            }}>Clear claims</button>}
          </div>
        </form>
        {claims.length > 0 && <form onSubmit={event => { event.preventDefault(); void generate() }}>
          <label htmlFor="credential">Credential ID</label>
          <input id="credential" inputMode="numeric" maxLength={16} value={id} disabled={busy}
            onChange={event => { setId(event.target.value); setOutput('') }} />
          <fieldset disabled={busy}>
            <legend>Claims to reveal</legend>
            {claims.map(({ key, value }) => <label className="check" key={key}>
              <input type="checkbox" checked={selected.has(key)} onChange={event => {
                const next = new Set(selected)
                if (event.target.checked) next.add(key)
                else next.delete(key)
                setSelected(next)
                setOutput('')
              }} />
              <span><strong>{key}</strong><span>{value}</span></span>
            </label>)}
          </fieldset>
          <button disabled={busy || !selected.size}>Create presentation</button>
          <p className="help">{selected.size} of {claims.length} claims selected</p>
        </form>}
      </div>
      <section className="preview" aria-label="Presentation preview">
        <h2>Presentation preview</h2>
        {claims.length === 0 && <p>Read the original claims to see what you can share.</p>}
        {claims.length > 0 && <>
          <p>{selected.size} shared. {claims.length - selected.size} private.</p>
          {claims.length > selected.size && <div className="redactions" aria-hidden="true">
            {Array.from({ length: Math.min(5, claims.length - selected.size) }, (_, index) =>
              <span className="redaction" key={index} />)}
          </div>}
        </>}
        <div aria-live="polite">
          {busy && <p>Building presentation…</p>}
          {error && <div className="error"><p>{error}</p><p>Check the original claims and credential ID, then try again.</p></div>}
          {output && <p>Your presentation is ready to copy or download.</p>}
        </div>
        {!output && draft && <><label htmlFor="draft">Draft presentation JSON</label>
          <textarea id="draft" readOnly value={draft} rows={10} /></>}
        {output && <>
          <label htmlFor="output">Generated presentation JSON</label>
          <textarea id="output" spellCheck={false} readOnly value={output} rows={10} />
          <div className="actions"><CopyButton key={output} value={output}>Copy presentation</CopyButton>
          <a className="button-link" download="identra-presentation.json"
            href={'data:application/json;charset=utf-8,' + encodeURIComponent(output)}>
            Download presentation
          </a></div>
        </>}
      </section>
    </div>
  </>
}

function How() {
  return <>
    <div className="intro"><h1>How it works</h1></div>
    <svg className="flow" viewBox="0 0 360 245" role="img" aria-labelledby="flow-title flow-description">
      <title id="flow-title">How a credential gets checked</title>
      <desc id="flow-description">The issuer gives the holder a credential and registers its root on Stellar. The holder shares selected claims with the verifier. The verifier reads the root and status from Stellar.</desc>
      <defs><marker id="flow-tip" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto">
        <path d="m1 1 6 3-6 3" fill="none" stroke="currentColor" />
      </marker></defs>
      <g className="flow-nodes">
        <rect x="12" y="14" width="86" height="42" /><rect x="262" y="14" width="86" height="42" />
        <rect x="12" y="180" width="86" height="42" /><rect x="262" y="180" width="86" height="42" />
        <text x="55" y="40">Issuer</text><text x="305" y="40">Holder</text>
        <text x="55" y="206">Stellar</text><text x="305" y="206">Verifier</text>
      </g>
      <g className="flow-links" markerEnd="url(#flow-tip)">
        <path d="M104 35h151" /><path d="M55 64v108" /><path d="M305 64v108" /><path d="M104 201h151" />
      </g>
      <g className="flow-labels">
        <text x="180" y="25">Credential</text><text x="107" y="122">Registers root</text>
        <text x="245" y="122">Shared claims</text><text x="180" y="190">Root and status</text>
      </g>
    </svg>
    <p>A Merkle proof lets the verifier check that a shared claim belongs to the credential without seeing the other claims. A presentation is accepted when it shares at least one claim, every shared claim matches, and the credential status is Valid.</p>
    <p className="note">{identityLimit} Anyone with a copy can replay it.</p>
  </>
}

export function App() {
  const [page, setPage] = useState(currentPage)
  useEffect(() => {
    function navigate() {
      if (location.hash !== '#content') setPage(currentPage())
    }
    window.addEventListener('hashchange', navigate)
    return () => window.removeEventListener('hashchange', navigate)
  }, [])
  return <>
    <a className="skip" href="#content">Skip to content</a>
    <header><div className="shell bar">
      <a className="brand" href="#verify" onClick={() => setPage('verify')}><svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7">
        <path d="M3 18h6l4-6h8M3 6h6l4 6M18 9l3 3-3 3" /><circle cx="3" cy="6" r="1.5" /><circle cx="3" cy="18" r="1.5" />
      </svg>Identra <span>Testnet</span></a>
      <nav aria-label="Main navigation">
        {(Object.keys(labels) as Page[]).map(key => <a key={key} href={'#' + key}
          aria-current={page === key ? 'page' : undefined} onClick={() => setPage(key)}>{labels[key]}</a>)}
      </nav>
    </div></header>
    <main id="content" tabIndex={-1} className={page === 'how' ? 'shell reading' : 'shell'}>{page === 'verify' ? <Verify /> : page === 'build' ? <Build /> : <How />}</main>
  </>
}
