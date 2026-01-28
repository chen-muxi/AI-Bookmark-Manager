'use client';
import { useState, useRef, useEffect } from 'react';

// 1. Precise Brand SVG Icons
const GoogleIcon = () => (
    <svg viewBox="0 0 24 24" className="w-5 h-5">
        <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
        <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
        <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.84z" fill="#FBBC05" />
        <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
    </svg>
);

const BaiduIcon = () => (
    <img
        src="https://www.baidu.com/favicon.ico"
        alt="Baidu"
        className="w-5 h-5 object-contain"
    />
);

const BingIcon = () => (
    <img
        src="https://cn.bing.com/sa/simg/favicon-2x.ico"
        alt="Bing"
        className="w-5 h-5 object-contain"
    />
);

const GithubIcon = () => (
    <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor">
        <path d="M12 2A10 10 0 0 0 2 12c0 4.42 2.87 8.17 7.12 9.59.5.09.68-.22.68-.48v-1.69c-2.78.6-3.37-1.34-3.37-1.34-.46-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.61.07-.61 1.01.07 1.53 1.04 1.53 1.04.89 1.52 2.34 1.08 2.91.83.09-.65.35-1.09.63-1.34-2.22-.25-4.55-1.11-4.55-4.94 0-1.09.39-1.98 1.03-2.68-.1-.25-.45-1.27.1-2.64 0 0 .84-.27 2.75 1.02a9.58 9.58 0 0 1 5 0c1.91-1.29 2.75-1.02 2.75-1.02.55 1.37.2 2.39.1 2.64.65.71 1.03 1.6 1.03 2.68 0 3.84-2.34 4.68-4.57 4.93.36.31.69.92.69 1.85v2.75c0 .27.18.58.69.48A10 10 0 0 0 22 12c0-5.52-4.48-10-10-10z" />
    </svg>
);

// 2. Engine Configuration
const ENGINES = [
    { name: 'Google', url: 'https://www.google.com/search?q=', icon: <GoogleIcon /> },
    { name: 'Baidu', url: 'https://www.baidu.com/s?wd=', icon: <BaiduIcon /> },
    { name: 'Bing', url: 'https://www.bing.com/search?q=', icon: <BingIcon /> },
    { name: 'GitHub', url: 'https://github.com/search?q=', icon: <GithubIcon /> },
];

export default function SearchWidget({ isDarkMode }: { isDarkMode?: boolean }) {
    const [query, setQuery] = useState('');
    const [engine, setEngine] = useState(ENGINES[0]);
    const [isOpen, setIsOpen] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);

    // Click outside to close
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const handleSearch = () => {
        if (!query.trim()) return;
        window.open(engine.url + encodeURIComponent(query), '_blank');
        setQuery('');
        setIsOpen(false);
    };

    return (
        <div
            ref={containerRef}
            className={`relative flex items-center w-full max-w-md h-10 border rounded-lg transition-all group focus-within:ring-2 focus-within:ring-indigo-500/50 ${isDarkMode
                    ? 'bg-gray-800 border-gray-700 text-gray-200'
                    : 'bg-white border-gray-200 text-gray-900 shadow-sm'
                }`}
        >
            {/* Engine Selector (Click Trigger) */}
            <div
                className={`flex items-center justify-center w-10 h-10 cursor-pointer transition-colors border-r shrink-0 rounded-l-lg ${isDarkMode
                        ? 'border-gray-700 hover:bg-gray-700'
                        : 'border-gray-200 hover:bg-gray-50'
                    }`}
                onClick={() => setIsOpen(!isOpen)}
            >
                {engine.icon}
            </div>

            {/* Input */}
            <input
                type="text"
                className={`bg-transparent px-4 py-2 w-full outline-none text-sm h-10 ${isDarkMode
                        ? 'text-white placeholder-gray-500'
                        : 'text-gray-900 placeholder-gray-400'
                    }`}
                placeholder={`Search ${engine.name}...`}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
            />

            {/* Search Button */}
            <button
                onClick={handleSearch}
                className={`px-3 transition-colors h-10 flex items-center justify-center ${isDarkMode
                        ? 'text-gray-400 hover:text-white'
                        : 'text-gray-500 hover:text-gray-700'
                    }`}
            >
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                    <path strokeLinecap="round" strokeLinejoin="round" d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z" />
                </svg>
            </button>

            {/* Dropdown Menu */}
            {isOpen && (
                <div className={`absolute top-full left-0 mt-2 w-48 border rounded-lg shadow-xl overflow-hidden z-50 animate-in fade-in zoom-in-95 duration-100 ${isDarkMode
                        ? 'bg-gray-800 border-gray-700'
                        : 'bg-white border-gray-200'
                    }`}>
                    <div className="py-1">
                        {ENGINES.map((eng) => (
                            <div
                                key={eng.name}
                                className={`flex items-center gap-3 px-4 py-2.5 cursor-pointer transition-colors ${isDarkMode
                                        ? (engine.name === eng.name ? 'bg-gray-700/50 text-white' : 'text-gray-300 hover:bg-gray-700')
                                        : (engine.name === eng.name ? 'bg-indigo-50 text-indigo-700' : 'text-gray-700 hover:bg-gray-50')
                                    }`}
                                onClick={() => {
                                    setEngine(eng);
                                    setIsOpen(false);
                                }}
                            >
                                <div className="w-5 h-5 flex items-center justify-center shrink-0">
                                    {eng.icon}
                                </div>
                                <span className="text-sm font-medium">{eng.name}</span>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}

