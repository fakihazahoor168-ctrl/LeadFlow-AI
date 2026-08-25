import { useState, useEffect, useCallback } from 'react'
import axios from 'axios'

const API_BASE = 'http://localhost:5000'

const SCORE_CONFIG = {
  HOT: { emoji: '🔴', color: '#ff4757', statColor: '#ff4757' },
  WARM: { emoji: '🟡', color: '#ffd32a', statColor: '#ffd32a' },
  COLD: { emoji: '🔵', color: '#70a1ff', statColor: '#70a1ff' },
}

function timeAgo(dateStr) {
  const diff = (Date.now() - new Date(dateStr)) / 1000
  if (diff < 60) return `${Math.floor(diff)}s ago`
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`
  return new Date(dateStr).toLocaleDateString()
}

function StatCard({ icon, value, label, color }) {
  return (
    <div className="stat-card" style={{ '--stat-color': color }}>
      <div className="stat-icon">{icon}</div>
      <div className="stat-value">{value}</div>
      <div className="stat-label">{label}</div>
    </div>
  )
}

export default function Dashboard() {
  const [leads, setLeads] = useState([])
  const [stats, setStats] = useState({})
  const [loading, setLoading] = useState(true)
  const [lastUpdated, setLastUpdated] = useState(null)
  const [filter, setFilter] = useState('ALL')
  const [selectedLead, setSelectedLead] = useState(null)

  const fetchData = useCallback(async () => {
    try {
      const [leadsRes, statsRes] = await Promise.all([
        axios.get(`${API_BASE}/api/leads`),
        axios.get(`${API_BASE}/api/stats`),
      ])
      setLeads(leadsRes.data)
      setStats(statsRes.data)
      setLastUpdated(new Date())
    } catch (err) {
      console.error('Failed to fetch leads:', err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchData()
    const interval = setInterval(fetchData, 30000)
    return () => clearInterval(interval)
  }, [fetchData])

  const filteredLeads = filter === 'ALL'
    ? leads
    : leads.filter(l => l.qualification?.score === filter)

  return (
    <main className="page">
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 32 }}>
        <div>
          <div className="hero-badge" style={{ marginBottom: 12 }}>
            <span className="pulse-dot" /> Live Dashboard
          </div>
          <h1 style={{ fontSize: 36, fontWeight: 800, marginBottom: 8 }}>Lead Intelligence</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>
            {lastUpdated ? `Last updated ${timeAgo(lastUpdated.toISOString())} · Auto-refreshes every 30s` : 'Loading...'}
          </p>
        </div>
        <button
          id="refresh-btn"
          onClick={fetchData}
          className="btn"
          style={{
            background: 'var(--bg-card)',
            border: '1px solid var(--border)',
            color: 'var(--text-primary)',
            padding: '10px 20px',
            fontSize: 14,
          }}
        >
          🔄 Refresh
        </button>
      </div>

      {/* Stats */}
      <div className="stats-grid">
        <StatCard icon="📥" value={loading ? '—' : stats.total ?? 0} label="Total Leads" color="var(--accent-light)" />
        <StatCard icon="📅" value={loading ? '—' : stats.today ?? 0} label="Today" color="var(--accent)" />
        <StatCard icon="🔴" value={loading ? '—' : stats.hot ?? 0} label="Hot Leads" color="var(--hot)" />
        <StatCard icon="🟡" value={loading ? '—' : stats.warm ?? 0} label="Warm Leads" color="var(--warm)" />
        <StatCard icon="🔵" value={loading ? '—' : stats.cold ?? 0} label="Cold Leads" color="var(--cold)" />
        <StatCard icon="⚡" value={loading ? '—' : stats.hotToday ?? 0} label="Hot Today" color="var(--hot)" />
      </div>

      {/* Filter Tabs */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 20 }}>
        {['ALL', 'HOT', 'WARM', 'COLD'].map(f => (
          <button
            key={f}
            id={`filter-${f.toLowerCase()}`}
            onClick={() => setFilter(f)}
            className="btn"
            style={{
              padding: '8px 18px',
              fontSize: 13,
              background: filter === f ? (SCORE_CONFIG[f]?.color || 'var(--accent)') : 'var(--bg-card)',
              border: `1px solid ${filter === f ? (SCORE_CONFIG[f]?.color || 'var(--accent)') : 'var(--border)'}`,
              color: filter === f ? (f === 'WARM' ? '#000' : '#fff') : 'var(--text-secondary)',
              fontWeight: filter === f ? 700 : 500,
            }}
          >
            {f === 'ALL' ? '📋 All' : `${SCORE_CONFIG[f].emoji} ${f}`}
            {' '}
            <span style={{ opacity: 0.7, fontSize: 11 }}>
              ({f === 'ALL' ? (stats.total ?? 0) : (stats[f.toLowerCase()] ?? 0)})
            </span>
          </button>
        ))}
      </div>

      {/* Leads Table */}
      <div className="card" style={{ padding: 0 }}>
        {loading ? (
          <div className="empty-state">
            <div className="spinner" style={{ width: 40, height: 40, margin: '0 auto 16px' }} />
            <p>Loading leads...</p>
          </div>
        ) : filteredLeads.length === 0 ? (
          <div className="empty-state">
            <div className="icon">📭</div>
            <h3>No leads yet</h3>
            <p>Submit a lead from the form to see it here.</p>
          </div>
        ) : (
          <div className="leads-table-wrapper">
            <table className="leads-table">
              <thead>
                <tr>
                  <th>Lead</th>
                  <th>Company</th>
                  <th>Score</th>
                  <th>Confidence</th>
                  <th>Source</th>
                  <th>HubSpot</th>
                  <th>Time</th>
                </tr>
              </thead>
              <tbody>
                {filteredLeads.map((lead) => {
                  const score = lead.qualification?.score
                  const cfg = SCORE_CONFIG[score]
                  return (
                    <tr
                      key={lead.id}
                      style={{ cursor: 'pointer' }}
                      onClick={() => setSelectedLead(selectedLead?.id === lead.id ? null : lead)}
                    >
                      <td>
                        <div className="lead-name">{lead.name}</div>
                        <div className="lead-email">{lead.email}</div>
                      </td>
                      <td>
                        <div className="lead-company">{lead.company || '—'}</div>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{lead.jobTitle || ''}</div>
                      </td>
                      <td>
                        {score ? (
                          <span className={`score-badge ${score}`}>
                            {cfg.emoji} {score}
                          </span>
                        ) : '—'}
                      </td>
                      <td>
                        {lead.qualification?.confidence ? (
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <div className="confidence-bar">
                              <div
                                className="confidence-fill"
                                style={{
                                  width: `${lead.qualification.confidence}%`,
                                  background: cfg?.color || 'var(--accent)',
                                }}
                              />
                            </div>
                            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                              {lead.qualification.confidence}%
                            </span>
                          </div>
                        ) : '—'}
                      </td>
                      <td>
                        <span style={{ fontSize: 12, background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 6, padding: '3px 10px', color: 'var(--text-secondary)' }}>
                          {lead.source || 'Web Form'}
                        </span>
                      </td>
                      <td>
                        <span style={{ fontSize: 12, color: lead.hubspotStatus === 'saved' ? 'var(--success)' : 'var(--warm)' }}>
                          {lead.hubspotStatus === 'saved' ? '✅ Saved' : '⏳ Pending'}
                        </span>
                      </td>
                      <td className="lead-time">{timeAgo(lead.createdAt)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Lead Detail Panel */}
      {selectedLead && (
        <div className="card fade-up" style={{ marginTop: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
            <h2 style={{ fontSize: 18, fontWeight: 700 }}>
              {SCORE_CONFIG[selectedLead.qualification?.score]?.emoji} Lead Details — {selectedLead.name}
            </h2>
            <button
              onClick={() => setSelectedLead(null)}
              style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', fontSize: 20 }}
            >
              ✕
            </button>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16, marginBottom: 20 }}>
            {[
              ['📧 Email', selectedLead.email],
              ['📞 Phone', selectedLead.phone || 'Not provided'],
              ['🏢 Company', selectedLead.company || 'Not provided'],
              ['💼 Job Title', selectedLead.jobTitle || 'Not provided'],
              ['📡 Source', selectedLead.source || 'Web Form'],
              ['🕐 Received', new Date(selectedLead.createdAt).toLocaleString()],
            ].map(([label, value]) => (
              <div key={label} style={{ background: 'var(--bg-card)', borderRadius: 10, padding: '12px 16px' }}>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 4 }}>{label}</div>
                <div style={{ fontSize: 14, fontWeight: 500 }}>{value}</div>
              </div>
            ))}
          </div>
          {selectedLead.message && (
            <div style={{ background: 'var(--bg-card)', borderRadius: 10, padding: 16, marginBottom: 16 }}>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 8 }}>💬 MESSAGE</div>
              <div style={{ fontSize: 14, lineHeight: 1.6 }}>{selectedLead.message}</div>
            </div>
          )}
          {selectedLead.qualification && (
            <div style={{
              background: `linear-gradient(135deg, ${SCORE_CONFIG[selectedLead.qualification.score]?.color}22, transparent)`,
              border: `1px solid ${SCORE_CONFIG[selectedLead.qualification.score]?.color}44`,
              borderRadius: 10,
              padding: 16,
            }}>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 8 }}>🤖 AI ANALYSIS</div>
              <div style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
                <span className={`score-badge ${selectedLead.qualification.score}`}>
                  {SCORE_CONFIG[selectedLead.qualification.score]?.emoji} {selectedLead.qualification.score}
                </span>
                <span style={{ fontSize: 14, color: 'var(--text-secondary)' }}>
                  Confidence: <strong style={{ color: SCORE_CONFIG[selectedLead.qualification.score]?.color }}>{selectedLead.qualification.confidence}%</strong>
                </span>
              </div>
              <div style={{ marginTop: 10, fontSize: 14, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                <strong>Reason:</strong> {selectedLead.qualification.reason}
              </div>
              {selectedLead.qualification.suggestedResponse && (
                <div style={{ marginTop: 10, fontSize: 13, color: 'var(--text-muted)', fontStyle: 'italic', lineHeight: 1.5 }}>
                  <strong style={{ color: 'var(--text-secondary)', fontStyle: 'normal' }}>Auto-reply sent:</strong> "{selectedLead.qualification.suggestedResponse}"
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </main>
  )
}
