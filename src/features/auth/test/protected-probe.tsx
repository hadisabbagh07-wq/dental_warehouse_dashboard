import { useLocation } from 'react-router';

/** Stands in for a protected page: shows which path the gate let through. */
export function ProtectedProbe() {
  const location = useLocation();
  return <p>الصفحة المحمية {location.pathname}</p>;
}
