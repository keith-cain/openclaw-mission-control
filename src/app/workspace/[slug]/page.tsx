'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { ChevronLeft } from 'lucide-react';
import { Header } from '@/components/Header';
import { AgentsSidebar } from '@/components/AgentsSidebar';
import { MissionQueue } from '@/components/MissionQueue';
import { LiveFeed } from '@/components/LiveFeed';
import { SSEDebugPanel } from '@/components/SSEDebugPanel';
import { useMissionControl } from '@/lib/store';
import { useSSE } from '@/hooks/useSSE';
import { debug } from '@/lib/debug';
import type { Task, Workspace } from '@/lib/types';

const POLL_EVENTS_MS = 30000;
const POLL_TASKS_MS = 60000;

export default function WorkspacePage() {
  const params = useParams();
  const slug = params.slug as string;
  const {
    setAgents,
    setTasks,
    setEvents,
    setIsOnline,
    setIsLoading,
    isLoading,
  } = useMissionControl();

  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [notFound, setNotFound] = useState(false);

  useSSE();

  // Load workspace by slug (cancel on slug change or unmount)
  useEffect(() => {
    const ac = new AbortController();
    setNotFound(false);

    async function loadWorkspace() {
      try {
        const res = await fetch(`/api/workspaces/${slug}`, { signal: ac.signal });
        if (res.ok) {
          const data = await res.json();
          if (!ac.signal.aborted) setWorkspace(data);
        } else if (res.status === 404) {
          if (!ac.signal.aborted) {
            setNotFound(true);
            setIsLoading(false);
          }
          return;
        }
      } catch (err) {
        if ((err as Error).name === 'AbortError') return;
        console.error('Failed to load workspace:', err);
        if (!ac.signal.aborted) {
          setNotFound(true);
          setIsLoading(false);
        }
      }
    }

    loadWorkspace();
    return () => ac.abort();
  }, [slug, setIsLoading]);

  // Load workspace-specific data and polling (cancel on workspace change or unmount)
  useEffect(() => {
    if (!workspace) return;

    const workspaceId = workspace.id;
    const ac = new AbortController();
    const { signal } = ac;

    async function loadData() {
      try {
        debug.api('Loading workspace data...', { workspaceId });
        const [agentsRes, tasksRes, eventsRes] = await Promise.all([
          fetch(`/api/agents?workspace_id=${workspaceId}`, { signal }),
          fetch(`/api/tasks?workspace_id=${workspaceId}`, { signal }),
          fetch('/api/events', { signal }),
        ]);
        if (signal.aborted) return;
        if (agentsRes.ok) setAgents(await agentsRes.json());
        if (tasksRes.ok) {
          const tasksData = await tasksRes.json();
          debug.api('Loaded tasks', { count: tasksData.length });
          setTasks(tasksData);
        }
        if (eventsRes.ok) setEvents(await eventsRes.json());
      } catch (err) {
        if ((err as Error).name === 'AbortError') return;
        console.error('Failed to load data:', err);
      } finally {
        if (!signal.aborted) setIsLoading(false);
      }
    }

    async function checkOpenClaw() {
      try {
        const openclawAc = new AbortController();
        const timeoutId = setTimeout(() => openclawAc.abort(), 5000);
        const openclawRes = await fetch('/api/openclaw/status', { signal: openclawAc.signal });
        clearTimeout(timeoutId);
        if (signal.aborted) return;
        if (openclawRes.ok) {
          const status = await openclawRes.json();
          setIsOnline(status.connected);
        }
      } catch {
        if (!signal.aborted) setIsOnline(false);
      }
    }

    loadData();
    checkOpenClaw();

    // Single 30s interval: events + OpenClaw status (SSE fallback)
    const eventAndConnectionPoll = setInterval(async () => {
      if (signal.aborted) return;
      try {
        const [eventsRes, statusRes] = await Promise.all([
          fetch('/api/events?limit=20'),
          fetch('/api/openclaw/status'),
        ]);
        if (signal.aborted) return;
        if (eventsRes.ok) setEvents(await eventsRes.json());
        if (statusRes.ok) {
          const status = await statusRes.json();
          setIsOnline(status.connected);
        }
      } catch (err) {
        if (!signal.aborted) setIsOnline(false);
      }
    }, POLL_EVENTS_MS);

    const taskPoll = setInterval(async () => {
      if (signal.aborted) return;
      try {
        const res = await fetch(`/api/tasks?workspace_id=${workspaceId}`);
        if (!signal.aborted && res.ok) {
          const newTasks: Task[] = await res.json();
          const currentTasks = useMissionControl.getState().tasks;
          const hasChanges =
            newTasks.length !== currentTasks.length ||
            newTasks.some((t) => {
              const current = currentTasks.find((ct: Task) => ct.id === t.id);
              return !current || current.status !== t.status;
            });
          if (hasChanges) {
            debug.api('[FALLBACK] Task changes detected via polling, updating store');
            setTasks(newTasks);
          }
        }
      } catch (err) {
        if (!signal.aborted) console.error('Failed to poll tasks:', err);
      }
    }, POLL_TASKS_MS);

    return () => {
      ac.abort();
      clearInterval(eventAndConnectionPoll);
      clearInterval(taskPoll);
    };
  }, [workspace, setAgents, setTasks, setEvents, setIsOnline, setIsLoading]);

  if (notFound) {
    return (
      <div className="min-h-screen bg-mc-bg flex items-center justify-center">
        <div className="text-center">
          <div className="text-6xl mb-4">🔍</div>
          <h1 className="text-2xl font-bold mb-2">Workspace Not Found</h1>
          <p className="text-mc-text-secondary mb-6">
            The workspace &ldquo;{slug}&rdquo; doesn&apos;t exist.
          </p>
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-6 py-3 bg-mc-accent text-mc-bg rounded-lg font-medium hover:bg-mc-accent/90"
          >
            <ChevronLeft className="w-4 h-4" />
            Back to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  if (isLoading || !workspace) {
    return (
      <div className="min-h-screen bg-mc-bg flex items-center justify-center">
        <div className="text-center">
          <div className="text-4xl mb-4 animate-pulse">🦞</div>
          <p className="text-mc-text-secondary">Loading {slug}...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col bg-mc-bg overflow-hidden">
      <Header workspace={workspace} />

      <div className="flex-1 flex overflow-hidden">
        {/* Agents Sidebar */}
        <AgentsSidebar workspaceId={workspace.id} />

        {/* Main Content Area */}
        <MissionQueue workspaceId={workspace.id} />

        {/* Live Feed */}
        <LiveFeed />
      </div>

      {/* Debug Panel - only shows when debug mode enabled */}
      <SSEDebugPanel />
    </div>
  );
}
