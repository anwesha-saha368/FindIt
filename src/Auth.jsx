import { useState } from 'react'
import './Auth.css'

function Auth({ onLogin, onVisitor }) {
  const [mode, setMode] = useState('register')
  const [role, setRole] = useState('student')
  const [name, setName] = useState('')
  const [instituteId, setInstituteId] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setMessage('')

    if (mode === 'register' && password !== confirmPassword) {
      setMessage('Passwords do not match.')
      return
    }

    setLoading(true)

    const endpoint =
      mode === 'register'
        ? '/api/register'
        : '/api/login'

    const details =
      mode === 'register'
        ? {
            name,
            role,
            instituteId,
            email,
            password,
            confirmPassword,
          }
        : {
            email,
            password,
          }

    try {
      const response = await fetch(
        `https://findit-backend-podu.onrender.com${endpoint}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          credentials: 'include',
          body: JSON.stringify(details),
        }
      )

      const data = await response.json()

      if (!response.ok) {
        setMessage(data.message || 'Something went wrong.')
        return
      }

      if (mode === 'register') {
        setMessage(
          'Account created. You can now log in. Email verification is not active yet.'
        )
        setMode('login')
        setPassword('')
        setConfirmPassword('')
      } else {
        onLogin(data.user)
      }
    } catch {
      setMessage(
        'Cannot connect to the server. Please check that the backend is running.'
      )
    } finally {
      setLoading(false)
    }
  }

  function changeMode(nextMode) {
    setMode(nextMode)
    setMessage('')
    setPassword('')
    setConfirmPassword('')
  }

  return (
    <section className="auth-section">
      <div className="auth-card">
        <p className="auth-eyebrow">IEM COMMUNITY</p>

        <h2>
          {mode === 'register'
            ? 'Create your account'
            : 'Welcome back'}
        </h2>

        <p className="auth-description">
          {mode === 'register'
            ? 'Register as an IEM student or staff member.'
            : 'Log in to your FindIt account.'}
        </p>

        <div className="auth-tabs">
          <button
            type="button"
            className={mode === 'register' ? 'active' : ''}
            onClick={() => changeMode('register')}
          >
            Register
          </button>

          <button
            type="button"
            className={mode === 'login' ? 'active' : ''}
            onClick={() => changeMode('login')}
          >
            Login
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          {mode === 'register' && (
            <>
              <label htmlFor="auth-role">ACCOUNT TYPE</label>

              <select
                id="auth-role"
                value={role}
                onChange={(event) => setRole(event.target.value)}
              >
                <option value="student">IEM Student</option>
                <option value="staff">IEM Staff</option>
              </select>

              <label htmlFor="auth-name">FULL NAME</label>

              <input
                id="auth-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Enter your name"
                required
              />

              <label htmlFor="auth-id">
                {role === 'student'
                  ? 'UNIVERSITY REGISTRATION NUMBER'
                  : 'EMPLOYEE NUMBER'}
              </label>

              <input
                id="auth-id"
                value={instituteId}
                onChange={(event) => setInstituteId(event.target.value)}
                placeholder={
                  role === 'student'
                    ? 'Enter a fictional 15-digit test number'
                    : 'Enter a fictional test employee number'
                }
                inputMode={role === 'student' ? 'numeric' : 'text'}
                required
              />

              {role === 'student' && (
                <p className="auth-note">
                  Student registration numbers must contain 15 digits.
                  The year in the official email must match the year
                  in the registration number.
                </p>
              )}

              {role === 'staff' && (
                <p className="auth-note">
                  The staff ID and email format has not been confirmed.
                  This development form does not verify staff identity.
                </p>
              )}
            </>
          )}

          <label htmlFor="auth-email">EMAIL ADDRESS</label>

          <input
            id="auth-email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="Enter a test email address"
            required
          />

          <label htmlFor="auth-password">PASSWORD</label>

          <div className="auth-password-row">
            <input
              id="auth-password"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="At least 8 characters"
              minLength={8}
              required
            />

            <button
              type="button"
              className="auth-show-button"
              onClick={() => setShowPassword(!showPassword)}
            >
              {showPassword ? 'Hide' : 'Show'}
            </button>
          </div>

          {mode === 'register' && (
            <>
              <label htmlFor="auth-confirm-password">
                CONFIRM PASSWORD
              </label>

              <div className="auth-password-row">
                <input
                  id="auth-confirm-password"
                  type={showConfirmPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(event) =>
                    setConfirmPassword(event.target.value)
                  }
                  placeholder="Enter the password again"
                  minLength={8}
                  required
                />

                <button
                  type="button"
                  className="auth-show-button"
                  onClick={() =>
                    setShowConfirmPassword(!showConfirmPassword)
                  }
                >
                  {showConfirmPassword ? 'Hide' : 'Show'}
                </button>
              </div>
            </>
          )}

          <button
            className="auth-submit"
            type="submit"
            disabled={loading}
          >
            {loading
              ? 'Please wait...'
              : mode === 'register'
                ? 'Create Account'
                : 'Login'}
          </button>
        </form>

        {message && (
          <p className="auth-message" role="status">
            {message}
          </p>
        )}

        <button
          className="auth-visitor"
          type="button"
          onClick={onVisitor}
        >
          Continue as Visitor
        </button>

        <p className="auth-note">
          Development preview only. Use fictional test details.
          Official email verification and institute identity
          verification are not active.
        </p>
      </div>
    </section>
  )
}

export default Auth