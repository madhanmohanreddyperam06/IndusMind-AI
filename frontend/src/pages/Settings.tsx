import React, { useCallback, useEffect, useState } from 'react';
import { Activity, CheckCircle2, Cpu, RefreshCw, Save, Sliders, XCircle } from 'lucide-react';
import { apiService } from '../services/api';
import { useAuth } from '../context/useAuth';
import { ThemeToggle } from '../components/ThemeToggle';
import { useTheme } from '../context/useTheme';

const Settings: React.FC = () => {
  const { hasPermission } = useAuth();
  const { mode, resolvedTheme } = useTheme();
  const canUpdateSettings = hasPermission('settings.update');
  const canViewHealth = hasPermission('system.health');
  const canChat = hasPermission('ai.chat');

  const [llmProvider, setLlmProvider] = useState<'openai' | 'gemini' | 'ollama'>('openai');
  const [activeRuntimeProvider, setActiveRuntimeProvider] = useState<string>('openai');
  const [temperature, setTemperature] = useState<number>(0.2);
  const [chunkSize, setChunkSize] = useState<number>(500);
  const [chunkOverlap, setChunkOverlap] = useState<number>(50);
  const [models, setModels] = useState<{
    openai_model?: string;
    gemini_model?: string;
    ollama_model?: string;
    embedding_model_name?: string;
  }>({});
  const [providers, setProviders] = useState<
    Array<{ name: string; type: string; available: boolean; model?: string }>
  >([]);
  const [workspaceHealthy, setWorkspaceHealthy] = useState<boolean | null>(null);
  const [ragHealth, setRagHealth] = useState<{ status: string; providers: Record<string, boolean> } | null>(null);
  const [embeddingsHealth, setEmbeddingsHealth] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [savedNotice, setSavedNotice] = useState('');

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const cfg = await apiService.getRagConfig();
      setActiveRuntimeProvider(cfg.llm_provider);
      if (cfg.llm_provider === 'openai' || cfg.llm_provider === 'gemini' || cfg.llm_provider === 'ollama') {
        setLlmProvider(cfg.llm_provider);
      }
      setTemperature(cfg.temperature);
      setChunkSize(cfg.default_chunk_size);
      setChunkOverlap(cfg.default_chunk_overlap);
      setModels({
        openai_model: cfg.openai_model,
        gemini_model: cfg.gemini_model,
        ollama_model: cfg.ollama_model,
        embedding_model_name: cfg.embedding_model_name,
      });

      const optionalCalls: Promise<void>[] = [];
      if (canChat) {
        optionalCalls.push(
          apiService
            .getRagProviders()
            .then((list) => setProviders(list))
            .catch(() => {})
        );
      }
      if (canViewHealth) {
        optionalCalls.push(
          apiService
            .getWorkspaceHealth()
            .then((res) => setWorkspaceHealthy(res.healthy))
            .catch(() => setWorkspaceHealthy(false)),
          apiService
            .getRagHealth()
            .then((res) => setRagHealth(res))
            .catch(() => {}),
          apiService
            .getEmbeddingsHealth()
            .then((res) => setEmbeddingsHealth(res))
            .catch(() => {})
        );
      }
      await Promise.all(optionalCalls);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load workspace settings');
    } finally {
      setLoading(false);
    }
  }, [canChat, canViewHealth]);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSavedNotice('');

    if (chunkOverlap >= chunkSize) {
      setError('Chunk overlap must be strictly smaller than chunk size.');
      return;
    }

    setSaving(true);
    try {
      await apiService.updatePreferences({
        llm_provider: llmProvider,
        temperature,
        default_chunk_size: chunkSize,
        default_chunk_overlap: chunkOverlap,
      });
      setActiveRuntimeProvider(llmProvider);
      setSavedNotice('Workspace AI preferences saved and active.');
      await loadSettings();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save preferences');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Settings &amp; AI Runtime</h1>
          <p className="text-sm text-gray-600 mt-1">
            Configure theme appearance, LLM provider routing, chunking parameters, and monitor runtime health.
          </p>
        </div>
        <button
          type="button"
          onClick={loadSettings}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-300 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 self-start sm:self-auto"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          Refresh Status
        </button>
      </div>

      {error && (
        <div className="bg-gray-100 border border-gray-400 text-gray-900 px-4 py-3 rounded-lg text-sm">
          {error}
        </div>
      )}
      {savedNotice && (
        <div className="bg-gray-100 border border-gray-300 text-gray-900 px-4 py-3 rounded-lg text-sm">
          {savedNotice}
        </div>
      )}

      <section className="bg-white rounded-xl border border-gray-200 p-6 space-y-4 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-gray-900">Appearance</h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Choose System preference or lock Light / Dark mode across tabs (currently resolved: {resolvedTheme}, mode: {mode}).
            </p>
          </div>
          <ThemeToggle />
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <form
          onSubmit={handleSave}
          className="lg:col-span-2 bg-white rounded-xl border border-gray-200 p-6 space-y-5 shadow-sm"
        >
          <div className="flex items-center justify-between border-b border-gray-200 pb-3">
            <div className="flex items-center gap-2">
              <Sliders className="h-4 w-4 text-gray-900" aria-hidden="true" />
              <h2 className="text-base font-semibold text-gray-900">AI &amp; Chunking Configuration</h2>
            </div>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-gray-100 text-gray-900 border border-gray-300">
              Active: {activeRuntimeProvider}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="llm-provider" className="block text-xs font-medium text-gray-600 mb-1.5">
                LLM Provider
              </label>
              <select
                id="llm-provider"
                value={llmProvider}
                disabled={!canUpdateSettings || saving}
                onChange={(e) => setLlmProvider(e.target.value as 'openai' | 'gemini' | 'ollama')}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-gray-900 dark:focus:ring-white disabled:opacity-60"
              >
                <option value="openai">OpenAI ({models.openai_model || 'gpt-4.1-mini'})</option>
                <option value="gemini">Google Gemini ({models.gemini_model || 'gemini-3.1-flash-lite'})</option>
                <option value="ollama">Ollama ({models.ollama_model || 'llama3.2'})</option>
              </select>
            </div>

            <div>
              <label htmlFor="temperature" className="block text-xs font-medium text-gray-600 mb-1.5">
                Temperature ({temperature.toFixed(2)})
              </label>
              <input
                id="temperature"
                type="number"
                step="0.05"
                min={0}
                max={2}
                disabled={!canUpdateSettings || saving}
                value={temperature}
                onChange={(e) => setTemperature(Number(e.target.value))}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-gray-900 dark:focus:ring-white disabled:opacity-60"
              />
            </div>

            <div>
              <label htmlFor="chunk-size" className="block text-xs font-medium text-gray-600 mb-1.5">
                Default Chunk Size (tokens/chars)
              </label>
              <input
                id="chunk-size"
                type="number"
                min={100}
                max={1000}
                disabled={!canUpdateSettings || saving}
                value={chunkSize}
                onChange={(e) => setChunkSize(Number(e.target.value))}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-gray-900 dark:focus:ring-white disabled:opacity-60"
              />
            </div>

            <div>
              <label htmlFor="chunk-overlap" className="block text-xs font-medium text-gray-600 mb-1.5">
                Default Chunk Overlap
              </label>
              <input
                id="chunk-overlap"
                type="number"
                min={0}
                max={999}
                disabled={!canUpdateSettings || saving}
                value={chunkOverlap}
                onChange={(e) => setChunkOverlap(Number(e.target.value))}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-gray-900 dark:focus:ring-white disabled:opacity-60"
              />
            </div>
          </div>

          <div className="bg-gray-50 rounded-lg p-3 text-xs text-gray-600 flex flex-wrap items-center justify-between gap-2">
            <span>Embedding Model: <strong className="text-gray-900">{models.embedding_model_name || 'all-MiniLM-L6-v2'}</strong></span>
            <span>Valid range: overlap &lt; chunk size (100–1000)</span>
          </div>

          {canUpdateSettings ? (
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 px-4 py-2 bg-gray-900 text-white rounded-lg text-sm font-medium hover:bg-gray-800 disabled:opacity-50"
              >
                <Save className="h-4 w-4" aria-hidden="true" />
                {saving ? 'Saving...' : 'Save Preferences'}
              </button>
            </div>
          ) : (
            <p className="text-xs text-gray-500">Read-only view (`settings.update` permission required to modify).</p>
          )}
        </form>

        <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-4 shadow-sm">
          <div className="flex items-center gap-2 border-b border-gray-200 pb-3">
            <Activity className="h-4 w-4 text-gray-900" aria-hidden="true" />
            <h2 className="text-base font-semibold text-gray-900">Service Diagnostics</h2>
          </div>

          <div className="space-y-2.5 text-xs">
            <div className="flex items-center justify-between p-2.5 bg-gray-50 rounded-lg">
              <span className="font-medium text-gray-700">Database &amp; Core API</span>
              {workspaceHealthy ? (
                <span className="inline-flex items-center gap-1 text-gray-900 font-semibold">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> Healthy
                </span>
              ) : (
                <span className="text-gray-500">{canViewHealth ? 'Checking...' : 'Restricted'}</span>
              )}
            </div>

            <div className="flex items-center justify-between p-2.5 bg-gray-50 rounded-lg">
              <span className="font-medium text-gray-700">Vector Index (Qdrant)</span>
              <span className="font-semibold text-gray-900">
                {embeddingsHealth
                  ? String(embeddingsHealth.status || (embeddingsHealth.healthy ? 'healthy' : 'ready'))
                  : canViewHealth
                  ? 'Checking...'
                  : 'Restricted'}
              </span>
            </div>

            <div className="flex items-center justify-between p-2.5 bg-gray-50 rounded-lg">
              <span className="font-medium text-gray-700">RAG Runtime</span>
              <span className="font-semibold text-gray-900">
                {ragHealth ? ragHealth.status : canViewHealth ? 'Checking...' : 'Restricted'}
              </span>
            </div>
          </div>

          {providers.length > 0 && (
            <div className="pt-2 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-gray-700">
                <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
                <span>LLM Providers</span>
              </div>
              <div className="space-y-1.5">
                {providers.map((p) => (
                  <div
                    key={p.name}
                    className="flex items-center justify-between px-2.5 py-2 rounded-lg border border-gray-200 text-xs"
                  >
                    <div>
                      <div className="font-medium text-gray-900 capitalize">{p.name}</div>
                      {p.model && <div className="text-[11px] text-gray-500">{p.model}</div>}
                    </div>
                    {p.available ? (
                      <CheckCircle2 className="h-4 w-4 text-gray-900" aria-label="Configured" />
                    ) : (
                      <XCircle className="h-4 w-4 text-gray-400" aria-label="Not configured" />
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Settings;
