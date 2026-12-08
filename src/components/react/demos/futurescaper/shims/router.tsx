// react-router-dom, for the demo document. The map page is the only route, so navigation goes
// nowhere and the visitor's Back button is left alone.
import type { ReactNode } from 'react';

const location = { pathname: '/map', search: '', hash: '', state: null, key: 'demo' };
const noSearch = new URLSearchParams();

export const useNavigate = () => () => {};
export const useLocation = () => location;
export const useParams = () => ({});
export const useSearchParams = () => [noSearch, () => {}] as const;
export const Navigate = () => null;
export const MemoryRouter = ({ children }: { children: ReactNode }) => <>{children}</>;
