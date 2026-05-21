import { useState, FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { MonitorPlay, Users, Zap, Video } from 'lucide-react';
import { motion } from 'motion/react';

export default function Lobby() {
  const [roomId, setRoomId] = useState('');
  const [username, setUsername] = useState(() => localStorage.getItem('syncroom_username') || '');
  const navigate = useNavigate();

  const handleCreate = () => {
    if (!username.trim()) return alert("Please enter a username");
    localStorage.setItem('syncroom_username', username);
    const newRoomId = Math.random().toString(36).substring(2, 8).toUpperCase();
    navigate(`/room/${newRoomId}?username=${encodeURIComponent(username)}`);
  };

  const handleJoin = (e: FormEvent) => {
    e.preventDefault();
    if (!username.trim()) return alert("Please enter a username");
    if (!roomId.trim()) return alert("Please enter a room code");
    
    localStorage.setItem('syncroom_username', username);
    navigate(`/room/${roomId.toUpperCase()}?username=${encodeURIComponent(username)}`);
  };

  return (
    <div className="min-h-screen bg-[#0E0E12] text-white flex flex-col items-center justify-center p-6 font-sans relative overflow-hidden">
      {/* Background ambient glow */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-4xl h-96 bg-red-600/10 blur-[120px] rounded-full pointer-events-none" />

      <motion.div 
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="z-10 w-full max-w-md flex flex-col items-center mb-12"
      >
        <div className="bg-red-600 p-4 rounded-2xl mb-6 shadow-[0_0_40px_rgba(220,38,38,0.3)]">
          <MonitorPlay className="w-12 h-12 text-white" />
        </div>
        <h1 className="text-5xl font-black tracking-tight mb-2 text-center text-transparent bg-clip-text bg-gradient-to-br from-white to-gray-400">
          SyncRoom
        </h1>
        <p className="text-gray-400 text-center text-lg">
          Watch videos together in perfect sync.
        </p>
      </motion.div>

      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="w-full max-w-md bg-[#16161A]/80 backdrop-blur-xl border border-gray-800/50 p-8 rounded-3xl shadow-2xl z-10"
      >
        <div className="space-y-6">
          <div>
            <label className="block text-sm font-medium text-gray-400 mb-2">Display Name</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="How should we call you?"
              className="w-full bg-[#09090B] border border-gray-700/50 rounded-xl px-4 py-3.5 text-white placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-red-500/50 focus:border-red-500 transition-all"
            />
          </div>

          <div className="pt-2">
            <button
              onClick={handleCreate}
              className="w-full bg-red-600 hover:bg-red-500 text-white font-bold py-3.5 px-6 rounded-xl shadow-[0_5px_15px_rgba(220,38,38,0.2)] hover:shadow-[0_5px_25px_rgba(220,38,38,0.3)] transition-all active:scale-[0.98] flex items-center justify-center gap-2"
            >
              <Zap className="w-5 h-5" />
              Create a New Room
            </button>
          </div>

          <div className="relative py-4 flex items-center">
            <div className="flex-grow border-t border-gray-800"></div>
            <span className="flex-shrink-0 mx-4 text-gray-600 text-sm font-medium">OR JOIN WITH CODE</span>
            <div className="flex-grow border-t border-gray-800"></div>
          </div>

          <form onSubmit={handleJoin} className="space-y-4">
            <input
              type="text"
              value={roomId}
              onChange={(e) => setRoomId(e.target.value.toUpperCase())}
              placeholder="e.g. A1B2C3"
              maxLength={6}
              className="w-full bg-[#09090B] border border-gray-700/50 rounded-xl px-4 py-3.5 text-white placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-white/20 uppercase tracking-widest text-center transition-all"
            />
            <button
              type="submit"
              className="w-full bg-[#202024] hover:bg-[#2A2A2F] text-white font-medium py-3.5 px-6 rounded-xl transition-all active:scale-[0.98] flex items-center justify-center gap-2"
            >
              <Users className="w-5 h-5 text-gray-400" />
              Join Room
            </button>
          </form>
        </div>
      </motion.div>

      {/* Features showcase */}
      <div className="mt-16 grid grid-cols-1 md:grid-cols-3 gap-6 max-w-4xl text-center z-10 opacity-70">
        <div className="flex flex-col items-center">
          <MonitorPlay className="w-6 h-6 mb-3 text-red-500" />
          <h3 className="text-white font-semibold mb-1">Perfect Sync</h3>
          <p className="text-gray-500 text-sm">Play, pause, and seek together instantly.</p>
        </div>
        <div className="flex flex-col items-center">
          <Video className="w-6 h-6 mb-3 text-red-500" />
          <h3 className="text-white font-semibold mb-1">Any Video</h3>
          <p className="text-gray-500 text-sm">Supports YouTube, Vimeo, and direct MP4s.</p>
        </div>
        <div className="flex flex-col items-center">
          <Users className="w-6 h-6 mb-3 text-red-500" />
          <h3 className="text-white font-semibold mb-1">Live Chat</h3>
          <p className="text-gray-500 text-sm">Discuss the video with realtime chat.</p>
        </div>
      </div>
    </div>
  );
}
