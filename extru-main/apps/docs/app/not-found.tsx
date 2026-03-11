import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center space-y-8 text-center px-4">
      <div>
        <h1 className="text-6xl font-bold mb-4">404</h1>
        <h2 className="text-2xl font-semibold mb-4">Page Not Found</h2>
        <p className="text-gray-400 max-w-md">
          The documentation page you're looking for doesn't exist. Check the
          navigation or go back home.
        </p>
      </div>

      <Link
        href="/"
        className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-cyan-500 to-blue-600 px-6 py-3 font-medium text-white hover:shadow-lg hover:shadow-cyan-500/25 transition-all duration-200"
      >
        ← Back to Home
      </Link>
    </div>
  );
}
