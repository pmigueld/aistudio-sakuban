import { describe, it, expect } from 'vitest';
import { createActor } from 'xstate';
import { workspaceMachine, DOC_ROOT_ID } from '../../machines/workspaceMachine';
import {
  getOrCreateSliceSession,
  computeSliceSessionSummary,
  getCardSliceActivity,
  dispatchSliceAgentTurn,
  GEMINI_MODEL_OPTIONS,
} from '../../lib/sliceSessionEngine';
import { getSampleDocument } from '../../lib/sampleDocument';

describe('Context-Slice Agentic Architecture & Worktree Engine', () => {
  it('initializes seeded Delta-inspired slice sessions on sample document', () => {
    const doc = getSampleDocument();
    expect(doc.sliceSessions).toBeDefined();
    expect(GEMINI_MODEL_OPTIONS.map((m) => m.id)).toEqual([
      'deepseek-flash',
      'deepseek-v4-pro',
      'gemini-3.8-flash',
      'gemini-3.1-flash-lite',
      'gemini-4-argon',
      'claude-3-5-sonnet',
      'gpt-4o',
    ]);

    const navSession = getOrCreateSliceSession('nav-actor', 'active', doc);
    expect(navSession.worktreeBranch).toBe('delta/slice-nav-actor');
    expect(navSession.status).toBe('in_review');

    const summary = computeSliceSessionSummary(navSession);
    expect(summary).not.toBeNull();
    expect(summary?.commitCount).toBe(1);
    expect(summary?.filesChangedCount).toBe(2);
    expect(summary?.insertions).toBe(64);
    expect(summary?.deletions).toBe(11);
    expect(summary?.pendingMutationsCount).toBe(1);
    expect(summary?.promptTokensUsed).toBe(348);
    expect(summary?.completionTokensUsed).toBe(264);
    expect(summary?.totalTokensUsed).toBe(612);
  });

  it('computes descendant slice rollup activity for ancestor branches', () => {
    const doc = getSampleDocument();
    const archActivity = getCardSliceActivity('arch-core', doc.cards, doc.sliceSessions);
    expect(archActivity.directSummary).toBeNull();
    expect(archActivity.descendantActiveCount).toBeGreaterThanOrEqual(1);
  });

  it('applies proposed Sakuban spec mutations (create_child & update_card) directly to the document tree', () => {
    const actor = createActor(workspaceMachine);
    actor.start();

    const initialCardsCount = Object.keys(actor.getSnapshot().context.doc.cards).length;

    // Apply the seeded create_child mutation on 'nav-actor'
    actor.send({
      type: 'APPLY_SLICE_MUTATION',
      sliceCardId: 'nav-actor',
      messageId: 'msg-nav-2',
      mutationId: 'mut-nav-1',
    });

    const afterCreateSnapshot = actor.getSnapshot();
    const updatedCards = afterCreateSnapshot.context.doc.cards;
    expect(Object.keys(updatedCards).length).toBe(initialCardsCount + 1);

    const createdChild = Object.values(updatedCards).find(
      (c) => c.parentId === 'nav-actor' && c.title.includes('Viewport Auto-Centering Physics')
    );
    expect(createdChild).toBeDefined();

    // Verify mutation is marked applied
    const appliedMut = afterCreateSnapshot.context.doc.sliceSessions?.['nav-actor'].messages
      .find((m) => m.id === 'msg-nav-2')
      ?.specMutations?.find((mut) => mut.id === 'mut-nav-1');
    expect(appliedMut?.applied).toBe(true);
  });

  it('executes full-document and decomposition turns and batch-applies all spec mutations via APPLY_ALL_SLICE_MUTATIONS', async () => {
    const actor = createActor(workspaceMachine);
    actor.start();

    const doc = actor.getSnapshot().context.doc;
    const initialCardsCount = Object.keys(doc.cards).length;
    const rootSession = getOrCreateSliceSession(DOC_ROOT_ID, 'all', doc);

    const turnResult = await dispatchSliceAgentTurn({
      doc,
      activeCardId: DOC_ROOT_ID,
      scope: 'all',
      userPrompt: 'Decompose root specification into child tasks',
      actionPreset: 'decompose',
      model: 'deepseek-flash',
      agentRole: 'decomposer',
      existingSession: rootSession,
    });

    expect(turnResult.tokenUsage.model).toBe('deepseek-flash');
    expect(turnResult.tokenUsage.totalTokens).toBeGreaterThan(0);
    expect(turnResult.agentMessage.specMutations?.length).toBe(3);

    const updatedSession = {
      ...rootSession,
      messages: [turnResult.agentMessage],
    };

    actor.send({
      type: 'UPSERT_SLICE_SESSION',
      sliceCardId: DOC_ROOT_ID,
      session: updatedSession,
    });

    actor.send({
      type: 'APPLY_ALL_SLICE_MUTATIONS',
      sliceCardId: DOC_ROOT_ID,
      messageId: turnResult.agentMessage.id,
    });

    const afterAllSnap = actor.getSnapshot();
    expect(Object.keys(afterAllSnap.context.doc.cards).length).toBe(initialCardsCount + 3);
    const allApplied = afterAllSnap.context.doc.sliceSessions?.[DOC_ROOT_ID].messages[0].specMutations?.every(
      (m) => m.applied
    );
    expect(allApplied).toBe(true);
  });

  it('reviews slice code diffs and merges slice worktree into main', () => {
    const actor = createActor(workspaceMachine);
    actor.start();

    actor.send({
      type: 'REVIEW_SLICE_DIFF',
      sliceCardId: 'nav-actor',
      messageId: 'msg-nav-2',
      diffId: 'diff-nav-2',
      reviewState: 'approved',
    });

    const diffAfterReview = actor
      .getSnapshot()
      .context.doc.sliceSessions?.['nav-actor'].messages.find((m) => m.id === 'msg-nav-2')
      ?.fileDiffs?.find((d) => d.id === 'diff-nav-2');
    expect(diffAfterReview?.reviewState).toBe('approved');

    // Merging the slice worktree updates both the session status and target card status
    actor.send({
      type: 'UPDATE_SLICE_STATUS',
      sliceCardId: 'nav-actor',
      status: 'merged',
    });

    const snapshot = actor.getSnapshot();
    expect(snapshot.context.doc.sliceSessions?.['nav-actor'].status).toBe('merged');
    expect(snapshot.context.doc.cards['nav-actor'].status).toBe('done');
  });
});
