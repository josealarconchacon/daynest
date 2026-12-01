import { Link } from 'react-router';

export function NotFoundPage() {
  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <h1 className="text-[28px] font-semibold">We can't find that page.</h1>
      <p className="mt-3 text-text-2">Check the address, or head back home.</p>
      <Link to="/" className="mt-6 inline-block font-medium text-accent hover:text-accent-hover">
        Go home
      </Link>
    </div>
  );
}
