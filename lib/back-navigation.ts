type BackRouter = { back: () => void; replace: (href: string) => void };
/** Back must consume history, never push the previous page again. */
export function navigateBack(router: BackRouter) {
  if (typeof window !== "undefined" && window.history.length > 1) router.back();
  else router.replace("/home");
}
