import type { SVGAttributes } from 'react';

export default function AppLogoIcon(props: SVGAttributes<SVGElement>) {
  return (
    <svg {...props} viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
      <rect x="2" y="3" width="20" height="5" rx="1" />
      <rect x="9.5" y="10" width="5" height="11" rx="1" />
    </svg>
  );
}
