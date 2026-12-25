import type { ReactNode } from "react";
import type { IconKey } from "@/lib/subject-style";

const SUBJECT: Record<IconKey, ReactNode> = {
  oszlop: <path d="M3.5 9 12 3.5 20.5 9zM5.5 9v8.5M9.8 9v8.5M14.2 9v8.5M18.5 9v8.5M4 17.5h16M3 20.5h18" />,
  korzo: (
    <>
      <circle cx="12" cy="5.5" r="2" />
      <path d="M12 3.5V2M11 7.3 5.5 21M13 7.3 18.5 21M5.5 13.5c3.8 3.2 9.2 3.2 13 0" />
    </>
  ),
  level: <path d="M4.5 19.5C3 10 9 4 20.5 3.5 21 15 14.500 20.500 6.500 17.500M3 21.500C6 16 10 12 15 9M9.500 13.500V9.500M9.500 13.500h4.500" />,
  lombik: (
    <>
      <path d="M9 3h6M10 3v6L4.300 18.500A1.700 1.700 0 0 0 5.800 21h12.400a1.700 1.700 0 0 0 1.500-2.500L14 9V3M7.200 14h9.600" />
      <path d="M10.500 17.500h.01M14 16.500h.01" />
    </>
  ),
  atom: (
    <>
      <circle cx="12" cy="12" r="1.300" />
      <ellipse cx="12" cy="12" rx="9.500" ry="3.800" />
      <ellipse cx="12" cy="12" rx="9.500" ry="3.800" transform="rotate(60 12 12)" />
      <ellipse cx="12" cy="12" rx="9.500" ry="3.800" transform="rotate(120 12 12)" />
    </>
  ),
  foldgomb: (
    <>
      <circle cx="11.500" cy="10" r="6.500" />
      <path d="M5 10h13M11.500 3.500c-3.300 3.800-3.300 9.200 0 13 3.300-3.800 3.300-9.200 0-13M17.500 2.500c4 4.200 3.800 10.700-.500 14.500-3 2.500-7 3-10.500 1.300M11.500 19v2.500M8 21.500h7" />
    </>
  ),
  konyv: <path d="M12 6.500C9.500 4.500 6.500 4 3 4.300v14c3.500-.300 6.500.200 9 2.200 2.500-2 5.500-2.500 9-2.200v-14c-3.500-.300-6.500.200-9 2.200zM12 6.500v14M6 8.500c1.200 0 2.200.200 3.200.600M6 12c1.200 0 2.200.200 3.200.600M18 8.500c-1.200 0-2.200.200-3.200.600M18 12c-1.200 0-2.200.200-3.200.600" />,
  beszed: <path d="M4.500 3h9A1.500 1.500 0 0 1 15 4.500v6a1.500 1.500 0 0 1-1.500 1.500H8l-3.500 3v-3A1.500 1.500 0 0 1 3 10.500v-6A1.500 1.500 0 0 1 4.500 3zM18 8.500h1.500A1.500 1.500 0 0 1 21 10v6a1.500 1.500 0 0 1-1.500 1.500v3L16 17.500h-4.500A1.500 1.500 0 0 1 10 16v-1M6.500 7.500h5" />,
  kod: <path d="m7.500 7-5 5 5 5M16.500 7l5 5-5 5M14 4l-4 16" />,
  paletta: (
    <>
      <path d="M12 3a9 9 0 1 0 0 18c1.500 0 2.200-1 1.900-2.200-.400-1.500.500-2.800 2.100-2.800h2c1.900 0 3-1.400 3-3.500C21 7 17 3 12 3z" />
      <path d="M7.500 12.500h.01M9 8h.01M14 7h.01M17.300 10.500h.01" strokeWidth="2.600" />
    </>
  ),
};

const UI = {
  menu: <path d="M4 6.500h16M4 12h16M4 17.500h16" />,
  chevron: <path d="m9 5.500 6.500 6.500L9 18.500" />,
  grid: <path d="M4 4h6.500v6.500H4zM13.500 4H20v6.500h-6.500zM4 13.500h6.500V20H4zM13.500 13.500H20V20h-6.500z" />,
  sort: <path d="M8 4v16M4 16l4 4 4-4M16 20V4M12 8l4-4 4 4" />,
  display: <path d="M3 4.500h18v12H3zM12 16.500v4M8 20.500h8" />,
  model: <path d="M6.500 6.500h11v11h-11zM10 10h4v4h-4zM9.500 6.500V3M14.500 6.500V3M9.500 21v-3.500M14.500 21v-3.500M6.500 9.500H3M6.500 14.500H3M21 9.500h-3.500M21 14.500h-3.500" />,
  pen: <path d="M4.500 3.500h15v17h-15zM8 8h8M8 11.500h8M8 15h5" />,
  heart: <path d="M12 20C6 15.800 3 12.500 3 8.800A4.600 4.600 0 0 1 7.700 4c1.800 0 3.300 1 4.300 2.600C13 5 14.500 4 16.300 4A4.600 4.600 0 0 1 21 8.800c0 3.700-3 7-9 11.200z" />,
  back: <path d="m14.500 5-7 7 7 7" />,
  plus: <path d="M12 5v14M5 12h14" />,
  edit: <path d="M4 20l1-4.500L16.500 4 20 7.500 8.500 19zM14 6.500l3.500 3.500" />,
  trash: <path d="M4 6.500h16M9 6.500V4h6v2.500M6 6.500 7 20.500h10l1-14M10 10.500v6M14 10.500v6" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  upload: <path d="M12 16V4M7 8.500 12 3.500l5 5M4 15v5.500h16V15" />,
  file: <path d="M6 3h8l4.500 4.500V21H6zM13.500 3v5h5" />,
  check: <path d="m5 12.500 4.500 4.500L19 7" />,
  prezenter: <path d="M3 4h18v10H3zM12 14v6M8.500 20.500h7M7 8h5M7 10.500h3M15 7.500l3.500 1.800-1.600.500-.6 1.500z" />,
  prezentacio: <path d="M3 5h14v10H3zM7 18.500h14V8.500M6.500 8.500h7M6.500 11.500h4" />,
  idovonal: (
    <>
      <path d="M2.500 12h19M7 12V7M12 12v5M17 12V7" />
      <path d="M7 5h.01M12 19h.01M17 5h.01" strokeWidth="3" />
    </>
  ),
  kviz: <path d="M4 4h16v13h-8l-4 3.500V17H4zM9.800 8.500c.300-1.200 1.200-1.800 2.300-1.800 1.300 0 2.300.800 2.300 2 0 1.700-2.200 1.800-2.200 3.300M12.200 14.300h.01" />,
};

function Svg({ children }: { children: ReactNode }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.600" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  );
}

export const SubjectIcon = ({ name }: { name: IconKey }) => <Svg>{SUBJECT[name]}</Svg>;
export const Icon = ({ name }: { name: keyof typeof UI }) => <Svg>{UI[name]}</Svg>;
