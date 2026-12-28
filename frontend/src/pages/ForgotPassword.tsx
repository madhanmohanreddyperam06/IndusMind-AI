import { useEffect, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { apiService } from '../services/api'
import { ThemeToggle } from '../components/ThemeToggle'
import BrandLogo from '../components/BrandLogo'

interface ForgotLocationState {
  email?: string
}

function validatePassword(password: string): string | null {
  if (password.length < 10) {
    return 'Password must be at least 10 characters long'
  }
  if (!/[A-Z]/.test(password)) {
    return 'Password must contain at least one uppercase letter'
  }
  if (!/[!@#$%^&*(),.?":{}|<>]/.test(password)) {
    return 'Password must contain at least one special character'
  }
  return null
}

function EyeIcon({ visible }: { visible: boolean }) {
  return visible ? (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.5}
        d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21"
      />
    </svg>
  ) : (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.5}
        d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
      />
    </svg>
  )
}

function ForgotPassword() {
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const urlToken = searchParams.get('token') || ''
  const initialEmail = ((location.state as ForgotLocationState | null)?.email || '').trim()

  const [mode, setMode] = useState<'request' | 'reset'>(urlToken ? 'reset' : 'request')
  const [email, setEmail] = useState(initialEmail)
  const [token, setToken] = useState(urlToken)
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [requestResult, setRequestResult] = useState<{ message: string; delivery: 'email' | 'local' } | null>(null)
  const [resetSuccess, setResetSuccess] = useState(false)

  useEffect(() => {
    if (urlToken) {
      setToken(urlToken)
      setMode('reset')
      setError('')
    }
  }, [urlToken])

  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const res = await apiService.forgotPassword(email.trim())
      setRequestResult(res)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process password reset request')
    } finally {
      setLoading(false)
    }
  }

  const handleConfirmReset = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')

    if (!token.trim()) {
      setError('Reset token is required')
      return
    }

    const passwordError = validatePassword(password)
    if (passwordError) {
      setError(passwordError)
      return
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match')
      return
    }

    setLoading(true)
    try {
      await apiService.resetPassword(token.trim(), password)
      setResetSuccess(true)
      setPassword('')
      setConfirmPassword('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reset password')
    } finally {
      setLoading(false)
    }
  }

  const switchToMode = (nextMode: 'request' | 'reset') => {
    setMode(nextMode)
    setError('')
    setResetSuccess(false)
  }

  return (
    <div className="min-h-screen bg-white flex items-center justify-center px-4 py-4 relative">
      <div className="absolute top-4 right-4">
        <ThemeToggle compact />
      </div>

      <div className="w-full max-w-[376px]">
        <div className="text-center mb-4">
          <Link to="/" className="inline-flex items-center justify-center gap-2.5">
            <BrandLogo className="w-8 h-8 text-gray-900 dark:text-white shrink-0" />
            <h1 className="text-2xl font-semibold text-gray-900 tracking-tight">IndusMind AI</h1>
          </Link>
        </div>

        <div className="bg-white border border-gray-200 rounded-xl px-5 py-4">
          <div className="text-center mb-4">
            <h2 className="text-2xl font-semibold text-gray-900 tracking-tight mb-1">
              {mode === 'request' ? 'Reset your password' : 'Set a new password'}
            </h2>
            <p className="text-xs text-gray-600">
              {mode === 'request'
                ? 'Enter your account email to request a recovery token.'
                : 'Enter your recovery token and choose a new password.'}
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-3 bg-gray-100 border border-gray-400 text-gray-900 px-4 py-2 rounded-lg text-sm"
            >
              {error}
            </div>
          )}

          {resetSuccess ? (
            <div className="space-y-3">
              <div
                role="status"
                className="bg-gray-100 border border-gray-300 text-gray-900 px-4 py-2.5 rounded-lg text-sm"
              >
                Your password has been updated. All prior sessions have been signed out.
              </div>
              <Link
                to="/signin"
                className="block w-full text-center bg-gray-900 text-white py-2.5 rounded-lg text-sm font-medium hover:bg-gray-800 transition-colors"
              >
                Continue to SignIn
              </Link>
            </div>
          ) : mode === 'request' ? (
            <div className="space-y-3">
              {requestResult && (
                <div
                  role="status"
                  className="bg-gray-100 border border-gray-300 text-gray-900 px-4 py-2.5 rounded-lg text-xs leading-relaxed space-y-1.5"
                >
                  <p>{requestResult.message}</p>
                  {requestResult.delivery === 'local' && (
                    <p className="text-gray-600">
                      SMTP email is not configured on this server; inspect the backend logs for your reset token or URL.
                    </p>
                  )}
                </div>
              )}

              <form className="space-y-3" onSubmit={handleRequestReset}>
                <div>
                  <label htmlFor="reset_email" className="block text-sm font-medium text-gray-700 mb-1">
                    Email address
                  </label>
                  <input
                    id="reset_email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-gray-900 dark:focus:ring-white focus:border-transparent transition-colors"
                    placeholder="you@example.com"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-gray-900 text-white py-2.5 rounded-lg text-sm font-medium hover:bg-gray-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {loading ? 'Sending instructions...' : 'Send Reset Instructions'}
                </button>
              </form>

              <div className="text-center pt-1">
                <button
                  type="button"
                  onClick={() => switchToMode('reset')}
                  className="text-xs font-medium text-gray-700 hover:text-gray-900 underline underline-offset-2 transition-colors"
                >
                  Already have a reset token? Enter it here
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <form className="space-y-3" onSubmit={handleConfirmReset}>
                <div>
                  <label htmlFor="reset_token" className="block text-sm font-medium text-gray-700 mb-1">
                    Reset token
                  </label>
                  <input
                    id="reset_token"
                    name="token"
                    type="text"
                    required
                    value={token}
                    onChange={(e) => setToken(e.target.value)}
                    className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-gray-900 dark:focus:ring-white focus:border-transparent transition-colors"
                    placeholder="Paste your reset token"
                  />
                </div>

                <div>
                  <label htmlFor="new_password" className="block text-sm font-medium text-gray-700 mb-1">
                    New password
                  </label>
                  <div className="relative">
                    <input
                      id="new_password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full px-4 py-2.5 pr-12 border border-gray-300 rounded-lg text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-gray-900 dark:focus:ring-white focus:border-transparent transition-colors"
                      placeholder="••••••••"
                    />
                    <button
                      type="button"
                      aria-pressed={showPassword}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                    >
                      <EyeIcon visible={showPassword} />
                    </button>
                  </div>
                </div>

                <div>
                  <label htmlFor="confirm_new_password" className="block text-sm font-medium text-gray-700 mb-1">
                    Confirm password
                  </label>
                  <div className="relative">
                    <input
                      id="confirm_new_password"
                      name="confirm_password"
                      type={showConfirmPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="w-full px-4 py-2.5 pr-12 border border-gray-300 rounded-lg text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-gray-900 dark:focus:ring-white focus:border-transparent transition-colors"
                      placeholder="••••••••"
                    />
                    <button
                      type="button"
                      aria-pressed={showConfirmPassword}
                      aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                    >
                      <EyeIcon visible={showConfirmPassword} />
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-gray-900 text-white py-2.5 rounded-lg text-sm font-medium hover:bg-gray-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {loading ? 'Updating password...' : 'Update Password'}
                </button>
              </form>

              <div className="text-center pt-1">
                <button
                  type="button"
                  onClick={() => switchToMode('request')}
                  className="text-xs font-medium text-gray-700 hover:text-gray-900 underline underline-offset-2 transition-colors"
                >
                  Request a new reset token
                </button>
              </div>
            </div>
          )}
        </div>

        <p className="text-center text-sm text-gray-600 mt-3">
          Remembered your password?{' '}
          <Link to="/signin" className="font-medium text-gray-900 hover:text-gray-700 transition-colors">
            SignIn
          </Link>
        </p>

        <div className="text-center mt-3">
          <Link
            to="/"
            className="inline-flex items-center text-sm text-gray-600 hover:text-gray-900 transition-colors"
          >
            <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
            Back to home
          </Link>
        </div>
      </div>
    </div>
  )
}

export default ForgotPassword
