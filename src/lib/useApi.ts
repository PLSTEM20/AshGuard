import { useCallback, useEffect, useRef, useState } from "react";
import type { Dispatch, SetStateAction } from "react";
import { api, errorMessage } from "../api";

interface ApiDataState<T> {
  path: string | null;
  data: T | null;
  loading: boolean;
  error: string | null;
}

export function useApiData<T>(path: string | null) {
  const [state, setState] = useState<ApiDataState<T>>(() => ({
    path,
    data: null,
    loading: Boolean(path),
    error: null,
  }));
  const requestId = useRef(0);

  const reload = useCallback(async () => {
    if (!path) {
      setState({ path: null, data: null, loading: false, error: null });
      return null;
    }

    const id = ++requestId.current;
    setState((current) => ({
      path,
      data: current.path === path ? current.data : null,
      loading: true,
      error: null,
    }));

    try {
      const result = await api.get<T>(path);
      if (id === requestId.current) {
        setState({ path, data: result, loading: false, error: null });
      }
      return result;
    } catch (err) {
      if (id === requestId.current) {
        setState((current) => ({
          path,
          data: current.path === path ? current.data : null,
          loading: false,
          error: errorMessage(err),
        }));
      }
      return null;
    }
  }, [path]);

  useEffect(() => {
    void reload();
    return () => {
      requestId.current += 1;
    };
  }, [reload]);

  const setData = useCallback<Dispatch<SetStateAction<T | null>>>((value) => {
    if (!path) return;
    setState((current) => {
      const currentData = current.path === path ? current.data : null;
      return {
        path,
        data: typeof value === "function"
          ? (value as (previous: T | null) => T | null)(currentData)
          : value,
        loading: false,
        error: null,
      };
    });
  }, [path]);

  const stateMatchesPath = state.path === path;
  return {
    data: path && stateMatchesPath ? state.data : null,
    loading: Boolean(path) && (!stateMatchesPath || state.loading),
    error: path && stateMatchesPath ? state.error : null,
    reload,
    setData,
  };
}

export function useDocumentTitle(title: string | null | undefined) {
  useEffect(() => {
    if (!title) return;
    const previous = document.title;
    document.title = `${title} · AshGuard`;
    return () => {
      document.title = previous;
    };
  }, [title]);
}

export function useDebouncedValue<T>(value: T, delay = 300): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

export function distanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const toRad = (value: number) => (value * Math.PI) / 180;
  const radius = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * radius * Math.asin(Math.sqrt(a));
}

export function formatDistance(km: number): string {
  if (km < 0.1) return `${Math.round(km * 1000)} m away`;
  if (km < 10) return `${km.toFixed(1)} km away`;
  return `${Math.round(km)} km away`;
}
