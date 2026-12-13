import type { CSSProperties, ReactNode } from "react";

export default function ChatRoomHeader({
  background,
  actionCount,
  back,
  actions,
  children,
}: {
  background: string;
  actionCount: number;
  back: ReactNode;
  actions: ReactNode;
  children: ReactNode;
}) {
  return (
    <header
      className="grid shrink-0 grid-cols-[var(--chat-header-side)_minmax(0,1fr)_var(--chat-header-side)] items-center gap-1 px-2 pb-3 [--chat-header-button:1.75rem] sm:gap-2 sm:px-4 sm:[--chat-header-button:2.25rem]"
      style={{
        "--chat-header-side": `calc(${actionCount} * var(--chat-header-button))`,
        paddingTop: "calc(0.75rem + env(safe-area-inset-top))",
        backgroundColor: background,
        backgroundImage: "linear-gradient(to bottom, rgb(255 255 255 / 0.72), rgb(255 255 255 / 0.38) 52%, rgb(255 255 255 / 0))",
      } as CSSProperties}
    >
      <div className="col-start-1 row-start-1 justify-self-start text-slate-700 [&>button]:grid [&>button]:size-[var(--chat-header-button)] [&>button]:place-items-center [&>button]:rounded-lg [&>button]:transition [&>button:active]:scale-90 [&>button:hover]:text-slate-900 [&>button:focus-visible]:outline-2">
        {back}
      </div>
      <div className="col-start-3 row-start-1 flex items-center justify-end gap-0 justify-self-end text-slate-700 [&>button]:grid [&>button]:size-[var(--chat-header-button)] [&>button]:shrink-0 [&>button]:place-items-center [&>button]:rounded-lg [&>button]:transition [&>button:active]:scale-90 [&>button:hover]:text-slate-900 [&>button:focus-visible]:outline-2">
        {actions}
      </div>
      <div className="col-start-2 row-start-1 min-w-0 text-center">{children}</div>
    </header>
  );
}
