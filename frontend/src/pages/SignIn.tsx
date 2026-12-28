import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { apiService, LoginData } from '../services/api'
import { useAuth } from '../context/useAuth'
import { ThemeToggle } from '../components/ThemeToggle'
import BrandLogo from '../components/BrandLogo'
import { getPortalBySlug, getPrimaryPortalForUser } from '../config/rolePortals'

function SignIn() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const requestedPortalSlug = searchParams.get('portal')
  const requestedPortal = getPortalBySlug(requestedPortalSlug)
  const { login } = useAuth()
  const [formData, setFormData] = useState<LoginData>({
    email: '',
    password: '',
  })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [allowRegistration, setAllowRegistration] = useState(true)

  useEffect(() => {
    apiService
      .getAccessStatus()
      .then((res) => setAllowRegistration(res.registration))
      .catch(() => {})
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      const response = await apiService.login(formData)
      const authedUser = await login(response.access_token, response.user)
      const userRoleNames = authedUser?.roles?.map((r) => r.name) || []
      const isSuper = Boolean(authedUser?.is_superuser) || userRoleNames.includes('Super Administrator')
      if (requestedPortal && (isSuper || userRoleNames.includes(requestedPortal.roleName))) {
        navigate(requestedPortal.portalPath)
      } else {
        const target = getPrimaryPortalForUser(userRoleNames, isSuper)
        navigate(target.portalPath)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed')
    } finally {
      setLoading(false)
    }
  }

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    })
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
            <h2 className="text-2xl font-semibold text-gray-900 tracking-tight mb-1">SignIn your Account</h2>
            {requestedPortal && (
              <p className="text-xs font-medium text-gray-600">
                Target Workspace: {requestedPortal.portalTitle}
              </p>
            )}
            {!allowRegistration && (
              <p className="text-sm text-gray-600">Use an administrator-provisioned account to sign in.</p>
            )}
          </div>
          {error && (
            <div className="mb-3 bg-gray-100 border border-gray-400 text-gray-900 px-4 py-2 rounded-lg text-sm">
              {error}
            </div>
          )}
          <form className="space-y-3" onSubmit={handleSubmit}>
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-1">
              Email address
            </label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
              value={formData.email}
              onChange={handleChange}
              className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-gray-900 focus:border-transparent transition-colors"
              placeholder="you@example.com"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="password" className="block text-sm font-medium text-gray-700">
                Password
              </label>
              <Link
                to="/forgot-password"
                state={{ email: formData.email }}
                className="text-xs font-medium text-gray-600 hover:text-gray-900 transition-colors"
              >
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <input
                id="password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                value={formData.password}
                onChange={handleChange}
                className="w-full px-4 py-2.5 pr-12 border border-gray-300 rounded-lg text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-gray-900 focus:border-transparent transition-colors"
                placeholder="••••••••"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                {showPassword ? (
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                  </svg>
                ) : (
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                  </svg>
                )}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-gray-900 text-white py-2.5 rounded-lg text-sm font-medium hover:bg-gray-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? 'Signing in...' : 'SignIn'}
          </button>
          </form>
        </div>

        {allowRegistration && (
          <p className="text-center text-sm text-gray-600 mt-3">
            Don&apos;t have an account?{' '}
            <Link to="/signup" className="font-medium text-gray-900 hover:text-gray-700 transition-colors">
              SignUp
            </Link>
          </p>
        )}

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

export default SignIn
