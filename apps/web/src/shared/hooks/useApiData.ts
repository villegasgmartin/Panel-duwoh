import { useCallback, useEffect, useEffectEvent, useState } from 'react';
import { ApiRequestError } from '../../api/client';

export interface ApiData<T> {
  data: T | undefined;
  error: ApiRequestError | null;
  loading: boolean;
  /** Vuelve a pedir los datos (después de crear o editar). */
  reload: () => void;
  /** Cambia los datos sin pedirlos de nuevo (actualización local). */
  setData: (update: (prev: T | undefined) => T | undefined) => void;
}

interface State<T> {
  key: string;
  data: T | undefined;
  error: ApiRequestError | null;
}

const toApiError = (err: unknown) =>
  err instanceof ApiRequestError
    ? err
    : new ApiRequestError('UNKNOWN', 'No se pudieron cargar los datos.', 0);

/**
 * Carga datos de la API. `key` identifica el pedido (por ejemplo, los filtros): si cambia, se vuelve
 * a pedir y la respuesta anterior se descarta. Mientras tanto se siguen mostrando los datos previos.
 */
export function useApiData<T>(load: () => Promise<T>, key: string): ApiData<T> {
  const [version, setVersion] = useState(0);
  const requestKey = `${key}#${version}`;
  const [state, setState] = useState<State<T>>({ key: '', data: undefined, error: null });
  const run = useEffectEvent(load);

  useEffect(() => {
    let active = true;
    run().then(
      (data) => active && setState({ key: requestKey, data, error: null }),
      (err: unknown) =>
        active &&
        setState((prev) => ({ key: requestKey, data: prev.data, error: toApiError(err) })),
    );
    return () => {
      active = false;
    };
  }, [requestKey]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  const setData = useCallback(
    (update: (prev: T | undefined) => T | undefined) =>
      setState((prev) => ({ ...prev, data: update(prev.data) })),
    [],
  );

  return {
    data: state.data,
    error: state.error,
    loading: state.key !== requestKey,
    reload,
    setData,
  };
}
