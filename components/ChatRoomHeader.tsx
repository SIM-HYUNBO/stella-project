import type { ReactNode } from "react";

export default function ChatRoomHeader({
  background,
  sideWidth = "2.25rem",
  left,
  right,
  children,
}: {
  background: string;
  sideWidth?: string;
  left: ReactNode;
  right?: ReactNode;
  children: ReactNode;
}) {
  return (
    <header
      className="grid shrink-0 items-center gap-1 px-2 pb-3 sm:gap-2 sm:px-4"
      style={{
        gridTemplateColumns: `minmax(0, ${sideWidth}) minmax(0, 1fr) minmax(0, ${sideWidth})`,
        paddingTop: "calc(0.75rem + env(safe-area-inset-top))",
        backgroundColor: background,
        backgroundImage: "linear-gradient(to bottom, rgb(255 255 255 / 0.72), rgb(255 255 255 / 0.38) 52%, rgb(255 255 255 / 0))",
      }}
    >
      <div className="justify-self-start">{left}</div>
      <div className="min-w-0 text-center">{children}</div>
      <div className="justify-self-end">{right}</div>
    </header>
  );
}
