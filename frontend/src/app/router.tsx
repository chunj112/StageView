import {
  useSyncExternalStore,
  type AnchorHTMLAttributes,
  type MouseEvent,
} from 'react';

const listeners = new Set<() => void>();
function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener('popstate', listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('popstate', listener);
  };
}
const locationKey = () => window.location.pathname + window.location.search;
export const useRoute = () => useSyncExternalStore(subscribe, locationKey);

export function navigate(path: string, replace = false) {
  if (locationKey() === path) return;
  window.history[replace ? 'replaceState' : 'pushState'](null, '', path);
  listeners.forEach((listener) => listener());
  window.scrollTo(0, 0);
}

export function Link({
  href,
  onClick,
  ...props
}: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  function follow(event: MouseEvent<HTMLAnchorElement>) {
    onClick?.(event);
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      props.target ||
      !href.startsWith('/') ||
      href.startsWith('//')
    )
      return;
    event.preventDefault();
    navigate(href);
  }
  return <a {...props} href={href} onClick={follow} />;
}

export function routeParts(path: string) {
  return path
    .split('?')[0]
    .split('/')
    .filter(Boolean)
    .map((part) => {
      try {
        return decodeURIComponent(part);
      } catch {
        return part;
      }
    });
}
