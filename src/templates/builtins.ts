import type { NodeColor, NodeIcon, Relationship, TaskPriority, TaskStatus } from '@/types/domain';

export type TemplateCategory = 'software' | 'education' | 'creative' | 'personal';

export interface TemplateNodeSpec {
  title: string;
  kind?: 'idea' | 'task';
  description?: string;
  color?: NodeColor;
  icon?: NodeIcon;
  tags?: string[];
  status?: TaskStatus;
  priority?: TaskPriority;
  /** Due date relative to the day the template is used. */
  dueInDays?: number;
  subtasks?: string[];
  children?: TemplateNodeSpec[];
}

export interface BuiltInTemplate {
  id: string;
  name: string;
  description: string;
  category: TemplateCategory;
  layout: 'horizontal' | 'vertical' | 'radial';
  root: TemplateNodeSpec;
  notes?: Array<{ text: string; color?: NodeColor }>;
  /** Extra connections between nodes, referenced by exact title. */
  relations?: Array<{ from: string; to: string; relationship: Relationship; label?: string }>;
}

export const CATEGORY_LABELS: Record<TemplateCategory, string> = {
  software: 'Software development',
  education: 'Education',
  creative: 'Creative projects',
  personal: 'Personal productivity',
};

const t = (
  title: string,
  extra: Omit<TemplateNodeSpec, 'title' | 'kind'> = {},
): TemplateNodeSpec => ({
  title,
  kind: 'task',
  ...extra,
});
const i = (
  title: string,
  children: TemplateNodeSpec[] = [],
  extra: Omit<TemplateNodeSpec, 'title' | 'children'> = {},
): TemplateNodeSpec => ({
  title,
  kind: 'idea',
  children,
  ...extra,
});

export const BUILT_IN_TEMPLATES: BuiltInTemplate[] = [
  /* ---------------- Software development ---------------- */
  {
    id: 'product-roadmap',
    name: 'Product roadmap',
    description: 'Now / next / later themes with milestone tasks you can schedule.',
    category: 'software',
    layout: 'horizontal',
    root: i(
      'Product roadmap',
      [
        i(
          'Now',
          [
            t('Ship onboarding flow', { priority: 'high', dueInDays: 14 }),
            t('Fix top 5 reported bugs', { priority: 'high', dueInDays: 10 }),
          ],
          { color: 'orange' },
        ),
        i(
          'Next',
          [
            t('Team workspaces', { status: 'backlog', priority: 'medium' }),
            t('Public API v1', { status: 'backlog', priority: 'medium' }),
          ],
          { color: 'blue' },
        ),
        i('Later', [i('Mobile app'), i('Integrations marketplace')], { color: 'violet' }),
        i(
          'Success metrics',
          [i('Weekly active users'), i('Activation rate'), i('Support tickets per user')],
          { color: 'green', icon: 'target' },
        ),
      ],
      { icon: 'rocket' },
    ),
    notes: [{ text: 'Review this roadmap at the start of every month.' }],
  },
  {
    id: 'feature-planning',
    name: 'Feature planning',
    description: 'Problem, users, scope and the tasks needed to ship one feature.',
    category: 'software',
    layout: 'horizontal',
    root: i(
      'New feature',
      [
        i('Problem', [i('Who is affected?'), i('What do they do today?')], {
          color: 'rose',
          icon: 'question',
        }),
        i('Scope', [i('Must have'), i('Nice to have'), i('Out of scope')], { color: 'amber' }),
        i(
          'Delivery',
          [
            t('Write spec', { priority: 'high', dueInDays: 3 }),
            t('Design UI', { priority: 'medium', dueInDays: 7 }),
            t('Implement', {
              priority: 'high',
              dueInDays: 14,
              subtasks: ['Backend', 'Frontend', 'Tests'],
            }),
            t('QA & release', { priority: 'medium', dueInDays: 18 }),
          ],
          { color: 'blue' },
        ),
      ],
      { icon: 'lightbulb' },
    ),
    relations: [
      { from: 'Design UI', to: 'Write spec', relationship: 'depends_on' },
      { from: 'Implement', to: 'Design UI', relationship: 'depends_on' },
      { from: 'QA & release', to: 'Implement', relationship: 'depends_on' },
    ],
  },
  {
    id: 'bug-investigation',
    name: 'Bug investigation',
    description: 'Symptoms, reproduction, hypotheses and the fix, step by step.',
    category: 'software',
    layout: 'horizontal',
    root: i(
      'Bug: describe it here',
      [
        i('Symptoms', [i('What did you expect?'), i('What happened instead?')], { color: 'rose' }),
        i(
          'Reproduce',
          [t('Find minimal steps', { priority: 'high' }), t('Note environment & version')],
          { color: 'amber' },
        ),
        i('Hypotheses', [i('Recent change'), i('Bad input data'), i('Race condition')], {
          color: 'violet',
          icon: 'question',
        }),
        i(
          'Fix',
          [t('Write failing test', { priority: 'high' }), t('Implement fix'), t('Verify & close')],
          { color: 'green' },
        ),
      ],
      { icon: 'alert' },
    ),
  },
  {
    id: 'release-checklist',
    name: 'Release checklist',
    description: 'A repeatable checklist from code freeze to announcement.',
    category: 'software',
    layout: 'vertical',
    root: i(
      'Release v1.0',
      [
        i('Prepare', [t('Code freeze'), t('Update changelog'), t('Bump version')], {
          color: 'amber',
        }),
        i(
          'Verify',
          [
            t('Run full test suite', { priority: 'high' }),
            t('Smoke test production build'),
            t('Check accessibility'),
          ],
          { color: 'blue' },
        ),
        i('Ship', [t('Tag release'), t('Deploy'), t('Announce')], { color: 'green' }),
      ],
      { icon: 'flag' },
    ),
  },
  {
    id: 'app-architecture',
    name: 'Application architecture',
    description: 'Map clients, services, data and integrations of a system.',
    category: 'software',
    layout: 'radial',
    root: i(
      'System',
      [
        i('Clients', [i('Web app'), i('Mobile app')], { color: 'sky' }),
        i('Services', [i('API'), i('Background jobs'), i('Auth')], { color: 'violet' }),
        i('Data', [i('Primary database'), i('File storage'), i('Cache')], { color: 'green' }),
        i('Integrations', [i('Email provider'), i('Payments')], { color: 'amber' }),
      ],
      { icon: 'code' },
    ),
    relations: [
      { from: 'Web app', to: 'API', relationship: 'leads_to', label: 'HTTPS' },
      { from: 'API', to: 'Primary database', relationship: 'references' },
    ],
  },

  /* ---------------- Education ---------------- */
  {
    id: 'igcse-revision',
    name: 'IGCSE revision planner',
    description: 'Subjects, topics and revision sessions leading up to exams.',
    category: 'education',
    layout: 'horizontal',
    root: i(
      'IGCSE revision',
      [
        i(
          'Mathematics',
          [
            t('Algebra past papers', { dueInDays: 7 }),
            t('Geometry & trigonometry', { dueInDays: 10 }),
            t('Statistics recap', { dueInDays: 14 }),
          ],
          { color: 'blue' },
        ),
        i(
          'Sciences',
          [
            t('Biology: cells & enzymes', { dueInDays: 8 }),
            t('Chemistry: bonding', { dueInDays: 12 }),
            t('Physics: forces & motion', { dueInDays: 15 }),
          ],
          { color: 'green' },
        ),
        i(
          'English',
          [
            t('Practise directed writing', { dueInDays: 9 }),
            t('Annotate set texts', { dueInDays: 16 }),
          ],
          { color: 'violet' },
        ),
        i(
          'Exam technique',
          [i('Read command words carefully'), i('Time per mark'), i('Check units & working')],
          { color: 'amber', icon: 'star' },
        ),
      ],
      { icon: 'book' },
    ),
    notes: [{ text: 'Little and often beats cramming. 25 min focus, 5 min break.' }],
  },
  {
    id: 'essay-planning',
    name: 'Essay planning',
    description: 'Thesis, arguments, evidence and a drafting plan.',
    category: 'education',
    layout: 'horizontal',
    root: i('Essay question', [
      i('Thesis', [i('One-sentence answer to the question')], { color: 'orange', icon: 'target' }),
      i('Argument 1', [i('Evidence'), i('Analysis')], { color: 'blue' }),
      i('Argument 2', [i('Evidence'), i('Analysis')], { color: 'blue' }),
      i('Counter-argument', [i('Rebuttal')], { color: 'rose' }),
      i(
        'Writing',
        [
          t('Outline', { dueInDays: 2 }),
          t('First draft', { dueInDays: 5 }),
          t('Edit & proofread', { dueInDays: 7 }),
        ],
        { color: 'green' },
      ),
    ]),
  },
  {
    id: 'research-outline',
    name: 'Research paper outline',
    description: 'Question, literature, method, results and discussion.',
    category: 'education',
    layout: 'horizontal',
    root: i(
      'Research question',
      [
        i('Literature review', [t('Collect 10 key sources'), t('Summarise each source')], {
          color: 'violet',
        }),
        i('Method', [i('Data collection'), i('Analysis approach')], { color: 'blue' }),
        i('Results', [i('Key finding 1'), i('Key finding 2')], { color: 'green' }),
        i('Discussion', [i('Limitations'), i('Future work')], { color: 'amber' }),
      ],
      { icon: 'book' },
    ),
  },
  {
    id: 'exam-prep',
    name: 'Examination preparation',
    description: 'Topics to review, practice tests and exam-day logistics.',
    category: 'education',
    layout: 'horizontal',
    root: i('Exam prep', [
      i('Topics', [t('Topic 1 review'), t('Topic 2 review'), t('Topic 3 review')], {
        color: 'blue',
      }),
      i(
        'Practice',
        [
          t('Timed practice paper 1', { dueInDays: 5 }),
          t('Timed practice paper 2', { dueInDays: 10 }),
          t('Review mistakes', { priority: 'high' }),
        ],
        { color: 'orange' },
      ),
      i('Exam day', [t('Pack equipment the night before'), t('Check room & start time')], {
        color: 'green',
        icon: 'calendar',
      }),
    ]),
  },

  /* ---------------- Creative ---------------- */
  {
    id: 'game-dev-roadmap',
    name: 'Game development roadmap',
    description: 'Concept, prototype, production and launch phases for a game.',
    category: 'creative',
    layout: 'horizontal',
    root: i('Game project', [
      i('Concept', [i('Core loop'), i('Target players'), i('Art direction')], {
        color: 'violet',
        icon: 'lightbulb',
      }),
      i(
        'Prototype',
        [t('Greybox main mechanic', { priority: 'high' }), t('Playtest with 5 people')],
        { color: 'orange' },
      ),
      i('Production', [t('Level design'), t('Art & audio'), t('UI & menus')], { color: 'blue' }),
      i('Launch', [t('Store page'), t('Trailer'), t('Release build')], {
        color: 'green',
        icon: 'rocket',
      }),
    ]),
    relations: [
      { from: 'Production', to: 'Prototype', relationship: 'depends_on', label: 'after' },
    ],
  },
  {
    id: 'story-planning',
    name: 'Story planning',
    description: 'Premise, characters, three-act structure and themes.',
    category: 'creative',
    layout: 'horizontal',
    root: i(
      'Story',
      [
        i('Premise', [i('What if…?')], { color: 'orange' }),
        i('Characters', [i('Protagonist'), i('Antagonist'), i('Mentor')], {
          color: 'pink',
          icon: 'users',
        }),
        i('Structure', [i('Act I: setup'), i('Act II: confrontation'), i('Act III: resolution')], {
          color: 'blue',
        }),
        i('Themes', [i('Central theme'), i('Motifs')], { color: 'violet' }),
      ],
      { icon: 'book' },
    ),
    relations: [
      { from: 'Protagonist', to: 'Antagonist', relationship: 'related', label: 'rivals' },
    ],
  },
  {
    id: 'worldbuilding',
    name: 'Worldbuilding',
    description: 'Geography, cultures, history and systems of an invented world.',
    category: 'creative',
    layout: 'radial',
    root: i('World', [
      i('Geography', [i('Regions'), i('Climate')], { color: 'green', icon: 'globe' }),
      i('Cultures', [i('Customs'), i('Languages')], { color: 'amber' }),
      i('History', [i('Founding myth'), i('Major wars')], { color: 'rose' }),
      i('Systems', [i('Magic or technology'), i('Economy'), i('Politics')], { color: 'violet' }),
    ]),
  },

  /* ---------------- Personal ---------------- */
  {
    id: 'weekly-planning',
    name: 'Weekly planning',
    description: 'Priorities, schedule and a short end-of-week review.',
    category: 'personal',
    layout: 'horizontal',
    root: i(
      'This week',
      [
        i(
          'Top 3 priorities',
          [
            t('Priority 1', { priority: 'high', dueInDays: 2 }),
            t('Priority 2', { priority: 'medium', dueInDays: 4 }),
            t('Priority 3', { priority: 'medium', dueInDays: 5 }),
          ],
          { color: 'orange', icon: 'star' },
        ),
        i('Errands', [t('Groceries'), t('Bills')], { color: 'teal' }),
        i('Review', [i('What went well?'), i('What to change next week?')], { color: 'violet' }),
      ],
      { icon: 'calendar' },
    ),
  },
  {
    id: 'goal-setting',
    name: 'Goal setting',
    description: 'A goal broken into milestones, habits and first actions.',
    category: 'personal',
    layout: 'horizontal',
    root: i(
      'My goal',
      [
        i('Why it matters', [i('Motivation')], { color: 'rose', icon: 'heart' }),
        i(
          'Milestones',
          [
            t('Milestone 1', { dueInDays: 30 }),
            t('Milestone 2', { dueInDays: 60 }),
            t('Milestone 3', { dueInDays: 90 }),
          ],
          { color: 'orange', icon: 'flag' },
        ),
        i('Habits', [i('Daily habit'), i('Weekly habit')], { color: 'green' }),
        i('First actions', [t('Do this today', { priority: 'high', dueInDays: 0 })], {
          color: 'blue',
        }),
      ],
      { icon: 'target' },
    ),
  },
  {
    id: 'decision-making',
    name: 'Decision making',
    description: 'Compare options with pros, cons and the criteria that matter.',
    category: 'personal',
    layout: 'horizontal',
    root: i(
      'Decision to make',
      [
        i('Option A', [i('Pros'), i('Cons')], { color: 'blue' }),
        i('Option B', [i('Pros'), i('Cons')], { color: 'violet' }),
        i('Criteria', [i('Cost'), i('Time'), i('Long-term impact')], { color: 'amber' }),
        i('Next step', [t('Decide by', { dueInDays: 7, priority: 'high' })], { color: 'green' }),
      ],
      { icon: 'question' },
    ),
  },
  {
    id: 'brainstorming',
    name: 'Brainstorming',
    description: 'A central topic with open branches to fill in quickly.',
    category: 'personal',
    layout: 'radial',
    root: i(
      'Topic',
      [
        i('Idea', [], { color: 'orange' }),
        i('Idea', [], { color: 'blue' }),
        i('Idea', [], { color: 'green' }),
        i('Idea', [], { color: 'violet' }),
        i('Idea', [], { color: 'pink' }),
      ],
      { icon: 'lightbulb' },
    ),
    notes: [{ text: 'Select a node and press Tab to branch, Enter for a sibling.' }],
  },
];
