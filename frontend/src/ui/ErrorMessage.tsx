import { ApiError } from '../api/ApiError';

function errorText(error: unknown) {
  return error instanceof ApiError ? error.message : 'Something went wrong. Please try again.';
}

export function ErrorMessage({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return (
    <div
      role="alert"
      className="space-y-2 rounded border border-red-500/60 bg-red-950/60 p-3 text-sm"
    >
      <p>{errorText(error)}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="rounded border border-red-300/60 px-2 py-1 hover:bg-red-900 focus-visible:outline-2 focus-visible:outline-red-200"
        >
          Try again
        </button>
      )}
    </div>
  );
}
