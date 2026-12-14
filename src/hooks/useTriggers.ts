import { useCallback, useMemo } from 'react';
import { DEFAULT_TRIGGERS } from '@/constants/moods';
import { useAuth } from '@/context/AuthContext';
import { updateUserSettings } from '@/services/users';

/** Custom hook: default + user-defined triggers, persisted on the profile document. */
export function useTriggers() {
  const { user, profile } = useAuth();
  const custom = useMemo(() => profile?.customTriggers ?? [], [profile?.customTriggers]);
  const all = useMemo(() => [...DEFAULT_TRIGGERS, ...custom.filter((t) => !DEFAULT_TRIGGERS.includes(t))], [custom]);

  const addTrigger = useCallback(
    async (name: string) => {
      const clean = name.trim();
      if (!user || !clean || all.some((t) => t.toLowerCase() === clean.toLowerCase())) return;
      await updateUserSettings(user.uid, { customTriggers: [...custom, clean].slice(0, 30) });
    },
    [user, all, custom],
  );

  const removeTrigger = useCallback(
    async (name: string) => {
      if (!user) return;
      await updateUserSettings(user.uid, { customTriggers: custom.filter((t) => t !== name) });
    },
    [user, custom],
  );

  return { triggers: all, customTriggers: custom, addTrigger, removeTrigger };
}
