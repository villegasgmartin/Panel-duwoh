import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';

/**
 * Filtros guardados en la URL (`?status=activo&q=…`): recargar o compartir el link mantiene la vista.
 * Solo se leen las claves declaradas; un valor vacío saca la clave de la URL.
 * `keys` tiene que ser una constante (fuera del componente).
 */
export function useUrlFilters<K extends string>(keys: readonly K[]) {
  const [params, setParams] = useSearchParams();

  const filters = useMemo(
    () => Object.fromEntries(keys.map((key) => [key, params.get(key) ?? ''])) as Record<K, string>,
    [keys, params],
  );

  const setFilter = useCallback(
    (key: K, value: string) =>
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (value) next.set(key, value);
          else next.delete(key);
          return next;
        },
        { replace: true },
      ),
    [setParams],
  );

  const reset = useCallback(
    () =>
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          keys.forEach((key) => next.delete(key));
          return next;
        },
        { replace: true },
      ),
    [keys, setParams],
  );

  const active = keys.some((key) => filters[key] !== '');
  return { filters, setFilter, reset, active };
}
