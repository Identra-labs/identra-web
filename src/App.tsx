import { useEffect, useRef, useState, type FormEvent } from 'react'
import demo from './demo.json'
import { buildPresentation } from './merkle'
import { maxInput, parseClaims, parsePresentation, validId, type Claim } from './schema'
import { verifyPresentation } from './verify'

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

  async function verify(json: string) {
    setBusy(true)
    setError('')
    setResult(undefined)
    try {
      setResult(await verifyPresentation(parsePresentation(json)))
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
      <h1>Verify a presentation</h1>
      <p>Check whether the claims match the credential and whether it is still valid on Stellar Testnet.</p>
    </div>
    <div className="verify-grid">
      <form onSubmit={event => { event.preventDefault(); void verify(input) }} aria-busy={busy}>
        <label htmlFor="presentation">Presentation JSON</label>
        <textarea ref={inputRef} id="presentation" spellCheck={false} autoComplete="off" value={input} rows={9} maxLength={maxInput} disabled={busy}
          onChange={event => { setInput(event.target.value); setResult(undefined); setError('') }} />
        <label htmlFor="upload">Or upload a JSON file</label>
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
          <button disabled={busy || !input.trim()}>Verify presentation</button>
          <button type="button" className="secondary" disabled={busy} onClick={loadDemo}>Load demo</button>
          {input && <button type="button" className="quiet" disabled={busy} onClick={() => {
            setInput('')
            setResult(undefined)
            setError('')
            inputRef.current?.focus()
          }}>Clear presentation</button>}
        </div>
      </form>
      <section className="panel" aria-label="Verification results" aria-live="polite" aria-atomic="true">
        <h2 className="results-heading">Verification results</h2>
        {busy && <p>Checking the presentation…</p>}
        {error && <div className="error"><p>{error}</p><p>Check the JSON or choose another presentation file.</p></div>}
        {!error && !busy && !result && <p>Paste or upload a presentation to check it. Load the demo to try an example.</p>}
        {result && <>
          <dl className="result-facts">
            <div>
              <dt>Claims match</dt>
              <dd>{claimMatchLabel(result.claims)}</dd>
            </div>
            <div><dt>Credential status</dt><dd>{result.status}</dd></div>
          </dl>
          <div className="decision">
            <p>Overall verdict</p>
            <h3 className="verdict">{result.accepted ? 'Accepted' : 'Not accepted'}</h3>
            <p>{identityLimit}</p>
          </div>
          {result.detail && <p className="error">{result.detail}</p>}
          <p className="note">Anyone with a copy can replay it. Check the presenter’s identity separately.</p>
          <h3>Claims shown</h3>
          {result.claims.length === 0 && <p>No claims were shared in this presentation.</p>}
          <ul className="proof-list">{result.claims.map(claim => <li key={claim.key}>
            <strong>{claim.key}</strong>
            <span>{claim.value}</span>
            <span className={claim.valid === true ? 'proof-ok' : 'proof-other'}>
              {claim.valid === null ? 'Proof unavailable' : claim.valid ? 'Valid proof' : 'Invalid proof'}
            </span>
          </li>)}</ul>
          {result.credential && <>
            <h3>Credential record</h3>
            <dl className="record">
              <dt>Registered fingerprint</dt><dd>{result.credential.root}</dd>
              <dt>Issuer</dt><dd>{result.credential.issuer}</dd>
              <dt>Subject</dt><dd>{result.credential.subject}</dd>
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
      <button disabled={busy || !selected.size}>Generate presentation</button>
      <p className="help">{selected.size} of {claims.length} claims selected</p>
    </form>}
    <div aria-live="polite">
      {busy && <p>Building presentation…</p>}
      {error && <div className="error"><p>{error}</p><p>Check the original claims and credential ID, then try again.</p></div>}
      {output && <p>Your presentation is ready to copy or download.</p>}
    </div>
    {output && <>
      <label htmlFor="output">Generated presentation JSON</label>
      <textarea id="output" spellCheck={false} readOnly value={output} rows={10} />
      <a className="button-link" download="identra-presentation.json"
        href={'data:application/json;charset=utf-8,' + encodeURIComponent(output)}>
        Download presentation
      </a>
    </>}
  </>
}

function How() {
  return <>
    <div className="intro"><h1>How it works</h1></div>
    <ol className="diagram" aria-label="Credential and presentation flow">
      <li><strong>Issuer</strong><span>Registers a fingerprint of the complete set of claims on Stellar Testnet.</span></li>
      <li><strong>Holder</strong><span>Chooses which claims to share and creates a presentation.</span></li>
      <li><strong>Verifier</strong><span>Checks the shared claims against the registered fingerprint and reads the credential status.</span></li>
    </ol>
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
      <a className="brand" href="#verify" onClick={() => setPage('verify')}>Identra <span>Testnet</span></a>
      <nav aria-label="Main navigation">
        {(Object.keys(labels) as Page[]).map(key => <a key={key} href={'#' + key}
          aria-current={page === key ? 'page' : undefined} onClick={() => setPage(key)}>{labels[key]}</a>)}
      </nav>
    </div></header>
    <main id="content" tabIndex={-1} className={page === 'verify' ? 'shell' : 'shell reading'}>{page === 'verify' ? <Verify /> : page === 'build' ? <Build /> : <How />}</main>
  </>
}
