import { SVGProps } from 'react';

export function PandoraBoxIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <path d="M12 2L3 7v10l9 5 9-5V7L12 2z"></path>
      <path d="M3 7l9 5 9-5"></path>
      <path d="M12 12v10"></path>
      <path d="M7.5 9.5l-4.5 2.5"></path>
      <path d="M16.5 9.5l4.5 2.5"></path>
    </svg>
  );
}
