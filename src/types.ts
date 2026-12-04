export type ChoiceKey = 'opt1' | 'opt2' | 'opt3';

export interface ChoiceOption {
  key: ChoiceKey;
  symbol: string;
  description: string;
}

export interface DateSlot {
  id: string;
  label: string;
}

export interface ScheduleEvent {
  id: string;
  title: string;
  description: string;
  showLegend: boolean;
  choices: [ChoiceOption, ChoiceOption, ChoiceOption];
  dates: DateSlot[];
  allowComment: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface EventResponse {
  id: string;
  name: string;
  answers: Record<string, ChoiceKey>;
  comment?: string;
  createdAt: number;
  updatedAt: number;
}

export interface SiteSettings {
  defaultEventId: string | null;
  updatedAt: number;
}

export type AppRoute =
  | { page: 'home' }
  | { page: 'admin' }
  | { page: 'new'; copyFrom?: string }
  | { page: 'respond'; eventId: string }
  | { page: 'counts'; eventId: string }
  | { page: 'responses'; eventId: string }
  | { page: 'edit'; eventId: string };

export const DEFAULT_CHOICES_SQUARE: [ChoiceOption, ChoiceOption, ChoiceOption] = [
  { key: 'opt1', symbol: '◯', description: '参加可能' },
  { key: 'opt2', symbol: '△', description: '時間・条件次第で参加可能' },
  { key: 'opt3', symbol: '□', description: '参加不可' },
];

export const DEFAULT_CHOICES_CROSS: [ChoiceOption, ChoiceOption, ChoiceOption] = [
  { key: 'opt1', symbol: '◯', description: '参加可能' },
  { key: 'opt2', symbol: '△', description: '時間・条件次第で参加可能' },
  { key: 'opt3', symbol: '×', description: '参加不可' },
];
