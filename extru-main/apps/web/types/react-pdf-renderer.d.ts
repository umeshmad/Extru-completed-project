declare module "@react-pdf/renderer" {
  import type { ReactElement } from "react";

  export const Document: (props: { children?: React.ReactNode }) => ReactElement;
  export const Page: (props: { children?: React.ReactNode; size?: string; style?: unknown }) => ReactElement;
  export const Text: (props: { children?: React.ReactNode; style?: unknown }) => ReactElement;
  export const View: (props: { children?: React.ReactNode; style?: unknown }) => ReactElement;
  export const StyleSheet: {
    create: <T extends Record<string, unknown>>(styles: T) => T;
  };
  export function pdf(content: ReactElement): {
    toBlob: () => Promise<Blob>;
  };
}
