import type { FC } from 'react';
import { Home, SearchX } from 'lucide-react';

export const NotFound: FC = () => {
  return (
    <div className="flex flex-col items-center justify-center min-h-[100dvh] w-full bg-black text-white p-6 relative overflow-hidden font-sans">
      
      {/* Subtle Background Glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-accent/5 blur-[120px] rounded-full pointer-events-none" />

      <div className="relative z-10 flex flex-col items-center max-w-lg w-full">
        
        {/* Branding header */}
        <div className="flex items-center justify-center gap-4 mb-12">
          <img src="/PhotoPrintLogo.png" alt="PhotoPrint" className="h-12 w-auto drop-shadow-[0_0_15px_rgba(235,94,40,0.35)]" />
          <div className="flex flex-col">
            <h1 className="text-3xl font-extrabold tracking-tight bg-gradient-to-br from-white via-zinc-200 to-zinc-500 bg-clip-text text-transparent leading-none drop-shadow-sm">PhotoPrint</h1>
            <p className="text-xs text-zinc-500 font-bold tracking-[0.25em] uppercase mt-1">Editor</p>
          </div>
        </div>

        {/* Main Card */}
        <div className="w-full bg-zinc-900 border border-zinc-800/80 rounded-[2.5rem] p-12 flex flex-col items-center text-center shadow-2xl backdrop-blur-md tactile-panel">
          
          <div className="w-24 h-24 bg-black/60 border border-zinc-800 rounded-3xl flex items-center justify-center mb-8 shadow-inner tactile-recessed relative overflow-hidden">
            <SearchX size={40} className="text-zinc-500" strokeWidth={1.5} />
            <div className="absolute inset-0 bg-zinc-500/5 blur-xl"></div>
          </div>

          <h2 className="text-3xl sm:text-4xl font-black text-zinc-100 mb-4 tracking-tight">
            Page Not Found
          </h2>
          
          <p className="text-zinc-400 text-base sm:text-lg mb-10 leading-relaxed">
            The URL you entered doesn't exist. Let's get you back to the app.
          </p>
          
          <a 
            href="/"
            className="flex items-center justify-center gap-2 bg-gradient-to-b from-accent to-[#d5491a] hover:brightness-110 text-white px-8 py-4 rounded-xl text-base font-bold transition-all shadow-xl shadow-accent/20 tactile-btn-accent border-t border-white/20 w-full"
          >
            <Home size={20} />
            Return to Editor
          </a>
        </div>
        
      </div>
    </div>
  );
};
