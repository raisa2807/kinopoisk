import { useState } from 'react';
import { UserPlus, X } from 'lucide-react';

interface NewViewerModalProps {
  onClose: () => void;
  onCreate: (payload: {
    name: string;
    ageLimit: number;
    preferredGenres: string[];
    subscriptionTier: 'basic' | 'premium' | 'family';
  }) => Promise<void>;
}

const ONBOARDING_GENRES = [
  'Фантастика',
  'Триллер',
  'Детектив',
  'Драма',
  'Приключения',
  'Боевик',
  'Документальный',
  'Музыка',
];

export function NewViewerModal({ onClose, onCreate }: NewViewerModalProps) {
  const [name, setName] = useState('');
  const [ageLimit, setAgeLimit] = useState<number>(18);
  const [tier, setTier] = useState<'basic' | 'premium' | 'family'>('premium');
  const [selectedGenres, setSelectedGenres] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleGenre = (genre: string) => {
    setSelectedGenres(prev =>
      prev.includes(genre) ? prev.filter(g => g !== genre) : prev.length < 4 ? [...prev, genre] : prev
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Введите имя профиля');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onCreate({
        name: name.trim(),
        ageLimit,
        preferredGenres: selectedGenres,
        subscriptionTier: tier,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось создать профиль');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Создание профиля зрителя"
    >
      <div className="relative w-full max-w-lg rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xl dark:border-zinc-800 dark:bg-[#111218]">
        <button
          type="button"
          onClick={onClose}
          aria-label="Закрыть"
          className="absolute right-4 top-4 rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-2 text-xs font-semibold text-amber-700 dark:text-[#F2B705]">
          <UserPlus className="h-4 w-4" />
          <span>Онбординг нового зрителя</span>
        </div>
        <h2 className="mt-1 font-editorial text-2xl font-semibold text-zinc-900 dark:text-zinc-50">
          Создать профиль
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
          Не выбирайте жанры, чтобы протестировать чистый «Холодный старт», или отметьте до 4 жанров
          для первичной векторизации.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <label className="block text-xs">
            <span className="mb-1.5 block font-semibold text-zinc-700 dark:text-zinc-300">
              Имя зрителя
            </span>
            <input
              type="text"
              placeholder="Например, Елена"
              value={name}
              onChange={e => setName(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 bg-white px-3.5 py-2.5 text-sm text-zinc-900 focus:border-[#F2B705] focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
            />
          </label>

          <div className="grid grid-cols-2 gap-4">
            <label className="block text-xs">
              <span className="mb-1.5 block font-semibold text-zinc-700 dark:text-zinc-300">
                Возрастной ценз
              </span>
              <select
                value={ageLimit}
                onChange={e => setAgeLimit(Number(e.target.value))}
                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-sm text-zinc-900 focus:border-[#F2B705] focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              >
                <option value={6}>6+ (Детский)</option>
                <option value={12}>12+ (Семейный)</option>
                <option value={16}>16+ (Подростковый)</option>
                <option value={18}>18+ (Без ограничений)</option>
              </select>
            </label>

            <label className="block text-xs">
              <span className="mb-1.5 block font-semibold text-zinc-700 dark:text-zinc-300">
                Тариф подписки
              </span>
              <select
                value={tier}
                onChange={e => setTier(e.target.value as 'basic' | 'premium' | 'family')}
                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-sm text-zinc-900 focus:border-[#F2B705] focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              >
                <option value="basic">Basic</option>
                <option value="premium">Premium 4K</option>
                <option value="family">Family</option>
              </select>
            </label>
          </div>

          <div>
            <span className="mb-2 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              Стартовые жанры (необязательно, до 4)
            </span>
            <div className="flex flex-wrap gap-1.5">
              {ONBOARDING_GENRES.map(genre => {
                const active = selectedGenres.includes(genre);
                return (
                  <button
                    key={genre}
                    type="button"
                    onClick={() => toggleGenre(genre)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                      active
                        ? 'border-[#F2B705] bg-[#F2B705] text-zinc-950 font-semibold'
                        : 'border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
                    }`}
                  >
                    {genre}
                  </button>
                );
              })}
            </div>
          </div>

          {error && <p className="text-xs font-medium text-red-600 dark:text-red-400">{error}</p>}

          <div className="flex items-center justify-end gap-3 border-t border-zinc-200 pt-4 dark:border-zinc-800">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-zinc-300 px-4 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              Отмена
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-[#F2B705] px-5 py-2 text-xs font-semibold text-zinc-950 hover:bg-amber-400 disabled:opacity-60"
            >
              {submitting ? 'Создание...' : 'Создать профиль'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
