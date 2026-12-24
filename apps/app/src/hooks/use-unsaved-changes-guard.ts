import { useCallback, useEffect, useRef } from "react";

/** Finds the tool that a page such as `/designer/<id>` belongs to. */
function getTool(url: string) {
  return new URL(url).pathname.match(/^\/(designer|imprinter)\/[^/]+\/?$/)?.[1];
}

/** Asks before someone leaves a design or an imprint that is not saved yet. */
export function useUnsavedChangesGuard(isUnsaved: boolean, message: string) {
  const isUnsavedRef = useRef(isUnsaved);
  const skipNextRef = useRef(false);
  const currentUrlRef = useRef(window.location.href);

  useEffect(() => {
    isUnsavedRef.current = isUnsaved;
  }, [isUnsaved]);

  const allowNextNavigation = useCallback(() => {
    skipNextRef.current = true;
  }, []);

  const mayLeave = useCallback(
    (url: string | URL | null | undefined) => {
      if (skipNextRef.current) {
        skipNextRef.current = false;
        return true;
      }
      if (!isUnsavedRef.current) return true;

      // The first save changes the address from /designer/new to /designer/<id> without leaving the page
      const tool = getTool(currentUrlRef.current);
      if (tool && tool === getTool(new URL(url ?? "", window.location.href).href)) return true;

      return window.confirm(message);
    },
    [message],
  );

  /** Opens another page with a full load. */
  const leaveTo = useCallback(
    (href: string) => {
      if (!mayLeave(href)) return;
      allowNextNavigation();
      window.location.href = href;
    },
    [allowNextNavigation, mayLeave],
  );

  useEffect(() => {
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      if (isUnsavedRef.current && !skipNextRef.current) event.preventDefault();
      skipNextRef.current = false;
    };

    const pushState = window.history.pushState.bind(window.history);
    const replaceState = window.history.replaceState.bind(window.history);

    const guard =
      (change: History["pushState"]): History["pushState"] =>
      (data, unused, url) => {
        if (!mayLeave(url)) return;
        change(data, unused, url);
        currentUrlRef.current = window.location.href;
      };

    window.history.pushState = guard(pushState);
    window.history.replaceState = guard(replaceState);

    const handlePopState = () => {
      if (mayLeave(window.location.href)) {
        currentUrlRef.current = window.location.href;
        return;
      }
      allowNextNavigation();
      pushState(window.history.state, "", currentUrlRef.current);
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    window.addEventListener("popstate", handlePopState);

    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
      window.removeEventListener("popstate", handlePopState);
      window.history.pushState = pushState;
      window.history.replaceState = replaceState;
    };
  }, [allowNextNavigation, mayLeave]);

  return { allowNextNavigation, leaveTo };
}
