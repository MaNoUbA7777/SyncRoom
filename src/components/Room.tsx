import { useEffect, useState, useRef, FormEvent } from 'react';
import { useParams, useSearchParams, useNavigate } from 'react-router-dom';
import { io, Socket } from 'socket.io-client';
import ReactPlayer from 'react-player';
import { motion, AnimatePresence } from 'motion/react';
import { Send, Users, LogOut, Copy, PlaySquare, Settings, User as UserIcon } from 'lucide-react';

interface User {
  id: string;
  name: string;
  avatar?: string;
}

interface ChatMessage {
  id: string;
  userId?: string;
  username: string;
  text: string;
  time: string;
}

export default function Room() {
  const { roomId } = useParams<{ roomId: string }>();
  const [searchParams] = useSearchParams();
  const username = searchParams.get('username') || 'Anonymous';
  const navigate = useNavigate();

  const [socket, setSocket] = useState<Socket | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [host, setHost] = useState<string | null>(null);
  const [chat, setChat] = useState<ChatMessage[]>([]);
  const [message, setMessage] = useState('');
  const chatEndRef = useRef<HTMLDivElement>(null);
  
  // Video State
  const [videoUrl, setVideoUrl] = useState('https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4');
  const [inputUrl, setInputUrl] = useState('');
  const [playing, setPlaying] = useState(false);
  const playerRef = useRef<any>(null);
  
  // Anti-loop tracking
  const isSeeking = useRef(false);
  const remoteOperation = useRef(false);

  useEffect(() => {
    // Setup Socket
    const newSocket = io();
    setSocket(newSocket);

    newSocket.on('connect', () => {
      newSocket.emit('join_room', { roomId, username });
    });

    newSocket.on('room_update', (data) => {
      setUsers(data.users);
      setHost(data.host);
      setVideoUrl(data.videoUrl);
      
      // Only set initial state if remote doesn't override current active watching
      if (data.time !== undefined && playerRef.current && Math.abs(playerRef.current.getCurrentTime() - data.time) > 2) {
         remoteOperation.current = true;
         playerRef.current.seekTo(data.time, 'seconds');
      }
    });

    newSocket.on('system_message', (msg) => {
      setChat(prev => [...prev, { ...msg, username: 'System' }]);
    });

    newSocket.on('chat_message', (msg) => {
      setChat(prev => [...prev, msg]);
    });

    newSocket.on('sync_state', (data) => {
      if (data.videoUrl) setVideoUrl(data.videoUrl);
      remoteOperation.current = true;
      setPlaying(data.playing);
      if (data.time !== undefined && playerRef.current) {
        playerRef.current.seekTo(data.time, 'seconds');
      }
    });

    newSocket.on('video_change', ({ url }) => {
      setVideoUrl(url);
      setPlaying(false);
    });

    newSocket.on('video_play', ({ time }) => {
      remoteOperation.current = true;
      setPlaying(true);
      if (playerRef.current) {
        const currentTime = playerRef.current.getCurrentTime();
        if (Math.abs(currentTime - time) > 2) playerRef.current.seekTo(time, 'seconds');
      }
    });

    newSocket.on('video_pause', ({ time }) => {
      remoteOperation.current = true;
      setPlaying(false);
      if (playerRef.current) {
        playerRef.current.seekTo(time, 'seconds');
      }
    });

    newSocket.on('video_seek', ({ time }) => {
      remoteOperation.current = true;
      if (playerRef.current) {
        playerRef.current.seekTo(time, 'seconds');
      }
    });

    newSocket.on('host_sync_request', () => {
      if (playerRef.current) {
        newSocket.emit('host_sync_response', {
          roomId,
          time: playerRef.current.getCurrentTime(),
          playing: playing
        });
      }
    });

    return () => {
      newSocket.disconnect();
    };
  }, [roomId, username]);

  // If we are not the host, periodically request sync if things seem off
  useEffect(() => {
    const interval = setInterval(() => {
      if (socket && host && socket.id !== host) {
        socket.emit('sync_request', { roomId });
      }
    }, 10000); // 10s sync check
    return () => clearInterval(interval);
  }, [socket, host, roomId]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chat]);

  const handleSendMessage = (e: FormEvent) => {
    e.preventDefault();
    if (!message.trim() || !socket) return;
    socket.emit('chat_message', { roomId, text: message, username });
    setMessage('');
  };

  const isHost = socket?.id === host;

  // Video Events
  const onPlay = () => {
    if (remoteOperation.current) {
      remoteOperation.current = false;
      return;
    }
    if (isHost && socket && playerRef.current) {
      socket.emit('video_play', { roomId, time: playerRef.current.getCurrentTime() });
    }
  };

  const onPause = () => {
    if (remoteOperation.current) {
      remoteOperation.current = false;
      return;
    }
    if (isHost && socket && playerRef.current) {
      socket.emit('video_pause', { roomId, time: playerRef.current.getCurrentTime() });
    }
  };

  const onSeek = (e: number) => {
    if (remoteOperation.current) {
      remoteOperation.current = false;
      return;
    }
    if (isHost && socket && playerRef.current) {
      socket.emit('video_seek', { roomId, time: e });
    }
  };

  const changeVideo = (e: FormEvent) => {
    e.preventDefault();
    if (isHost && socket && inputUrl.trim()) {
      let finalUrl = inputUrl.trim();
      // If it looks like a custom HTTP stream or generic URL with no extension, add a dummy extension
      // to trick react-player into using the generic FilePlayer. We use a hash fragment (#) 
      // instead of a query parameter (?) so that strict local servers (like Stremio) don't reject the request.
      if (!finalUrl.match(/\.(mp4|webm|ogg|m3u8|mpd)/i) && /^https?:\/\//i.test(finalUrl) && !finalUrl.includes('youtube.com') && !finalUrl.includes('youtu.be') && !finalUrl.includes('vimeo.com') && !finalUrl.includes('twitch.tv')) {
         finalUrl += '#.mp4';
      }
      socket.emit('video_change', { roomId, url: finalUrl });
      setInputUrl('');
    }
  };

  const copyRoomCode = () => {
    navigator.clipboard.writeText(roomId || '');
  };

  return (
    <div className="min-h-screen bg-[#0E0E12] text-white flex flex-col font-sans h-screen overflow-hidden">
      {/* Header */}
      <header className="h-16 bg-[#16161A]/80 backdrop-blur-md border-b border-gray-800/50 flex items-center justify-between px-6 shrink-0 z-20 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="bg-red-600 p-2 rounded-lg">
            <PlaySquare className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="font-bold text-lg tracking-tight leading-none text-gray-100">SyncRoom</h1>
            <div className="flex items-center gap-2 mt-1">
               <span className="flex h-2 w-2 relative">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500"></span>
                </span>
               <span className="text-xs text-gray-400">Live Session</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center bg-[#09090B] border border-gray-800 rounded-lg p-1.5 pl-3">
            <span className="text-sm font-mono text-gray-300 mr-2 tracking-widest">{roomId}</span>
            <button 
              onClick={copyRoomCode}
              className="p-1.5 hover:bg-gray-800 rounded-md transition-colors text-gray-400 hover:text-white"
              title="Copy Room Code"
            >
              <Copy className="w-4 h-4" />
            </button>
          </div>
          
          <button 
            onClick={() => navigate('/')}
            className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-gray-400 hover:text-white hover:bg-red-500/10 rounded-lg transition-colors border border-transparent hover:border-red-500/20"
          >
            <LogOut className="w-4 h-4" />
            Leave
          </button>
        </div>
      </header>

      {/* Main Layout */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Side: Video & Tools */}
        <div className="flex-1 flex flex-col relative min-w-0 bg-black">
          {/* Video Container */}
          <div className="flex-1 relative bg-black w-full h-full">
            <ReactPlayer
              ref={playerRef}
              url={videoUrl}
              width="100%"
              height="100%"
              playing={playing}
              controls={isHost}
              config={{ file: { forceVideo: true } }}
              onPlay={onPlay}
              onPause={onPause}
              onSeek={onSeek}
              style={{ position: 'absolute', top: 0, left: 0 }}
            />
            {/* Glass overlay if not host to absorb clicks if needed, but modern players are fine with just hiding controls. Native react-player controls attribute usually handles this. */}
            {!isHost && (
              <div 
                 className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/80 to-transparent z-10 pointer-events-none flex items-end px-6 py-4"
              >
                 <p className="text-white/60 text-xs font-medium uppercase tracking-wider backdrop-blur-sm bg-black/20 px-2 py-1 rounded">Host is controlling playback</p>
              </div>
            )}
          </div>

          {/* Host Tools Area */}
          {isHost && (
            <div className="h-auto border-t border-gray-800/80 bg-[#121215] p-4 flex flex-col sm:flex-row gap-4 items-center shrink-0">
              <div className="flex items-center gap-2 text-red-500 bg-red-500/10 px-3 py-1.5 rounded-full border border-red-500/20 shrink-0 text-sm font-medium">
                <Settings className="w-4 h-4" />
                Host Controls
              </div>
              <form onSubmit={changeVideo} className="flex-1 flex gap-2 w-full max-w-2xl">
                <input
                  type="text"
                  value={inputUrl}
                  onChange={(e) => setInputUrl(e.target.value)}
                  placeholder="Paste YouTube, Vimeo, or MP4 URL to play next..."
                  className="flex-1 bg-[#09090B] border border-gray-800 rounded-lg px-4 py-2.5 text-sm text-white placeholder-gray-600 focus:outline-none focus:ring-1 focus:ring-red-500/50"
                />
                <button type="submit" className="bg-gray-800 hover:bg-gray-700 text-white px-4 py-2.5 rounded-lg text-sm font-medium transition-colors border border-gray-700">
                  Change Video
                </button>
              </form>
            </div>
          )}
        </div>

        {/* Right Side: Sidebar (Users + Chat) */}
        <div className="w-80 flex flex-col border-l border-gray-800/50 bg-[#16161A]/90 shrink-0">
          
          {/* Users List */}
          <div className="h-1/3 min-h-[200px] border-b border-gray-800/50 p-4 flex flex-col">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider flex items-center gap-2">
                <Users className="w-4 h-4" />
                In Room ({users.length})
              </h3>
            </div>
            <div className="flex-1 overflow-y-auto space-y-2 pr-2 custom-scrollbar">
              {users.map((u) => (
                <div key={u.id} className="flex items-center justify-between bg-[#1D1D22] p-2 rounded-lg border border-gray-800/60">
                  <div className="flex items-center gap-3 overflow-hidden">
                    <div className="w-8 h-8 rounded-full bg-gradient-to-br from-red-500 to-orange-500 flex items-center justify-center shrink-0">
                      <span className="text-white font-bold text-xs">{(u.name || '?').charAt(0).toUpperCase()}</span>
                    </div>
                    <span className="text-sm font-medium text-gray-200 truncate">{u.name}</span>
                  </div>
                  {u.id === host && (
                    <span className="text-[10px] uppercase tracking-wider font-bold bg-amber-500/20 text-amber-500 px-1.5 py-0.5 rounded ml-2 shrink-0">Host</span>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Chat Section */}
          <div className="flex-1 flex flex-col p-4 overflow-hidden relative">
            <div className="flex items-center mb-4">
              <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Live Chat</h3>
            </div>
            
            <div className="flex-1 overflow-y-auto mb-4 space-y-4 pr-2 custom-scrollbar">
              <AnimatePresence initial={false}>
                {chat.map((msg, i) => {
                  const isSystem = msg.username === 'System';
                  const isMe = msg.userId === socket?.id;
                  
                  if (isSystem) {
                    return (
                      <motion.div 
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        key={msg.id + i} 
                        className="text-center"
                      >
                        <span className="text-[11px] bg-white/5 border border-white/5 px-2 py-1 rounded-full text-gray-500">
                          {msg.text}
                        </span>
                      </motion.div>
                    );
                  }

                  return (
                    <motion.div 
                      initial={{ opacity: 0, x: isMe ? 10 : -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      key={msg.id + i} 
                      className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                    >
                      <span className="text-xs text-gray-500 mb-1 ml-1">{msg.username}</span>
                      <div className={`px-4 py-2 rounded-2xl max-w-[85%] text-sm ${isMe ? 'bg-red-600 text-white rounded-br-sm shadow-[0_2px_10px_rgba(220,38,38,0.2)]' : 'bg-[#25252A] text-gray-200 rounded-bl-sm border border-gray-800'}`}>
                        {msg.text}
                      </div>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
              <div ref={chatEndRef} />
            </div>

            <form onSubmit={handleSendMessage} className="mt-auto relative">
              <input
                type="text"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Send a message..."
                className="w-full bg-[#09090B] border border-gray-800 rounded-xl pl-4 pr-12 py-3 text-sm text-white placeholder-gray-600 focus:outline-none focus:ring-1 focus:ring-gray-700"
              />
              <button 
                type="submit"
                disabled={!message.trim()}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-2 bg-red-600 hover:bg-red-500 disabled:bg-gray-800 disabled:text-gray-500 text-white rounded-lg transition-colors"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>

        </div>
      </div>
    </div>
  );
}
