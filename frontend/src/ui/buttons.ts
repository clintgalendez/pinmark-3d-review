const base =
  'rounded px-3 py-1.5 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-60';

export const buttonClass = {
  primary: `${base} bg-amber-400 text-slate-950 hover:bg-amber-300 focus-visible:outline-white`,
  secondary: `${base} border border-slate-600 hover:bg-slate-800 focus-visible:outline-amber-400`,
  danger: `${base} bg-red-600 text-white hover:bg-red-500 focus-visible:outline-white`,
};
