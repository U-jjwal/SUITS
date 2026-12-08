import { useEffect, useState } from "react";
import { api } from "../services/api";
export function useResource(path) {
  const [state, setState] = useState({ data: null, error: "", loading: true });
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setState({ data: null, error: "", loading: true });
    api(path, { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted)
          setState({ data, error: "", loading: false });
      })
      .catch((e) => {
        if (!controller.signal.aborted)
          setState({ data: null, error: e.message, loading: false });
      });
    return () => controller.abort();
  }, [path, version]);
  return { ...state, reload: () => setVersion((x) => x + 1) };
}
