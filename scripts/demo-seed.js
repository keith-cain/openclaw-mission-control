#!/usr/bin/env node
/**
 * Demo Seed Script — Creates a realistic workspace with agents and tasks
 * for the Mission Control live demo.
 *
 * Usage:
 *   node scripts/demo-seed.js [options]
 *
 * Options:
 *   --db <path>    Database file path (default: ./mission-control.db or DATABASE_PATH)
 *   --reset        Delete existing demo workspace data before seeding (idempotent re-run)
 */

const Database = require('better-sqlite3');
const crypto = require('crypto');
const path = require('path');
const fs = require('fs');

const args = process.argv.slice(2);
const dbPath = args.includes('--db')
  ? args[args.indexOf('--db') + 1]
  : process.env.DATABASE_PATH || path.join(process.cwd(), 'mission-control.db');
const reset = args.includes('--reset');

const uuid = () => crypto.randomUUID();
const sqliteNow = () => new Date().toISOString().slice(0, 19).replace('T', ' ');

// Fixed IDs so re-run with INSERT OR REPLACE is idempotent
const DEMO_WORKSPACE_ID = 'demo-ws-ai-dev-team';
const DEMO_WORKSPACE_SLUG = 'ai-dev-team';
const DEMO_AGENT_IDS = {
  Charlie: 'demo-agent-charlie',
  Builder: 'demo-agent-builder',
  Tester: 'demo-agent-tester',
  Reviewer: 'demo-agent-reviewer',
  Researcher: 'demo-agent-researcher',
};

function main() {
  if (!fs.existsSync(dbPath)) {
    console.error(`[Demo Seed] Database not found: ${dbPath}`);
    process.exit(1);
  }

  console.log(`[Demo Seed] Database: ${dbPath}`);
  if (reset) console.log('[Demo Seed] Reset: clearing existing demo data');

  const db = new Database(dbPath);

  try {
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');

    if (reset) {
      const taskIds = db.prepare(
        'SELECT id FROM tasks WHERE workspace_id = ?'
      ).all(DEMO_WORKSPACE_ID).map((r) => r.id);
      if (taskIds.length > 0) {
        const placeholders = taskIds.map(() => '?').join(',');
        db.prepare(`DELETE FROM task_activities WHERE task_id IN (${placeholders})`).run(...taskIds);
      }
      db.prepare('DELETE FROM events WHERE agent_id IN (SELECT id FROM agents WHERE workspace_id = ?)').run(DEMO_WORKSPACE_ID);
      db.prepare('DELETE FROM tasks WHERE workspace_id = ?').run(DEMO_WORKSPACE_ID);
      db.prepare('DELETE FROM agents WHERE workspace_id = ?').run(DEMO_WORKSPACE_ID);
      db.prepare('DELETE FROM workspaces WHERE id = ?').run(DEMO_WORKSPACE_ID);
      console.log('[Demo Seed] Cleared demo workspace');
    }

    const now = sqliteNow();

    // --- Workspace ---
    db.prepare(
      `INSERT OR REPLACE INTO workspaces (id, name, slug, description, icon, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(
      DEMO_WORKSPACE_ID,
      'AI Development Team',
      DEMO_WORKSPACE_SLUG,
      'Building the next generation of AI-powered tools',
      '🚀',
      now,
      now
    );
    console.log(`[Demo Seed] Workspace: ${DEMO_WORKSPACE_ID} (${DEMO_WORKSPACE_SLUG})`);

    // --- Agents (schema: avatar_emoji, description, is_master) ---
    const agents = [
      { name: 'Charlie', role: 'orchestrator', status: 'working', avatar_emoji: '🦞', model: 'claude-sonnet-4-5', description: 'Master orchestrator; coordinates the team and task flow.', is_master: 1 },
      { name: 'Builder', role: 'builder', status: 'working', avatar_emoji: '🔨', model: 'claude-sonnet-4-5', description: 'Implements features, writes code, and ships deliverables.', is_master: 0 },
      { name: 'Tester', role: 'tester', status: 'standby', avatar_emoji: '🧪', model: 'claude-sonnet-4-5', description: 'Runs tests, validates behavior, and reports issues.', is_master: 0 },
      { name: 'Reviewer', role: 'reviewer', status: 'standby', avatar_emoji: '👁️', model: 'claude-sonnet-4-5', description: 'Reviews code and outcomes for quality and consistency.', is_master: 0 },
      { name: 'Researcher', role: 'researcher', status: 'standby', avatar_emoji: '🔍', model: 'claude-sonnet-4-5', description: 'Researches approaches and gathers context for decisions.', is_master: 0 },
    ];

    const agentIds = {};
    const insertAgent = db.prepare(
      `INSERT OR REPLACE INTO agents (id, name, role, description, avatar_emoji, status, is_master, workspace_id, model, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const agent of agents) {
      const id = DEMO_AGENT_IDS[agent.name];
      agentIds[agent.name] = id;
      insertAgent.run(
        id,
        agent.name,
        agent.role,
        agent.description,
        agent.avatar_emoji,
        agent.status,
        agent.is_master,
        DEMO_WORKSPACE_ID,
        agent.model,
        now,
        now
      );
      console.log(`[Demo Seed] Agent: ${agent.avatar_emoji} ${agent.name} (${agent.role}) — ${agent.status}`);
    }

    // --- Tasks ---
    const tasks = [
      { title: 'Design webhook retry system', desc: 'Implement exponential backoff for failed webhook deliveries with configurable max retries', status: 'planning', priority: 'high' },
      { title: 'Add dark/light theme toggle', desc: 'User preference for theme with system default detection and localStorage persistence', status: 'inbox', priority: 'normal' },
      { title: 'Create API rate limiter', desc: 'Token bucket rate limiting middleware with per-IP and per-token tracking', status: 'inbox', priority: 'high' },
      { title: 'Build notification system', desc: 'Real-time browser notifications for task updates, agent status changes, and system alerts', status: 'assigned', priority: 'high', agent: 'Builder' },
      { title: 'Implement task dependencies', desc: 'Allow tasks to declare prerequisites. Block dispatch until dependencies are resolved. Show dependency graph in UI.', status: 'in_progress', priority: 'urgent', agent: 'Builder' },
      { title: 'Add WebSocket reconnection logic', desc: 'Auto-reconnect with exponential backoff when Gateway connection drops. Show connection status in header.', status: 'in_progress', priority: 'high', agent: 'Charlie' },
      { title: 'Implement file preview endpoint', desc: 'Render markdown, images, and code files inline in the deliverables panel', status: 'testing', priority: 'normal', agent: 'Tester' },
      { title: 'Add agent performance metrics', desc: 'Track task completion time, success rate, and token usage per agent. Display in agent modal.', status: 'review', priority: 'normal', agent: 'Reviewer' },
      { title: 'Security hardening — auth middleware', desc: 'Bearer token authentication, Zod validation, path traversal protection, security headers', status: 'done', priority: 'urgent', agent: 'Builder' },
      { title: 'Redesign kanban board layout', desc: 'Wider columns, better card design, smooth drag animations, status indicators', status: 'done', priority: 'normal', agent: 'Builder' },
      { title: 'Set up CI/CD pipeline', desc: 'GitHub Actions for lint, build, and test on every PR. Auto-deploy to staging.', status: 'done', priority: 'high', agent: 'Charlie' },
    ];

    const taskIds = [];
    const insertTask = db.prepare(
      `INSERT OR REPLACE INTO tasks (id, title, description, status, priority, workspace_id, assigned_agent_id, created_by_agent_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const task of tasks) {
      const id = uuid();
      taskIds.push({ id, ...task });
      const agentId = task.agent ? agentIds[task.agent] : null;
      const mins = Math.floor(Math.random() * 120);
      const createdAt = new Date(Date.now() - mins * 60000).toISOString().slice(0, 19).replace('T', ' ');
      insertTask.run(id, task.title, task.desc, task.status, task.priority, DEMO_WORKSPACE_ID, agentId, agentIds['Charlie'], createdAt, now);
      console.log(`[Demo Seed] Task: [${task.status}] ${task.title}`);
    }

    // --- Task activities ---
    const activityTypes = [
      { type: 'status_change', messages: ['Task moved to {status}', 'Status updated: {status}', 'Transitioned to {status}'] },
      {
        type: 'comment',
        messages: [
          'Starting work on this task. Estimated completion: 2 hours.',
          'Found an edge case in the input validation. Adding additional Zod schema checks.',
          'Build passing. All 47 tests green. Ready for review.',
          'Code review complete. Two minor suggestions — applying now.',
          'Deployed to staging. Running integration tests.',
          'All tests passing. Merging to main.',
          'This looks good. Clean implementation with proper error handling.',
          'Researching best practices for this approach before starting.',
          'Initial implementation complete. Need to add error boundaries.',
          'Performance benchmarks look good. 3ms p99 response time.',
        ],
      },
      {
        type: 'deliverable',
        messages: [
          'Created: src/lib/notification-service.ts',
          'Created: src/components/TaskDependencyGraph.tsx',
          'Updated: src/middleware.ts — added rate limiting',
          'Created: tests/integration/webhook-retry.test.ts',
          'Generated: docs/API-REFERENCE.md',
        ],
      },
    ];

    const activeTasks = taskIds.filter((t) => ['in_progress', 'testing', 'review', 'done'].includes(t.status));
    let activityCount = 0;
    const insertActivity = db.prepare(
      `INSERT INTO task_activities (id, task_id, agent_id, activity_type, message, created_at) VALUES (?, ?, ?, ?, ?, ?)`
    );
    for (const task of activeTasks) {
      const numActivities = 3 + Math.floor(Math.random() * 5);
      for (let i = 0; i < numActivities; i++) {
        const typeGroup = activityTypes[Math.floor(Math.random() * activityTypes.length)];
        const message = typeGroup.messages[Math.floor(Math.random() * typeGroup.messages.length)].replace('{status}', task.status);
        const agentId = task.agent ? agentIds[task.agent] : agentIds['Charlie'];
        const minsAgo = Math.floor(Math.random() * 60) + (numActivities - i) * 5;
        const ts = new Date(Date.now() - minsAgo * 60000).toISOString().slice(0, 19).replace('T', ' ');
        insertActivity.run(uuid(), task.id, agentId, typeGroup.type, message, ts);
        activityCount++;
      }
    }

    // --- System events (live feed) ---
    const events = [
      { type: 'agent_joined', message: '🦞 Charlie joined the team', agentId: agentIds['Charlie'] },
      { type: 'agent_joined', message: '🔨 Builder joined the team', agentId: agentIds['Builder'] },
      { type: 'agent_joined', message: '🧪 Tester joined the team', agentId: agentIds['Tester'] },
      { type: 'agent_joined', message: '👁️ Reviewer joined the team', agentId: agentIds['Reviewer'] },
      { type: 'agent_joined', message: '🔍 Researcher joined the team', agentId: agentIds['Researcher'] },
      { type: 'task_created', message: 'New task: Security hardening — auth middleware' },
      { type: 'task_updated', message: 'Task "Security hardening" moved to done' },
      { type: 'task_created', message: 'New task: Implement task dependencies' },
      { type: 'task_updated', message: 'Task "Task dependencies" assigned to Builder' },
      { type: 'system', message: '🔒 Security audit completed — 19/19 checks passed' },
    ];

    const insertEvent = db.prepare(
      `INSERT INTO events (id, type, message, agent_id, created_at) VALUES (?, ?, ?, ?, ?)`
    );
    for (let i = 0; i < events.length; i++) {
      const minsAgo = (events.length - i) * 8;
      const ts = new Date(Date.now() - minsAgo * 60000).toISOString().slice(0, 19).replace('T', ' ');
      insertEvent.run(uuid(), events[i].type, events[i].message, events[i].agentId || null, ts);
    }

    console.log('\n[Demo Seed] ✅ Complete!');
    console.log('  Workspace: AI Development Team');
    console.log(`  Agents: ${agents.length}`);
    console.log(`  Tasks: ${tasks.length}`);
    console.log(`  Activities: ${activityCount}`);
    console.log(`  Events: ${events.length}`);
  } catch (err) {
    console.error('[Demo Seed] Error:', err.message);
    process.exit(1);
  } finally {
    db.close();
  }
}

main();
