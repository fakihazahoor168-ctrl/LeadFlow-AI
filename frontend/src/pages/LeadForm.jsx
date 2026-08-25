import { useState } from 'react'
import axios from 'axios'

const API_BASE = 'http://localhost:5000'

const SCORE_CONFIG = {
  HOT: { emoji: '🔴', label: 'Hot Lead', color: '#ff4757' },
  WARM: { emoji: '🟡', label: 'Warm Lead', color: '#ffd32a' },
  COLD: { emoji: '🔵', label: 'Cold Lead', color: '#70a1ff' },
}

export default function LeadForm() {
  const [form, setForm] = useState({
    name: '', email: '', phone: '',
    company: '', jobTitle: '', message: '',
  })
  const [status, setStatus] = useState(null) // null | 'loading' | 'success' | 'error'
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')

  function handleChange(e) {
    setForm(prev => ({ ...prev, [e.target.name]: e.target.value }))
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setStatus('loading')
    setResult(null)
    setError('')
    try {
      const res = await axios.post(`${API_BASE}/webhook/lead`, {
        ...form,
        source: 'Web Form',
      })
      setResult(res.data)
      setStatus('success')
      setForm({ name: '', email: '', phone: '', company: '', jobTitle: '', message: '' })
    } catch (err) {
      setError(err.response?.data?.error || 'Something went wrong. Is the backend running?')
      setStatus('error')
    }
  }

  const scoreCfg = result ? SCORE_CONFIG[result.score] : null

  return (
    <main className="page">
      {/* Hero */}
      <div className="hero fade-up">
        <div className="hero-badge">
          <span>⚡</span> AI-Powered Lead Qualification
        </div>
        <h1>Submit a <span>Lead</span></h1>
        <p>
          Fill in the details below. Our Gemini AI will instantly qualify the lead
          as Hot, Warm, or Cold and route it to the right team.
        </p>
      </div>

      {/* Form Card */}
      <div className="card fade-up" style={{ maxWidth: 720, margin: '0 auto' }}>
        <form onSubmit={handleSubmit}>
          <div className="form-grid">
            {/* Name */}
            <div className="form-group">
              <label className="form-label">Full Name <span>*</span></label>
              <input
                id="lead-name"
                className="form-input"
                name="name"
                placeholder="e.g. Sarah Johnson"
                value={form.name}
                onChange={handleChange}
                required
              />
            </div>

            {/* Email */}
            <div className="form-group">
              <label className="form-label">Email Address <span>*</span></label>
              <input
                id="lead-email"
                className="form-input"
                name="email"
                type="email"
                placeholder="e.g. sarah@company.com"
                value={form.email}
                onChange={handleChange}
                required
              />
            </div>

            {/* Phone */}
            <div className="form-group">
              <label className="form-label">Phone Number</label>
              <input
                id="lead-phone"
                className="form-input"
                name="phone"
                placeholder="e.g. +1 (555) 000-0000"
                value={form.phone}
                onChange={handleChange}
              />
            </div>

            {/* Company */}
            <div className="form-group">
              <label className="form-label">Company</label>
              <input
                id="lead-company"
                className="form-input"
                name="company"
                placeholder="e.g. Acme Corp"
                value={form.company}
                onChange={handleChange}
              />
            </div>

            {/* Job Title */}
            <div className="form-group full-width">
              <label className="form-label">Job Title</label>
              <input
                id="lead-job-title"
                className="form-input"
                name="jobTitle"
                placeholder="e.g. Chief Technology Officer"
                value={form.jobTitle}
                onChange={handleChange}
              />
            </div>

            {/* Message */}
            <div className="form-group full-width">
              <label className="form-label">Message / Inquiry <span>*</span></label>
              <textarea
                id="lead-message"
                className="form-textarea"
                name="message"
                placeholder="Tell us about your needs, budget, timeline..."
                value={form.message}
                onChange={handleChange}
                required
              />
            </div>
          </div>

          <button
            id="submit-lead-btn"
            type="submit"
            className="btn btn-primary"
            disabled={status === 'loading'}
          >
            {status === 'loading' ? (
              <>
                <span className="spinner" />
                Qualifying with AI...
              </>
            ) : (
              <>⚡ Submit & Qualify Lead</>
            )}
          </button>
        </form>

        {/* Success Result */}
        {status === 'success' && result && scoreCfg && (
          <div className="alert alert-success fade-up" style={{ marginTop: 24, flexDirection: 'column', gap: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ fontSize: 24 }}>{scoreCfg.emoji}</span>
              <div>
                <div style={{ fontWeight: 700, fontSize: 16 }}>Lead Submitted Successfully!</div>
                <div style={{ opacity: 0.8 }}>AI classified this lead in seconds.</div>
              </div>
            </div>
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              gap: 12,
              background: 'rgba(0,0,0,0.2)',
              borderRadius: 10,
              padding: 16,
            }}>
              <div>
                <div style={{ fontSize: 11, opacity: 0.6, marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.5px' }}>Lead Score</div>
                <span className={`score-badge ${result.score}`}>{scoreCfg.emoji} {result.score}</span>
              </div>
              <div>
                <div style={{ fontSize: 11, opacity: 0.6, marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.5px' }}>Confidence</div>
                <div style={{ fontWeight: 700, fontSize: 20, color: scoreCfg.color }}>{result.confidence}%</div>
              </div>
              <div>
                <div style={{ fontSize: 11, opacity: 0.6, marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.5px' }}>HubSpot</div>
                <div style={{ fontSize: 13, color: result.hubspotSaved ? '#2ed573' : '#ffd32a' }}>
                  {result.hubspotSaved ? '✅ Saved' : '⚠️ Check config'}
                </div>
              </div>
            </div>
            <div style={{ fontSize: 13, opacity: 0.8, background: 'rgba(0,0,0,0.2)', borderRadius: 8, padding: '10px 14px' }}>
              🤖 <strong>AI Reason:</strong> {result.reason}
            </div>
          </div>
        )}

        {/* Error */}
        {status === 'error' && (
          <div className="alert alert-error">
            <span>❌</span>
            <div>
              <div style={{ fontWeight: 600 }}>Submission Failed</div>
              <div style={{ opacity: 0.8, marginTop: 4 }}>{error}</div>
            </div>
          </div>
        )}
      </div>

      {/* How It Works */}
      <div style={{ maxWidth: 720, margin: '40px auto 0', display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16 }}>
        {[
          { icon: '📋', title: 'You Submit', desc: 'Fill out the form with lead details' },
          { icon: '🤖', title: 'AI Qualifies', desc: 'Gemini AI scores: Hot, Warm, or Cold' },
          { icon: '⚡', title: 'Auto-Routed', desc: 'CRM saved, team notified instantly' },
        ].map((step, i) => (
          <div key={i} className="card" style={{ textAlign: 'center', padding: '24px 16px' }}>
            <div style={{ fontSize: 32, marginBottom: 10 }}>{step.icon}</div>
            <div style={{ fontWeight: 700, marginBottom: 6 }}>{step.title}</div>
            <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>{step.desc}</div>
          </div>
        ))}
      </div>
    </main>
  )
}
