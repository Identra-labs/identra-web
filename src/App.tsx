import { useEffect, useRef, useState, type FormEvent } from 'react'
import demo from './demo.json'
import { buildPresentation } from './merkle'
import { maxInput, parseClaims, parsePresentation, validId, type Claim } from './schema'
import { verifyPresentation } from './verify'

const disclaimer = 'A presentation proves the revealed claims belong to a credential with an on-chain root. It does not prove the presenter is the subject. Anyone with a copy can replay it.'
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
      <p>Check disclosed claims against the credential registry on Stellar Testnet.</p>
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
        {busy && <p>Working…</p>}
        {error && <p className="error">{error}</p>}
        {!error && !busy && !result && <p>Paste or upload a presentation, or load the testnet demo.</p>}
        {result && <>
          <h2 className={result.accepted ? 'verdict accepted' : 'verdict declined'}>{result.accepted ? 'Accepted' : 'Not accepted'}</h2>
          <p>Credential status <strong>{result.status}</strong></p>
          {result.detail && <p className="error">{result.detail}</p>}
          {result.credential && <dl>
            <dt>On-chain root</dt><dd>{result.credential.root}</dd>
            <dt>Issuer</dt><dd>{result.credential.issuer}</dd>
            <dt>Subject</dt><dd>{result.credential.subject}</dd>
            <dt>Expiry</dt><dd>{expiryLabel(result.credential.expiry)}</dd>
          </dl>}
          <h3>Claim proofs</h3>
          {result.claims.length === 0 && <p>No claims were revealed.</p>}
          <ul className="proof-list">{result.claims.map(claim => <li key={claim.key}>
            <strong>{claim.key}</strong>
            <span>{claim.value}</span>
            <span className={claim.valid === true ? 'proof-ok' : 'proof-other'}>
              {claim.valid === null ? 'Proof unavailable' : claim.valid ? 'Valid proof' : 'Invalid proof'}
            </span>
          </li>)}</ul>
        </>}
      </section>
    </div>
    <p className="note">{disclaimer}</p>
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
      <h1>Build a presentation</h1>
      <p>Include all original claims to recover the credential root. Choose which claims to reveal. Nothing leaves your browser, and the app stores nothing.</p>
    </div>
    <form onSubmit={readClaims}>
      <label htmlFor="claims">Claims JSON</label>
      <p id="claim-format" className="help">Enter an array of objects with key, value and salt fields. Use strings and 64-character lowercase hex salts.</p>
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
          <span>{key} · {value}</span>
        </label>)}
      </fieldset>
      <button disabled={busy || !selected.size}>Generate presentation</button>
      <p className="help">{selected.size} of {claims.length} claims selected</p>
    </form>}
    <div aria-live="polite">
      {busy && <p>Building presentation…</p>}
      {error && <p className="error">{error}</p>}
      {output && <p>Presentation ready. Select the JSON to copy it.</p>}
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
      <li><strong>Issuer</strong><span>Commits the claim tree root to the credential registry.</span></li>
      <li><strong>Holder</strong><span>Shares selected claims, their salts and their Merkle paths.</span></li>
      <li><strong>Verifier</strong><span>Rebuilds each path and checks the root and status on Stellar Testnet.</span></li>
    </ol>
    <p>Each Merkle path shows how to hash a disclosed claim up to the same root. The verifier accepts only when at least one claim is disclosed, every proof matches, and the credential status is Valid.</p>
    <p className="note">{disclaimer}</p>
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
    <main id="content" tabIndex={-1} className="shell">{page === 'verify' ? <Verify /> : page === 'build' ? <Build /> : <How />}</main>
  </>
}
