import type { ReactNode } from 'react';
import {
  CalendarDays,
  CalendarClock,
  CircleCheck,
  Activity,
  ListTodo,
  Sparkles,
  Sun,
  PartyPopper,
} from 'lucide-react';
import { EmptyState } from '@/components';

interface ViewSpec {
  title: string;
  icon: ReactNode;
  emptyTitle: string;
  emptyBody: string;
}

const views = {
  today: {
    title: 'Today',
    icon: <Sun className="size-6" />,
    emptyTitle: 'Nothing due today',
    emptyBody: 'Enjoy the open space, or add something for later today.',
  },
  upcoming: {
    title: 'Upcoming',
    icon: <CalendarClock className="size-6" />,
    emptyTitle: 'Nothing coming up',
    emptyBody: 'Tasks with a future due date will show here.',
  },
  overdue: {
    title: 'Overdue',
    icon: <PartyPopper className="size-6" />,
    emptyTitle: "You're all caught up",
    emptyBody: 'No overdue tasks.',
  },
  completed: {
    title: 'Completed',
    icon: <CircleCheck className="size-6" />,
    emptyTitle: 'No completed tasks yet',
    emptyBody: 'Tasks you finish will collect here.',
  },
  all: {
    title: 'All tasks',
    icon: <ListTodo className="size-6" />,
    emptyTitle: 'No tasks yet',
    emptyBody: 'Add your first task. Only a title is required.',
  },
  categories: {
    title: 'Manage categories',
    icon: <Sparkles className="size-6" />,
    emptyTitle: 'Start organizing your day',
    emptyBody: 'Create your first category to organize your everyday tasks.',
  },
  calendar: {
    title: 'Calendar',
    icon: <CalendarDays className="size-6" />,
    emptyTitle: 'Nothing scheduled',
    emptyBody: 'Tasks with a due date will show on the calendar.',
  },
  activity: {
    title: 'Activity',
    icon: <Activity className="size-6" />,
    emptyTitle: 'No activity yet',
    emptyBody: 'Changes to tasks and categories will show here.',
  },
} satisfies Record<string, ViewSpec>;

export type EmptyView = keyof typeof views;

export function EmptyViewPage({ view }: { view: EmptyView }) {
  const spec: ViewSpec = views[view];
  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-display text-[28px] leading-[1.2] font-semibold lg:text-[30px]">
        {spec.title}
      </h1>
      <EmptyState icon={spec.icon} title={spec.emptyTitle} body={spec.emptyBody} />
    </div>
  );
}
