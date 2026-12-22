import type { ReactNode } from "react";
import { EtiquetaVersion } from "../version/EtiquetaVersion";

export default function Layout({ children }: { children: ReactNode }): React.JSX.Element {
  return (
    <>
      {children}
      <EtiquetaVersion app="transcribir" />
    </>
  );
}
