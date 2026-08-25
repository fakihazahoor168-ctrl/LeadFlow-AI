import { BrowserRouter as Router, Routes, Route, NavLink } from 'react-router-dom'
import LeadForm from './pages/LeadForm'
import Dashboard from './pages/Dashboard'
import './index.css'

function Navbar() {
  return (
    <nav className="navbar">
      <NavLink to="/" className="navbar-brand">
        <div className="navbar-logo">⚡</div>
        <div>
          <div className="navbar-title">LeadFlow AI</div>
          <span className="navbar-subtitle">Powered by Gemini · HubSpot</span>
        </div>
      </NavLink>
      <div className="navbar-nav">
        <NavLink
          to="/"
          className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
          end
        >
          📋 Submit Lead
        </NavLink>
        <NavLink
          to="/dashboard"
          className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
        >
          📊 Dashboard
        </NavLink>
      </div>
    </nav>
  )
}

export default function App() {
  return (
    <Router>
      <Navbar />
      <Routes>
        <Route path="/" element={<LeadForm />} />
        <Route path="/dashboard" element={<Dashboard />} />
      </Routes>
    </Router>
  )
}
