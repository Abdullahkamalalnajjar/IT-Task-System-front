/** Full-screen placeholder while the session is being checked. Server-renderable: no hooks, no text. */
export function Splash() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-bg" role="status" aria-label="Loading">
      <span className="size-8 animate-spin rounded-full border-[3px] border-line border-t-primary" />
    </div>
  );
}
